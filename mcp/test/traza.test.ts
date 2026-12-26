// Prueba de humo del MCP de trazabilidad. Necesita el backend de scripts/dev.sh (puerto 8711).
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const client = new Client({ name: "prueba", version: "1.0.0" });
const call = async (name: string, args: Record<string, unknown> = {}) => {
  const r = (await client.callTool({ name, arguments: args })) as { content: { text: string }[]; isError?: boolean };
  return { json: JSON.parse(r.content[0].text), isError: Boolean(r.isError) };
};

before(() => client.connect(new StdioClientTransport({ command: process.execPath, args: [new URL("../src/traza.ts", import.meta.url).pathname] })));
after(() => client.close());

test("stats y búsqueda", async () => {
  assert.ok((await call("stats")).json.tokens > 0);
  const found = (await call("search_lots", { query: "reishi" })).json;
  assert.ok(found.length > 0);
});
test("genealogía de un producto llega a un insumo", async () => {
  const lot = (await call("search_lots", { query: "Cápsulas de Reishi" })).json[0];
  const t = (await call("trace_lot", { id: lot.id })).json;
  let n = t.up;
  while (n.parents?.length) n = n.parents[0];
  assert.equal(n.featuresJson?.kind ?? "insumo", "insumo");
});
test("lote inexistente da error", async () => {
  assert.equal((await call("get_lot", { id: 99999 })).isError, true);
});
