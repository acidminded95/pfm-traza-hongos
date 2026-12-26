// Indexador: lee los eventos de los dos contratos y refresca en SQLite la entidad que cambió.
// La cadena es la fuente de verdad; ante cualquier duda se vuelve a leer el estado del contrato.
import { EventEmitter } from "node:events";
import { Interface, type JsonRpcProvider, type Log } from "ethers";
import { contracts, deployment, FT_ABI, SC_ABI } from "./chain.ts";
import type { Db, Json } from "./db.ts";

const scIface = new Interface(SC_ABI);
const ftIface = new Interface(FT_ABI);

/** Convierte resultados de ethers (bigint, Result) en JSON plano. */
export function plain(x: unknown): unknown {
  if (typeof x === "bigint") return x <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(x) : x.toString();
  if (Array.isArray(x)) {
    const r = x as unknown as { toObject?: () => Json };
    let obj: Json | undefined;
    try {
      obj = r.toObject?.(); // falla si los campos no tienen nombre
    } catch {
      obj = undefined;
    }
    const keys = obj ? Object.keys(obj) : [];
    if (obj && keys.length && !keys.every((k) => /^_?\d*$/.test(k))) {
      const o: Json = {};
      for (const k of keys) o[k] = plain(obj[k]);
      return o;
    }
    return Array.from(x, plain);
  }
  return x;
}

export class Indexer extends EventEmitter {
  private readonly c;
  private readonly db: Db;
  private readonly p: JsonRpcProvider;
  private running = false;
  private timer?: NodeJS.Timeout;

  constructor(db: Db, p: JsonRpcProvider) {
    super();
    this.db = db;
    this.p = p;
    this.c = contracts(p);
  }

  start(everyMs = 1200) {
    const loop = async () => {
      try {
        await this.sync();
      } catch (e) {
        console.error("[indexer]", (e as Error).message);
      }
      this.timer = setTimeout(loop, everyMs);
    };
    void loop();
  }

  stop() {
    clearTimeout(this.timer);
  }

  /** Procesa los bloques nuevos. Devuelve cuántos registros leyó. */
  async sync(): Promise<number> {
    if (this.running) return 0;
    this.running = true;
    try {
      const latest = await this.p.getBlockNumber();
      const from = Number(this.db.getMeta("lastBlock") ?? deployment.deploymentBlock - 1) + 1;
      if (from > latest) return 0;
      let count = 0;
      for (let start = from; start <= latest; start += 2000) {
        const end = Math.min(latest, start + 1999);
        const logs = await this.p.getLogs({ address: [deployment.supplyChain, deployment.foodTraceability], fromBlock: start, toBlock: end });
        for (const log of logs) await this.handle(log);
        count += logs.length;
        this.db.setMeta("lastBlock", String(end));
      }
      if (count) this.emit("update", { block: latest, count });
      return count;
    } finally {
      this.running = false;
    }
  }

  private async handle(log: Log) {
    const isSc = log.address.toLowerCase() === deployment.supplyChain.toLowerCase();
    const parsed = (isSc ? scIface : ftIface).parseLog(log);
    if (!parsed) return;
    const args = plain(parsed.args) as Json;
    const block = await this.p.getBlock(log.blockNumber);
    this.db.addActivity(log.blockNumber, log.index, log.transactionHash, parsed.name, args, block?.timestamp ?? 0);
    const a = parsed.args;
    switch (parsed.name) {
      case "UserRoleRequested":
      case "UserStatusChanged":
        await this.refreshUser(a.user);
        break;
      case "TokenCreated":
        await this.refreshToken(Number(a.tokenId));
        await this.refreshBalance(Number(a.tokenId), a.creator);
        for (const pid of (await this.c.sc.getTokenParents(Number(a.tokenId)))[0] as bigint[]) await this.refreshToken(Number(pid));
        break;
      case "InputsConsumed":
        for (const pid of a.parentIds as bigint[]) {
          const t = await this.c.sc.getToken(Number(a.tokenId));
          await this.refreshBalance(Number(pid), t.creator);
        }
        await this.refreshToken(Number(a.tokenId));
        break;
      case "TransferRequested":
      case "TransferAccepted":
      case "TransferRejected":
        await this.refreshTransfer(Number(a.transferId));
        break;
      case "RecallIssued":
      case "RecallLifted":
        await this.refreshToken(Number(a.tokenId));
        break;
      case "ActorRegistered":
      case "ActorDeactivated":
        await this.refreshActor(a.actorAddress);
        break;
      case "BatchCreated":
      case "BatchStatusChanged":
        await this.refreshToken(Number(a.batchId));
        break;
      case "BatchEventRecorded": {
        const ev = plain(await this.c.ft.getFunction("getEvent")(a.eventId) /* getEvent choca con el método de ethers */) as Json;
        this.db.put("events", Number(a.eventId), { ...ev, txHash: log.transactionHash }, Number(a.batchId));
        await this.refreshToken(Number(a.batchId));
        break;
      }
      case "CertificateIssued":
      case "CertificateRevoked": {
        const id = Number(a.certificateId);
        const cert = plain(await this.c.ft.getCertificate(id)) as Json;
        const issuer = await this.c.ft.certificateIssuer(id);
        this.db.put("certificates", id, { ...cert, issuerAddress: issuer, txHash: log.transactionHash }, Number(cert.batchId));
        break;
      }
    }
  }

  async refreshUser(address: string) {
    const u = plain(await this.c.sc.getUserInfo(address)) as Json;
    this.db.putByAddress("users", address, u);
  }

  async refreshActor(address: string) {
    this.db.putByAddress("actors", address, plain(await this.c.ft.getActor(address)) as Json);
  }

  async refreshToken(id: number) {
    const t = plain(await this.c.sc.getToken(id)) as Json;
    const [ids, amounts] = await this.c.sc.getTokenParents(id);
    const children = (await this.c.sc.getTokenChildren(id)).map(Number);
    const recall = plain(await this.c.sc.getRecall(id)) as Json;
    const recallSource = Number(await this.c.sc.recallSource(id));
    const batch = plain(await this.c.ft.getBatch(id)) as Json;
    let features: unknown = t.features;
    try {
      features = JSON.parse(String(t.features));
    } catch {
      /* texto libre */
    }
    this.db.put("tokens", id, {
      ...t,
      featuresJson: features,
      parents: (ids as bigint[]).map((p, i) => ({ id: Number(p), amount: Number(amounts[i]) })),
      children,
      recall,
      recallSource,
      status: batch.status,
      origin: batch.origin,
      eventIds: batch.eventIds,
      certificateIds: batch.certificateIds,
    });
    // los hijos heredan las alertas: se refrescan en cascada
    for (const ch of children) {
      const cur = this.db.one<{ json: string }>("SELECT json FROM tokens WHERE id = ?", ch);
      if (cur) {
        const j = JSON.parse(cur.json);
        const src = Number(await this.c.sc.recallSource(ch));
        if (j.recallSource !== src) await this.refreshToken(ch);
      }
    }
  }

  async refreshBalance(token: number, address: string) {
    this.db.putBalance(token, address, String(await this.c.sc.getTokenBalance(token, address)));
  }

  async refreshTransfer(id: number) {
    const tr = plain(await this.c.sc.getTransfer(id)) as Json & { from: string; to: string; tokenId: number };
    this.db.putTransfer(id, tr);
    await this.refreshBalance(tr.tokenId, tr.from);
    await this.refreshBalance(tr.tokenId, tr.to);
  }
}
