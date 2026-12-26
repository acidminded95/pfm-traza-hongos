// Pruebas del backend sin cadena: Merkle, sensores, archivos con CID y la API sobre una base temporal.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, test } from "node:test";
import type { AddressInfo } from "node:net";
import { Db } from "../src/db.ts";
import { FileStore } from "../src/files.ts";
import { leafOf, proofOf, rootOf, verify, type Reading } from "../src/merkle.ts";
import { simulate, summarize } from "../src/sensors.ts";
import { createApp } from "../src/server.ts";

const reading = (i: number): Reading => ({ batchId: 7, stage: "incubacion", sensor: "humedad", value: 60 + i / 10, unit: "%", timestamp: 1_700_000_000 + i * 1800 });

describe("Merkle de lecturas", () => {
  for (const n of [1, 2, 3, 5, 8, 13]) {
    test(`todas las pruebas verifican con ${n} hojas`, () => {
      const leaves = Array.from({ length: n }, (_, i) => leafOf(reading(i)));
      const root = rootOf(leaves);
      leaves.forEach((leaf, i) => assert.ok(verify(leaf, proofOf(leaves, i), root)));
    });
  }
  test("una lectura alterada no verifica", () => {
    const list = Array.from({ length: 6 }, (_, i) => reading(i));
    const leaves = list.map(leafOf);
    const root = rootOf(leaves);
    const forged = leafOf({ ...list[2], value: list[2].value + 0.1 });
    assert.equal(verify(forged, proofOf(leaves, 2), root), false);
  });
  test("la raíz depende del orden y del lote", () => {
    const leaves = [0, 1, 2].map((i) => leafOf(reading(i)));
    assert.notEqual(rootOf(leaves), rootOf([leafOf({ ...reading(0), batchId: 8 }), leaves[1], leaves[2]]));
  });
  test("sin lecturas no hay raíz", () => assert.throws(() => rootOf([])));
});

describe("Simulador de sensores", () => {
  test("es determinista", () => assert.deepEqual(simulate(3, "secado", 1_700_000_000), simulate(3, "secado", 1_700_000_000)));
  test("sin anomalía todo queda en rango", () => {
    const s = summarize(simulate(3, "fructificacion", 1_700_000_000, 24));
    for (const v of Object.values(s)) assert.equal(v.fuera, 0);
  });
  test("con anomalía la humedad sale de rango", () => {
    const s = summarize(simulate(3, "fructificacion", 1_700_000_000, 24, 30, true));
    assert.equal(s.humedad.fuera, 1);
  });
});

describe("API sin cadena", () => {
  let dir: string;
  let base: string;
  let server: ReturnType<typeof createApp>;
  const post = (p: string, b: unknown) => fetch(base + p, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) });

  before(async () => {
    dir = mkdtempSync(join(tmpdir(), "micelio-"));
    const db = new Db(dir);
    db.put("tokens", 1, { id: 1, name: "Esporas de Reishi", creator: "0xabc", totalSupply: 10, parents: [], children: [2], recallSource: 0 });
    db.put("events", 1, { id: 1, batchId: 1, eventType: "control", actor: "0xabc", timestamp: 5, metadata: "{}" }, 1);
    db.put("tokens", 2, { id: 2, name: "Bolsas inoculadas", creator: "0xdef", totalSupply: 5, parents: [{ id: 1, amount: 2 }], children: [], recallSource: 1 });
    server = createApp(db, new FileStore(dir));
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  after(() => {
    server.close();
    rmSync(dir, { recursive: true, force: true });
  });

  test("health y stats", async () => {
    const h = await (await fetch(base + "/api/health")).json();
    assert.equal(h.ok, true);
    assert.equal(h.tokens, 2);
    assert.equal(h.recalled, 1);
  });
  test("detalle y genealogía", async () => {
    const t = await (await fetch(base + "/api/tokens/2")).json();
    assert.equal(t.parents[0].name, "Esporas de Reishi");
    assert.equal(t.events.length, 0);
    assert.equal(t.inheritedEvents[0].lotName, "Esporas de Reishi");
    const tr = await (await fetch(base + "/api/trace/2")).json();
    assert.equal(tr.up.parents[0].id, 1);
    assert.equal(tr.up.parents[0].amount, 2);
    assert.equal((await fetch(base + "/api/tokens/99")).status, 404);
  });
  test("archivo: CID estable y descarga", async () => {
    const body = { name: "foto.svg", mime: "image/svg+xml", base64: Buffer.from("<svg/>").toString("base64") };
    const a = await (await post("/api/files", body)).json();
    const b = await (await post("/api/files", body)).json();
    assert.match(a.cid, /^bafkrei/);
    assert.equal(a.cid, b.cid);
    const res = await fetch(`${base}/ipfs/${a.cid}`);
    assert.equal(await res.text(), "<svg/>");
    assert.equal((await post("/api/files", { ...body, mime: "application/x-sh" })).status, 415);
  });
  test("lecturas: simular, sellar, consultar y probar", async () => {
    assert.equal((await post("/api/simulate", { batchId: 2, stage: "incubacion", hours: 2 })).status, 201);
    const sealed = await (await post("/api/readings/seal", { batchId: 2, stage: "incubacion" })).json();
    assert.equal(sealed.count, 12);
    const got = await (await fetch(`${base}/api/readings/${sealed.root}`)).json();
    assert.equal(got.valid, true);
    const proof = await (await fetch(`${base}/api/readings/${sealed.root}/proof/5`)).json();
    assert.equal(proof.verified, true);
    const check = await (await post("/api/readings/verify", { leaf: proof.leaf, proof: proof.proof, root: sealed.root })).json();
    assert.equal(check.verified, true);
    // sellar otra vez sin lecturas nuevas falla
    assert.equal((await post("/api/readings/seal", { batchId: 2, stage: "incubacion" })).status, 400);
  });
  test("lecturas con etapa inválida", async () => {
    assert.equal((await post("/api/readings", { batchId: 2, stage: "magia", readings: [{ sensor: "x", value: 1 }] })).status, 400);
  });
  test("chat sin clave responde con reglas locales", async () => {
    const r = await (await post("/api/chat", { messages: [{ role: "user", content: "¿hay alertas?" }] })).json();
    assert.equal(r.model, "reglas locales");
    assert.match(r.reply, /#2/);
  });
  test("JSON roto y ruta desconocida", async () => {
    const bad = await fetch(base + "/api/chat", { method: "POST", body: "{" });
    assert.equal(bad.status, 400);
    assert.equal((await fetch(base + "/api/nada")).status, 404);
  });
});
