// Cliente del backend de Micelio (caché indexada, archivos, sensores y asistente).
import { CONTRACT_CONFIG } from "@/contracts/config";

const BASE = CONTRACT_CONFIG.apiUrl;

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(BASE + path, { ...init, headers: { "content-type": "application/json", ...(init?.headers ?? {}) } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `HTTP ${res.status}`);
  return data as T;
}
const post = <T>(path: string, body: unknown) => req<T>(path, { method: "POST", body: JSON.stringify(body) });

export interface Lot {
  id: number;
  name: string;
  creator: string;
  creatorName?: string;
  creatorRole?: string;
  totalSupply: number;
  features: string;
  featuresJson: Record<string, unknown> | string;
  parentId: number;
  dateCreated: number;
  parents: { id: number; amount: number; name?: string }[];
  children: ({ id: number; name?: string } | number)[];
  recall: { active: boolean; authority: string; date: number; reason: string };
  recallSource: number;
  status: number;
  origin: string;
  /** saldo del titular, solo si la lista se pidió con `holder` */
  balance?: string;
}
export interface LotEvent { id: number; batchId: number; eventType: string; actor: string; actorName?: string; location: string; timestamp: number; metadata: string; txHash: string; lotName?: string }
export interface Certificate { id: number; batchId: number; certificateType: string; issuer: string; documentHash: string; issuedDate: number; expiryDate: number; status: number; issuerAddress: string; lotName?: string }
export interface Transfer { id: number; from: string; to: string; tokenId: number; dateCreated: number; amount: number; status: number; tokenName?: string; fromName?: string; toName?: string }
export interface LotDetail extends Lot {
  balances: { address: string; amount: string; name?: string; role?: string }[];
  transfers: Transfer[];
  events: LotEvent[];
  certificates: Certificate[];
  inheritedEvents: LotEvent[];
  inheritedCertificates: Certificate[];
}
export interface TraceNode { id: number; name?: string; amount?: number; totalSupply?: number; recallSource?: number; featuresJson?: Record<string, unknown>; parents?: TraceNode[]; children?: TraceNode[] }
export interface Stats { tokens: number; transfers: number; pendingTransfers: number; users: number; pendingUsers: number; events: number; certificates: number; recalled: number; readings: number; lastBlock: number }
export interface Summary { [sensor: string]: { min: number; max: number; avg: number; n: number; unit: string; fuera: number } }
export interface Reading { batchId: number; stage: string; sensor: string; value: number; unit: string; timestamp: number }

export const api = {
  health: () => req<Stats & { ok: boolean }>("/api/health"),
  stats: () => req<Stats>("/api/stats"),
  lots: (q?: { q?: string; holder?: string }) => req<Lot[]>(`/api/tokens?${new URLSearchParams(q as Record<string, string>)}`),
  lot: (id: number | string) => req<LotDetail>(`/api/tokens/${id}`),
  trace: (id: number | string) => req<{ id: number; up: TraceNode; down: TraceNode }>(`/api/trace/${id}`),
  users: () => req<{ id: number; userAddress: string; role: string; status: number }[]>("/api/users"),
  actors: () => req<{ actorAddress: string; name: string; role: number; location: string; isActive: boolean }[]>("/api/actors"),
  transfers: (address?: string) => req<Transfer[]>(`/api/transfers${address ? `?address=${address}` : ""}`),
  activity: (limit = 30) => req<{ block: number; tx: string; name: string; args: Record<string, unknown>; ts: number }[]>(`/api/activity?limit=${limit}`),
  certificates: () => req<Certificate[]>("/api/certificates"),
  readings: (root: string) => req<{ root: string; valid: boolean; readings: Reading[]; summary: Summary; ranges: Record<string, { min: number; max: number; unit: string }> }>(`/api/readings/${root}`),
  proof: (root: string, i: number) => req<{ reading: Reading; leaf: string; proof: string[]; root: string; verified: boolean }>(`/api/readings/${root}/proof/${i}`),
  simulate: (batchId: number, stage: string, anomaly = false) => post<{ stored: number; summary: Summary }>("/api/simulate", { batchId, stage, anomaly }),
  seal: (batchId: number, stage: string) => post<{ root: string; count: number; summary: Summary; metadata: Record<string, unknown> }>("/api/readings/seal", { batchId, stage }),
  upload: (name: string, mime: string, base64: string) => post<{ cid: string; sha256: string; size: number }>("/api/files", { name, mime, base64 }),
  fileUrl: (cid: string) => `${BASE}/ipfs/${cid}`,
  sync: () => post<Stats>("/api/sync", {}),
  chat: (messages: { role: string; content: string }[], address?: string) =>
    post<{ reply: string; actions: { contract: string; method: string; args: unknown[]; summary: string }[]; tools: string[]; model: string }>("/api/chat", { messages, address }),
  streamUrl: `${BASE}/api/stream`,
};

/** Las features del README son un JSON en texto; aquí se leen sin romper si no lo son. */
export function features(l: Pick<Lot, "featuresJson" | "features">): Record<string, unknown> {
  if (l.featuresJson && typeof l.featuresJson === "object") return l.featuresJson;
  try {
    return JSON.parse(l.features);
  } catch {
    return {};
  }
}
export function meta(e: Pick<LotEvent, "metadata">): Record<string, unknown> {
  try {
    return JSON.parse(e.metadata);
  } catch {
    return { notes: e.metadata };
  }
}
export const short = (a?: string) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : "");
