// Base de datos local (SQLite integrado en Node). Solo es una caché de lo que hay en la cadena,
// más las lecturas de sensores y los archivos, que no caben en ella.
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { Reading } from "./merkle.ts";

export type Json = Record<string, unknown>;

export class Db {
  readonly sql: DatabaseSync;

  constructor(dataDir: string) {
    mkdirSync(dataDir, { recursive: true });
    this.sql = new DatabaseSync(join(dataDir, "micelio.db"));
    this.sql.exec(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT);
      CREATE TABLE IF NOT EXISTS tokens (id INTEGER PRIMARY KEY, json TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS balances (token INTEGER, address TEXT, amount TEXT, PRIMARY KEY (token, address));
      CREATE TABLE IF NOT EXISTS transfers (id INTEGER PRIMARY KEY, src TEXT, dst TEXT, token INTEGER, json TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS users (address TEXT PRIMARY KEY, json TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS actors (address TEXT PRIMARY KEY, json TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY, batch INTEGER, json TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS certificates (id INTEGER PRIMARY KEY, batch INTEGER, json TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS activity (block INTEGER, idx INTEGER, tx TEXT, name TEXT, args TEXT, ts INTEGER, PRIMARY KEY (tx, idx));
      CREATE TABLE IF NOT EXISTS readings (id INTEGER PRIMARY KEY AUTOINCREMENT, batch INTEGER, stage TEXT, sensor TEXT, value REAL, unit TEXT, ts INTEGER, root TEXT);
      CREATE INDEX IF NOT EXISTS readings_stage ON readings (batch, stage, root);
    `);
  }

  getMeta(k: string): string | undefined {
    return (this.sql.prepare("SELECT v FROM meta WHERE k = ?").get(k) as { v: string } | undefined)?.v;
  }
  setMeta(k: string, v: string) {
    this.sql.prepare("INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").run(k, v);
  }

  put(table: "tokens" | "events" | "certificates", id: number, json: Json, batch?: number) {
    if (table === "tokens") this.sql.prepare("INSERT OR REPLACE INTO tokens (id, json) VALUES (?, ?)").run(id, JSON.stringify(json));
    else this.sql.prepare(`INSERT OR REPLACE INTO ${table} (id, batch, json) VALUES (?, ?, ?)`).run(id, batch ?? 0, JSON.stringify(json));
  }
  putTransfer(id: number, json: Json & { from: string; to: string; tokenId: number }) {
    this.sql
      .prepare("INSERT OR REPLACE INTO transfers (id, src, dst, token, json) VALUES (?, ?, ?, ?, ?)")
      .run(id, json.from.toLowerCase(), json.to.toLowerCase(), json.tokenId, JSON.stringify(json));
  }
  putByAddress(table: "users" | "actors", address: string, json: Json) {
    this.sql.prepare(`INSERT OR REPLACE INTO ${table} (address, json) VALUES (?, ?)`).run(address.toLowerCase(), JSON.stringify(json));
  }
  putBalance(token: number, address: string, amount: string) {
    this.sql.prepare("INSERT OR REPLACE INTO balances (token, address, amount) VALUES (?, ?, ?)").run(token, address.toLowerCase(), amount);
  }
  addActivity(block: number, idx: number, tx: string, name: string, args: Json, ts: number) {
    this.sql
      .prepare("INSERT OR IGNORE INTO activity (block, idx, tx, name, args, ts) VALUES (?, ?, ?, ?, ?, ?)")
      .run(block, idx, tx, name, JSON.stringify(args), ts);
  }

  all<T = Json>(q: string, ...p: (string | number)[]): T[] {
    return this.sql.prepare(q).all(...p) as T[];
  }
  one<T = Json>(q: string, ...p: (string | number)[]): T | undefined {
    return this.sql.prepare(q).get(...p) as T | undefined;
  }
  jsons<T = Json>(q: string, ...p: (string | number)[]): T[] {
    return this.all<{ json: string }>(q, ...p).map((r) => JSON.parse(r.json) as T);
  }

  // ------------------------------------------------------------ lecturas de sensores

  addReadings(list: Reading[]): number[] {
    const st = this.sql.prepare("INSERT INTO readings (batch, stage, sensor, value, unit, ts) VALUES (?, ?, ?, ?, ?, ?)");
    return list.map((r) => Number(st.run(r.batchId, r.stage, r.sensor, r.value, r.unit, r.timestamp).lastInsertRowid));
  }
  /** Lecturas aún sin sellar de una etapa, en orden de inserción. */
  openReadings(batch: number, stage: string) {
    return this.all<ReadingRow>("SELECT * FROM readings WHERE batch = ? AND stage = ? AND root IS NULL ORDER BY id", batch, stage);
  }
  sealReadings(ids: number[], root: string) {
    const st = this.sql.prepare("UPDATE readings SET root = ? WHERE id = ?");
    for (const id of ids) st.run(root, id);
  }
  readingsByRoot(root: string) {
    return this.all<ReadingRow>("SELECT * FROM readings WHERE root = ? ORDER BY id", root.toLowerCase());
  }
}

export interface ReadingRow {
  id: number;
  batch: number;
  stage: string;
  sensor: string;
  value: number;
  unit: string;
  ts: number;
  root: string | null;
}

export function rowToReading(r: ReadingRow): Reading {
  return { batchId: r.batch, stage: r.stage, sensor: r.sensor, value: r.value, unit: r.unit, timestamp: r.ts };
}
