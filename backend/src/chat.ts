// Asistente de trazabilidad. Habla con cualquier API compatible con OpenAI/OpenRouter y usa
// herramientas que leen la caché del indexador. Nunca firma: las acciones que propone vuelven
// al navegador como transacción preparada, y es el usuario quien la firma con MetaMask.
// Sin clave configurada responde con reglas sencillas, para que la demo funcione igual.
import type { Db, Json } from "./db.ts";

export interface ChatMessage {
  role: "user" | "assistant" | "system" | "tool";
  content: string;
  tool_call_id?: string;
  tool_calls?: unknown[];
}

export interface PreparedTx {
  contract: "SupplyChain" | "FoodTraceability";
  method: string;
  args: unknown[];
  summary: string;
}

export interface ChatReply {
  reply: string;
  actions: PreparedTx[];
  tools: string[];
  model: string;
}

type Api = {
  tokenDetail(id: number): Json | null;
  trace(id: number): Json | null;
  stats(): Json;
};

const SYSTEM = `Eres el asistente de Micelio, una red de trazabilidad de hongos gourmet y medicinales
(proveedores de insumos, granja y procesado, distribución, restaurantes y clientes) sobre Ethereum.
Responde en español, breve y con datos concretos de las herramientas: ids de lote, cantidades, fechas.
Si te piden una acción (transferir, aceptar, retirar un lote, registrar un evento), usa prepare_transaction:
el usuario la firmará en su cartera. No inventes datos que no estén en las herramientas.`;

const TOOLS = [
  {
    type: "function",
    function: {
      name: "search_tokens",
      description: "Busca lotes por nombre, especie o producto. Devuelve id, nombre, creador, cantidad y alerta.",
      parameters: { type: "object", properties: { query: { type: "string" } }, required: ["query"] },
    },
  },
  {
    type: "function",
    function: {
      name: "get_token",
      description: "Detalle de un lote: padres, hijos, eventos, certificados, transferencias y alerta sanitaria.",
      parameters: { type: "object", properties: { id: { type: "integer" } }, required: ["id"] },
    },
  },
  {
    type: "function",
    function: {
      name: "trace",
      description: "Genealogía completa de un lote: de qué insumos viene y en qué productos acabó.",
      parameters: { type: "object", properties: { id: { type: "integer" } }, required: ["id"] },
    },
  },
  {
    type: "function",
    function: { name: "stats", description: "Cifras generales de la red.", parameters: { type: "object", properties: {} } },
  },
  {
    type: "function",
    function: {
      name: "prepare_transaction",
      description:
        "Prepara una transacción para que el usuario la firme. Métodos: transfer(to,tokenId,amount), acceptTransfer(id), rejectTransfer(id), recallToken(tokenId,reason), recordEvent(batchId,eventType,location,metadata).",
      parameters: {
        type: "object",
        properties: {
          method: { type: "string", enum: ["transfer", "acceptTransfer", "rejectTransfer", "recallToken", "recordEvent"] },
          args: { type: "array", items: {} },
          summary: { type: "string", description: "Qué hará la transacción, en una frase." },
        },
        required: ["method", "args", "summary"],
      },
    },
  },
];

function runTool(db: Db, api: Api, name: string, input: Json, actions: PreparedTx[]): unknown {
  switch (name) {
    case "search_tokens": {
      const q = `%${String(input.query ?? "").toLowerCase()}%`;
      return db
        .jsons("SELECT json FROM tokens WHERE lower(json) LIKE ? ORDER BY id LIMIT 12", q)
        .map((t) => ({ id: t.id, name: t.name, creator: t.creator, totalSupply: t.totalSupply, recallSource: t.recallSource }));
    }
    case "get_token":
      return api.tokenDetail(Number(input.id)) ?? { error: "lote no encontrado" };
    case "trace":
      return api.trace(Number(input.id)) ?? { error: "lote no encontrado" };
    case "stats":
      return api.stats();
    case "prepare_transaction": {
      const method = String(input.method);
      const tx: PreparedTx = {
        contract: method === "recordEvent" ? "FoodTraceability" : "SupplyChain",
        method,
        args: Array.isArray(input.args) ? input.args : [],
        summary: String(input.summary ?? method),
      };
      actions.push(tx);
      return { prepared: true, note: "El usuario verá un botón para firmarla." };
    }
  }
  return { error: "herramienta desconocida" };
}

