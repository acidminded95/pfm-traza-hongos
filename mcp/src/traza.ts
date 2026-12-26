// Servidor MCP de trazabilidad: consulta la red Micelio a través de la API del backend.
// Solo lectura y verificación; las escrituras se hacen desde la web con la cartera del usuario.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const API = process.env.MICELIO_API ?? "http://127.0.0.1:8711";

async function get(path: string, init?: RequestInit) {
  const res = await fetch(API + path, { ...init, signal: AbortSignal.timeout(15_000) });
  const body = await res.text();
  return { content: [{ type: "text" as const, text: body.slice(0, 30_000) }], isError: res.ok ? undefined : true };
}

export const server = new McpServer({ name: "micelio-traza", version: "1.0.0" });

server.registerTool("stats", { description: "Cifras de la red: lotes, transferencias, eventos, certificados, alertas.", inputSchema: {} }, () => get("/api/stats"));
server.registerTool("search_lots", { description: "Busca lotes por texto (especie, producto, insumo).", inputSchema: { query: z.string().min(1).max(80) } }, ({ query }) =>
  get(`/api/tokens?q=${encodeURIComponent(query)}`),
);
server.registerTool("get_lot", { description: "Detalle de un lote: padres, hijos, saldos, eventos, certificados y alerta.", inputSchema: { id: z.number().int().min(1) } }, ({ id }) => get(`/api/tokens/${id}`));
server.registerTool("trace_lot", { description: "Genealogía de un lote, hacia sus insumos y hacia sus productos.", inputSchema: { id: z.number().int().min(1) } }, ({ id }) => get(`/api/trace/${id}`));
server.registerTool("transfers", { description: "Transferencias, opcionalmente de una dirección.", inputSchema: { address: z.string().regex(/^0x[0-9a-fA-F]{40}$/).optional() } }, ({ address }) =>
  get(`/api/transfers${address ? `?address=${address}` : ""}`),
);
server.registerTool("readings", { description: "Lecturas de sensores selladas bajo una raíz de Merkle, con resumen y validez.", inputSchema: { root: z.string().regex(/^0x[0-9a-fA-F]{64}$/) } }, ({ root }) =>
  get(`/api/readings/${root}`),
);
server.registerTool(
  "prove_reading",
  { description: "Prueba de Merkle de una lectura concreta (índice dentro de la etapa).", inputSchema: { root: z.string().regex(/^0x[0-9a-fA-F]{64}$/), index: z.number().int().min(0) } },
  ({ root, index }) => get(`/api/readings/${root}/proof/${index}`),
);
server.registerTool("activity", { description: "Últimos eventos de los contratos.", inputSchema: { limit: z.number().int().min(1).max(200).default(20) } }, ({ limit }) => get(`/api/activity?limit=${limit}`));

if (import.meta.url === `file://${process.argv[1]}`) await server.connect(new StdioServerTransport());
