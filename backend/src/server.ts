// API de Micelio sobre node:http. Lectura rápida desde la caché del indexador, archivos con CID,
// lecturas de sensores selladas con Merkle, flujo SSE de novedades y el asistente.
// Las escrituras en la cadena las firma siempre el usuario en el navegador.
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { deployment, provider } from "./chain.ts";
import { chat, type ChatMessage } from "./chat.ts";
import { Db, rowToReading, type Json } from "./db.ts";
import { FileStore, MAX_BYTES } from "./files.ts";
import { Indexer } from "./indexer.ts";
import { leafOf, proofOf, rootOf, verify } from "./merkle.ts";
import { ranges, simulate, summarize, type Stage } from "./sensors.ts";

const DATA = process.env.DATA_DIR ?? join(dirname(fileURLToPath(import.meta.url)), "../data");
const PORT = Number(process.env.PORT ?? 8711);
const STAGES: Stage[] = ["inoculacion", "incubacion", "fructificacion", "cosecha", "secado", "transporte"];

export function buildApi(db: Db, files: FileStore) {
  const names = () => {
    const m = new Map<string, string>();
    for (const a of db.jsons<{ actorAddress: string; name: string }>("SELECT json FROM actors")) m.set(a.actorAddress.toLowerCase(), a.name);
    return m;
  };
  const roleOf = (addr: string) => db.jsons<{ role: string; status: number }>("SELECT json FROM users WHERE address = ?", addr.toLowerCase())[0];
  const token = (id: number) => db.jsons("SELECT json FROM tokens WHERE id = ?", id)[0] ?? null;

  /** Ids de todos los antepasados, sin repetir y con tope de nodos. */
  function ancestors(id: number): number[] {
    const seen = new Set<number>();
    const queue = [id];
    while (queue.length && seen.size < 200) {
      for (const p of (token(queue.shift()!)?.parents as { id: number }[] | undefined) ?? []) {
        if (p.id !== id && !seen.has(p.id)) {
          seen.add(p.id);
          queue.push(p.id);
        }
      }
    }
    return [...seen];
  }

  function tokenDetail(id: number): Json | null {
    const t = token(id);
    if (!t) return null;
    const n = names();
    const withName = (x: { id: number; amount?: number }) => ({ ...x, name: token(x.id)?.name });
    const eventsOf = (b: number) => db.jsons("SELECT json FROM events WHERE batch = ? ORDER BY id", b).map((e) => ({ ...e, actorName: n.get(String(e.actor).toLowerCase()) }) as Json);
    const events = eventsOf(id);
    // historia heredada: lo que les pasó a los lotes de los que procede (cultivo, secado, insumos)
    const inherited = ancestors(id).map((a) => ({ id: a, name: token(a)?.name }));
    const withLot = (rows: Json[], a: { id: number; name: unknown }) => rows.map((r) => ({ ...r, lotName: a.name }));
    return {
      ...t,
      creatorName: n.get(String(t.creator).toLowerCase()),
      creatorRole: roleOf(String(t.creator))?.role,
      parents: (t.parents as { id: number; amount: number }[]).map(withName),
      children: (t.children as number[]).map((c) => withName({ id: c })),
      balances: db
        .all<{ address: string; amount: string }>("SELECT address, amount FROM balances WHERE token = ? AND amount != '0'", id)
        .map((b) => ({ ...b, name: n.get(b.address), role: roleOf(b.address)?.role })),
      transfers: db
        .jsons("SELECT json FROM transfers WHERE token = ? ORDER BY id", id)
        .map((x) => ({ ...x, tokenName: t.name, fromName: n.get(String(x.from).toLowerCase()), toName: n.get(String(x.to).toLowerCase()) })),
      inheritedEvents: inherited.flatMap((a) => withLot(eventsOf(a.id), a)).sort((a, b) => Number((a as Json).timestamp) - Number((b as Json).timestamp)),
      inheritedCertificates: inherited.flatMap((a) => withLot(db.jsons("SELECT json FROM certificates WHERE batch = ? ORDER BY id", a.id), a)),
      events,
      certificates: db.jsons("SELECT json FROM certificates WHERE batch = ? ORDER BY id", id),
    };
  }

  /** Genealogía: hacia arriba (insumos) y hacia abajo (productos), con tope de nodos. */
  function trace(id: number): Json | null {
    const root = token(id);
    if (!root) return null;
    const seen = new Set<number>();
    const node = (tid: number, dir: "up" | "down", depth: number): Json => {
      const t = token(tid) ?? { id: tid };
      seen.add(tid);
      const next =
        depth < 12 && seen.size < 200
          ? dir === "up"
            ? ((t.parents as { id: number; amount: number }[]) ?? []).map((p) => ({ amount: p.amount, ...node(p.id, dir, depth + 1) }))
            : ((t.children as number[]) ?? []).map((c) => node(c, dir, depth + 1))
          : [];
      return { id: tid, name: t.name, creator: t.creator, totalSupply: t.totalSupply, recallSource: t.recallSource, featuresJson: t.featuresJson, [dir === "up" ? "parents" : "children"]: next };
    };
    return { id, up: node(id, "up", 0), down: node(id, "down", 0) };
  }

  function stats(): Json {
    const c = (q: string) => (db.one<{ n: number }>(q)?.n ?? 0);
    return {
      tokens: c("SELECT count(*) n FROM tokens"),
      transfers: c("SELECT count(*) n FROM transfers"),
      pendingTransfers: c("SELECT count(*) n FROM transfers WHERE json LIKE '%\"status\":0%'"),
      users: c("SELECT count(*) n FROM users"),
      pendingUsers: c("SELECT count(*) n FROM users WHERE json LIKE '%\"status\":0%'"),
      events: c("SELECT count(*) n FROM events"),
      certificates: c("SELECT count(*) n FROM certificates"),
      recalled: c("SELECT count(*) n FROM tokens WHERE json NOT LIKE '%\"recallSource\":0%'"),
      readings: c("SELECT count(*) n FROM readings"),
      lastBlock: Number(db.getMeta("lastBlock") ?? 0),
    };
  }

  function sealStage(batchId: number, stage: string) {
    const rows = db.openReadings(batchId, stage);
    if (!rows.length) throw new HttpError(400, "no hay lecturas sin sellar en esa etapa");
    const readings = rows.map(rowToReading);
    const root = rootOf(readings.map(leafOf)).toLowerCase();
    db.sealReadings(rows.map((r) => r.id), root);
    return { batchId, stage, root, count: readings.length, summary: summarize(readings), metadata: { merkleRoot: root, readings: readings.length, summary: summarize(readings) } };
  }

  function readingsOf(root: string) {
    const rows = db.readingsByRoot(root);
    if (!rows.length) return null;
    const readings = rows.map(rowToReading);
    const leaves = readings.map(leafOf);
    return { root: root.toLowerCase(), valid: rootOf(leaves).toLowerCase() === root.toLowerCase(), readings, leaves, summary: summarize(readings), ranges: ranges(readings[0].stage as Stage) };
  }

  return { tokenDetail, trace, stats, sealStage, readingsOf, names, files };
}

