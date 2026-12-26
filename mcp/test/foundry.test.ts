// Prueba de humo del MCP de Foundry: arranca el servidor por stdio y llama a varias herramientas.
// Necesita el Anvil de scripts/dev.sh en marcha (puerto 8551) con los contratos desplegados.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const dep = JSON.parse(readFileSync(new URL("../../shared/deployment.json", import.meta.url), "utf8"));
const client = new Client({ name: "prueba", version: "1.0.0" });
const call = async (name: string, args: Record<string, unknown> = {}) => {
  const r = (await client.callTool({ name, arguments: args })) as { content: { text: string }[]; isError?: boolean };
  return { text: r.content[0].text, isError: Boolean(r.isError) };
};

before(async () => {
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [new URL("../src/foundry.ts", import.meta.url).pathname], env: { ...process.env } as Record<string, string> }));
});
after(() => client.close());

test("expone las herramientas de Foundry", async () => {
  const names = (await client.listTools()).tools.map((t) => t.name);
  for (const n of ["anvil_start", "anvil_stop", "anvil_status", "forge_build", "forge_test", "forge_coverage", "forge_deploy", "cast_call", "cast_send", "cast_balance", "cast_receipt", "cast_rpc", "chisel_eval"]) assert.ok(names.includes(n), n);
});
test("anvil_status y cast_call leen la red local", async () => {
  assert.match((await call("anvil_status")).text, /chain 31337/);
  const r = await call("cast_call", { to: dep.supplyChain, sig: "nextTokenId()(uint256)" });
  assert.equal(r.isError, false);
  assert.ok(Number(r.text) >= 1);
});
test("rechaza RPC remotos y métodos no permitidos", async () => {
  assert.equal((await call("cast_balance", { address: dep.admin, rpcUrl: "https://mainnet.example" })).isError, true);
  assert.equal((await call("cast_rpc", { method: "personal_sign" })).isError, true);
});
test("chisel_eval evalúa Solidity", async () => {
  const r = await call("chisel_eval", { code: "uint256(7) * 6" });
  assert.match(r.text, /42/);
});