export async function chat(db: Db, api: Api, history: ChatMessage[], user?: string): Promise<ChatReply> {
  const key = process.env.OPENROUTER_API_KEY ?? process.env.LLM_API_KEY;
  const actions: PreparedTx[] = [];
  const used: string[] = [];
  const last = [...history].reverse().find((m) => m.role === "user")?.content ?? "";
  if (!key) return { ...fallback(db, api, last), tools: used, model: "reglas locales" };

  const base = process.env.LLM_BASE_URL ?? "https://openrouter.ai/api/v1";
  const model = process.env.CHAT_MODEL ?? "anthropic/claude-haiku-5.5";
  const messages: ChatMessage[] = [
    { role: "system", content: SYSTEM + (user ? `\nCartera conectada: ${user}.` : "") },
    ...history.filter((m) => m.role === "user" || m.role === "assistant").slice(-12),
  ];
  for (let step = 0; step < 6; step++) {
    const res = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${key}`, "x-title": "Micelio" },
      body: JSON.stringify({ model, messages, tools: TOOLS, max_tokens: 900 }),
      signal: AbortSignal.timeout(45_000),
    });
    if (!res.ok) {
      const fb = fallback(db, api, last);
      return { reply: `${fb.reply}\n\n(El modelo no respondió: HTTP ${res.status}.)`, actions: fb.actions, tools: used, model: "reglas locales" };
    }
    const data = (await res.json()) as { choices: { message: ChatMessage & { tool_calls?: { id: string; function: { name: string; arguments: string } }[] } }[] };
    const msg = data.choices[0].message;
    if (!msg.tool_calls?.length) return { reply: msg.content ?? "", actions, tools: used, model };
    messages.push({ role: "assistant", content: msg.content ?? "", tool_calls: msg.tool_calls });
    for (const call of msg.tool_calls) {
      used.push(call.function.name);
      let input: Json = {};
      try {
        input = JSON.parse(call.function.arguments || "{}");
      } catch {
        /* argumentos vacíos */
      }
      const out = runTool(db, api, call.function.name, input, actions);
      messages.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(out).slice(0, 12_000) });
    }
  }
  return { reply: "He necesitado demasiados pasos; prueba con una pregunta más concreta.", actions, tools: used, model };
}

/** Respuestas sin modelo: reconoce un id de lote, alertas y cifras. */
function fallback(db: Db, api: Api, text: string): { reply: string; actions: PreparedTx[] } {
  const t = text.toLowerCase();
  const id = Number(/(?:lote|token|#)\s*(\d+)/.exec(t)?.[1] ?? /\b(\d{1,4})\b/.exec(t)?.[1] ?? 0);
  if (/alerta|retirad|recall/.test(t)) {
    const hits = db.jsons("SELECT json FROM tokens ORDER BY id").filter((x) => Number(x.recallSource) > 0);
    if (!hits.length) return { reply: "No hay ningún lote con alerta sanitaria activa.", actions: [] };
    return {
      reply: `Hay ${hits.length} lotes afectados por alertas: ${hits.map((h) => `#${h.id} ${h.name} (origen #${h.recallSource})`).join(", ")}.`,
      actions: [],
    };
  }
  if (id) {
    const d = api.tokenDetail(id);
    if (!d) return { reply: `No encuentro el lote #${id}.`, actions: [] };
    const parents = (d.parents as { id: number; amount: number; name?: string }[]).map((p) => `#${p.id} ${p.name ?? ""} (${p.amount})`);
    const events = (d.events as Json[]).length;
    return {
      reply:
        `Lote #${id}, ${d.name}: ${d.totalSupply} unidades creadas por ${d.creatorName ?? d.creator}. ` +
        (parents.length ? `Viene de ${parents.join(", ")}. ` : "Es un insumo de origen. ") +
        `${events} eventos registrados y ${(d.certificates as Json[]).length} certificados. ` +
        (Number(d.recallSource) ? `Tiene una alerta sanitaria con origen en el lote #${d.recallSource}.` : "Sin alertas."),
      actions: [],
    };
  }
  const s = api.stats();
  return {
    reply: `La red tiene ${s.tokens} lotes, ${s.transfers} transferencias (${s.pendingTransfers} pendientes), ${s.events} eventos y ${s.certificates} certificados. Pregúntame por un lote concreto, por ejemplo "¿de dónde viene el lote 9?", o por las alertas.`,
    actions: [],
  };
}