class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function body(req: IncomingMessage, limit = Math.ceil(MAX_BYTES * 1.4)): Promise<Json> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req) {
    size += (c as Buffer).length;
    if (size > limit) throw new HttpError(413, "cuerpo demasiado grande");
    chunks.push(c as Buffer);
  }
  if (!size) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new HttpError(400, "JSON no válido");
  }
}

const CORS = {
  "access-control-allow-origin": process.env.CORS_ORIGIN ?? "*",
  "access-control-allow-methods": "GET,POST,OPTIONS",
  "access-control-allow-headers": "content-type",
};

function send(res: ServerResponse, status: number, data: unknown) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", ...CORS });
  res.end(JSON.stringify(data));
}

export function createApp(db: Db, files: FileStore, indexer?: Indexer) {
  const api = buildApi(db, files);
  const clients = new Set<ServerResponse>();
  indexer?.on("update", (u) => {
    for (const c of clients) c.write(`event: update\ndata: ${JSON.stringify(u)}\n\n`);
  });

  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://x");
      const p = url.pathname.replace(/\/+$/, "") || "/";
      const m = (re: RegExp) => re.exec(p);
      let r: RegExpExecArray | null;
      if (req.method === "OPTIONS") return void res.writeHead(204, CORS).end();

      if (req.method === "GET") {
        if (p === "/api/health") return send(res, 200, { ok: true, chainId: deployment.chainId, contracts: { supplyChain: deployment.supplyChain, foodTraceability: deployment.foodTraceability }, ...api.stats() });
        if (p === "/api/stats") return send(res, 200, api.stats());
        if (p === "/api/deployment") return send(res, 200, deployment);
        if (p === "/api/tokens") {
          const q = url.searchParams.get("q")?.toLowerCase();
          const holder = url.searchParams.get("holder")?.toLowerCase();
          let list = db.jsons("SELECT json FROM tokens ORDER BY id DESC");
          if (q) list = list.filter((t) => JSON.stringify(t).toLowerCase().includes(q));
          if (holder) {
            const held = new Map(db.all<{ token: number; amount: string }>("SELECT token, amount FROM balances WHERE address = ? AND amount != '0'", holder).map((x) => [x.token, x.amount]));
            list = list.filter((t) => held.has(Number(t.id))).map((t) => ({ ...t, balance: held.get(Number(t.id)) }));
          }
          const n = api.names();
          return send(res, 200, list.map((t) => ({ ...t, creatorName: n.get(String(t.creator).toLowerCase()) })));
        }
        if ((r = m(/^\/api\/tokens\/(\d+)$/))) {
          const d = api.tokenDetail(Number(r[1]));
          return d ? send(res, 200, d) : send(res, 404, { error: "lote no encontrado" });
        }
        if ((r = m(/^\/api\/trace\/(\d+)$/))) {
          const d = api.trace(Number(r[1]));
          return d ? send(res, 200, d) : send(res, 404, { error: "lote no encontrado" });
        }
        if (p === "/api/users") return send(res, 200, db.jsons("SELECT json FROM users ORDER BY json"));
        if (p === "/api/actors") return send(res, 200, db.jsons("SELECT json FROM actors"));
        if (p === "/api/transfers") {
          const a = url.searchParams.get("address")?.toLowerCase();
          const list = a
            ? db.jsons("SELECT json FROM transfers WHERE src = ? OR dst = ? ORDER BY id DESC", a, a)
            : db.jsons("SELECT json FROM transfers ORDER BY id DESC");
          const n = api.names();
          const tn = new Map(db.jsons<{ id: number; name: string }>("SELECT json FROM tokens").map((t) => [t.id, t.name]));
          return send(res, 200, list.map((t) => ({ ...t, tokenName: tn.get(Number(t.tokenId)), fromName: n.get(String(t.from).toLowerCase()), toName: n.get(String(t.to).toLowerCase()) })));
        }
        if (p === "/api/activity") {
          const limit = Math.min(200, Number(url.searchParams.get("limit") ?? 50));
          const rows = db.all<{ block: number; tx: string; name: string; args: string; ts: number }>("SELECT * FROM activity ORDER BY block DESC, idx DESC LIMIT ?", limit);
          return send(res, 200, rows.map((x) => ({ ...x, args: JSON.parse(x.args) })));
        }
        if (p === "/api/certificates") return send(res, 200, db.jsons("SELECT json FROM certificates ORDER BY id DESC"));
        if (p === "/api/stages") return send(res, 200, STAGES.map((s) => ({ stage: s, ranges: ranges(s) })));
        if ((r = m(/^\/api\/readings\/(0x[0-9a-fA-F]{64})$/))) {
          const d = api.readingsOf(r[1]);
          return d ? send(res, 200, { ...d, leaves: undefined }) : send(res, 404, { error: "raíz desconocida" });
        }
        if ((r = m(/^\/api\/readings\/(0x[0-9a-fA-F]{64})\/proof\/(\d+)$/))) {
          const d = api.readingsOf(r[1]);
          const i = Number(r[2]);
          if (!d || i >= d.leaves.length) return send(res, 404, { error: "lectura no encontrada" });
          const proof = proofOf(d.leaves, i);
          return send(res, 200, { reading: d.readings[i], leaf: d.leaves[i], proof, root: d.root, verified: verify(d.leaves[i], proof, d.root) });
        }
        if ((r = m(/^\/api\/readings\/batch\/(\d+)$/))) {
          return send(res, 200, db.all("SELECT * FROM readings WHERE batch = ? ORDER BY id", Number(r[1])));
        }
        if ((r = m(/^\/ipfs\/([a-z0-9]+)$/))) {
          const f = files.get(r[1]);
          if (!f) return send(res, 404, { error: "archivo no encontrado" });
          res.writeHead(200, { "content-type": f.mime, "cache-control": "public, max-age=31536000, immutable", ...CORS });
          return void res.end(f.bytes);
        }
        if (p === "/api/stream") {
          res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache", connection: "keep-alive", ...CORS });
          res.write(`event: hello\ndata: ${JSON.stringify(api.stats())}\n\n`);
          clients.add(res);
          const ping = setInterval(() => res.write(": ping\n\n"), 20_000);
          req.on("close", () => {
            clearInterval(ping);
            clients.delete(res);
          });
          return;
        }
      }

      if (req.method === "POST") {
        const b = await body(req);
        if (p === "/api/files") {
          const bytes = Buffer.from(String(b.base64 ?? ""), "base64");
          if (!bytes.length) throw new HttpError(400, "falta el archivo (base64)");
          const mime = String(b.mime ?? "application/octet-stream");
          if (!/^(image\/(png|jpeg|webp|svg\+xml)|application\/pdf|text\/plain|application\/json)$/.test(mime)) throw new HttpError(415, "tipo de archivo no permitido");
          return send(res, 201, await files.put(bytes, String(b.name ?? "archivo"), mime));
        }
        if (p === "/api/readings") {
          const batchId = Number(b.batchId);
          const stage = String(b.stage);
          if (!batchId || !STAGES.includes(stage as Stage)) throw new HttpError(400, "lote o etapa no válidos");
          const list = (Array.isArray(b.readings) ? b.readings : []) as Json[];
          if (!list.length || list.length > 2000) throw new HttpError(400, "entre 1 y 2000 lecturas");
          const ids = db.addReadings(
            list.map((x) => ({ batchId, stage, sensor: String(x.sensor), value: Number(x.value), unit: String(x.unit ?? ""), timestamp: Number(x.timestamp ?? Math.floor(Date.now() / 1000)) })),
          );
          return send(res, 201, { stored: ids.length });
        }
        if (p === "/api/simulate") {
          const batchId = Number(b.batchId);
          const stage = String(b.stage) as Stage;
          if (!batchId || !STAGES.includes(stage)) throw new HttpError(400, "lote o etapa no válidos");
          const end = Number(b.endTs ?? Math.floor(Date.now() / 1000));
          const readings = simulate(batchId, stage, end, Number(b.hours ?? 6), Number(b.everyMin ?? 30), Boolean(b.anomaly));
          db.addReadings(readings);
          return send(res, 201, { stored: readings.length, summary: summarize(readings) });
        }
        if (p === "/api/readings/seal") return send(res, 201, api.sealStage(Number(b.batchId), String(b.stage)));
        if (p === "/api/readings/verify") {
          const ok = verify(String(b.leaf), (b.proof as string[]) ?? [], String(b.root));
          return send(res, 200, { verified: ok });
        }
        if (p === "/api/sync") return send(res, 200, { indexed: (await indexer?.sync()) ?? 0, ...api.stats() });
        if (p === "/api/chat") {
          const history = (Array.isArray(b.messages) ? b.messages : []) as ChatMessage[];
          if (!history.length) throw new HttpError(400, "faltan mensajes");
          return send(res, 200, await chat(db, api, history, b.address ? String(b.address) : undefined));
        }
      }
      send(res, 404, { error: "ruta no encontrada" });
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 500;
      if (status === 500) console.error(e);
      if (!res.headersSent) send(res, status, { error: (e as Error).message });
    }
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const db = new Db(DATA);
  const files = new FileStore(DATA);
  const indexer = new Indexer(db, provider());
  // la caché se deriva de la cadena: al arrancar se reindexa desde el despliegue (las lecturas y archivos se conservan)
  db.sql.prepare("DELETE FROM meta WHERE k = 'lastBlock'").run();
  indexer.start();
  createApp(db, files, indexer).listen(PORT, "127.0.0.1", () => console.log(`API Micelio en http://127.0.0.1:${PORT}`));
}
