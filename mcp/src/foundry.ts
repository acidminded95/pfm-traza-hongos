// Servidor MCP de Foundry (requisito del README): deja que un asistente maneje Anvil, forge, cast
// y chisel sobre este repo. Solo red local: las firmas usan índices de cuentas de Anvil, nunca
// claves que pase el usuario. Cada orden corre con execFile (sin shell) y con tiempo límite.
import { execFile, spawn, type ChildProcess } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const SC = join(ROOT, "sc");
const BIN = process.env.FOUNDRY_BIN ?? join(process.env.HOME ?? "", ".foundry/bin");
const RPC = process.env.RPC_URL ?? "http://127.0.0.1:8551";
const ANVIL_KEYS = [
  "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80",
  "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d",
  "0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a",
  "0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6",
  "0x47e179ec197488593b187f80a00eb0da91f1b9d0b13f8733639f19c30a34926a",
  "0x8b3a350cf5c34c9194ca85829a2df0ec3153be0318b5e2d3348e872092edffba",
  "0x92db14e403b83dfe3df233f83dfa3a0d7096f21ca9b0d6d6b8d88b2b4ec1564e",
  "0x4bbbf85ce3377467afe5d46f804f221813b2bb87f24d81f60f1fcdbf7cbf4356",
  "0xdbda1821b80551c9d65939329250298aa3472ba22feea921c0cf5d620ea67b97",
  "0x2a871d0798f97d79848a013d4936a73bf4cc922c825d33c1cf7073dff6d409c6",
];

/** Ejecuta una herramienta de Foundry y devuelve su salida (recortada) como texto MCP. */
export function run(tool: string, args: string[], opts: { cwd?: string; timeout?: number } = {}) {
  return new Promise<{ content: { type: "text"; text: string }[]; isError?: boolean }>((resolve) => {
    execFile(join(BIN, tool), args, { cwd: opts.cwd ?? SC, timeout: opts.timeout ?? 120_000, maxBuffer: 8 * 1024 * 1024, env: { ...process.env, NO_COLOR: "1" } }, (err, stdout, stderr) => {
      const text = `${stdout}${stderr ? `\n${stderr}` : ""}`.trim().slice(-20_000) || (err ? String(err) : "ok");
      resolve({ content: [{ type: "text", text }], isError: err ? true : undefined });
    });
  });
}
const text = (t: string, isError = false) => ({ content: [{ type: "text" as const, text: t }], isError: isError || undefined });
const rpcUrl = (u?: string) => {
  const url = u ?? RPC;
  if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url)) throw new Error("solo se permiten RPC locales");
  return url;
};

let anvil: ChildProcess | null = null;
const server = new McpServer({ name: "micelio-foundry", version: "1.0.0" });

server.registerTool(
  "anvil_start",
  { description: "Arranca un nodo Anvil local (chain 31337).", inputSchema: { port: z.number().int().min(1024).max(65535).default(8551), blockTime: z.number().int().min(0).max(60).optional() } },
  async ({ port, blockTime }) => {
    if (anvil && anvil.exitCode === null) return text(`Anvil ya está en marcha (pid ${anvil.pid}).`);
    const args = ["--port", String(port), "--chain-id", "31337", ...(blockTime ? ["--block-time", String(blockTime)] : [])];
    anvil = spawn(join(BIN, "anvil"), args, { cwd: ROOT, stdio: "ignore" });
    await new Promise((r) => setTimeout(r, 1500));
    return anvil.exitCode === null ? text(`Anvil en http://127.0.0.1:${port} (pid ${anvil.pid}).`) : text("Anvil no arrancó (¿puerto ocupado?).", true);
  },
);
server.registerTool("anvil_stop", { description: "Para el Anvil que arrancó este servidor.", inputSchema: {} }, async () => {
  if (!anvil || anvil.exitCode !== null) return text("No hay Anvil arrancado por este servidor.");
  anvil.kill();
  return text("Anvil parado.");
});
server.registerTool("anvil_status", { description: "Bloque actual y chain id del RPC local.", inputSchema: { rpcUrl: z.string().optional() } }, async ({ rpcUrl: u }) => {
  const url = rpcUrl(u);
  const [id, block] = await Promise.all([run("cast", ["chain-id", "--rpc-url", url], { timeout: 10_000 }), run("cast", ["block-number", "--rpc-url", url], { timeout: 10_000 })]);
  return text(`RPC ${url} · chain ${id.content[0].text} · bloque ${block.content[0].text}`, Boolean(id.isError || block.isError));
});

server.registerTool("forge_build", { description: "Compila los contratos (con tamaños).", inputSchema: {} }, () => run("forge", ["build", "--sizes"]));
server.registerTool(
  "forge_test",
  { description: "Ejecuta las pruebas. match filtra por nombre de test o contrato.", inputSchema: { match: z.string().regex(/^[\w*.|-]*$/).optional(), contract: z.string().regex(/^\w*$/).optional(), verbosity: z.number().int().min(0).max(4).default(1) } },
  ({ match, contract, verbosity }) =>
    run("forge", ["test", ...(match ? ["--match-test", match] : []), ...(contract ? ["--match-contract", contract] : []), ...(verbosity ? [`-${"v".repeat(verbosity)}`] : [])], { timeout: 300_000 }),
);
server.registerTool("forge_coverage", { description: "Informe de cobertura resumido.", inputSchema: {} }, () => run("forge", ["coverage", "--report", "summary"], { timeout: 300_000 }));
server.registerTool(
  "forge_deploy",
  { description: "Despliega SupplyChain y FoodTraceability en el RPC local con la cuenta 0 de Anvil y sincroniza shared/.", inputSchema: { rpcUrl: z.string().optional() } },
  async ({ rpcUrl: u }) => {
    const url = rpcUrl(u);
    const out = await run("forge", ["script", "script/Deploy.s.sol", "--rpc-url", url, "--private-key", ANVIL_KEYS[0], "--broadcast"], { timeout: 180_000 });
    if (out.isError) return out;
    const sync = await new Promise<string>((r) => execFile(process.execPath, [join(ROOT, "scripts/sync-deployment.mjs"), "31337", url], { cwd: ROOT, timeout: 30_000 }, (e, so, se) => r(`${so}${se}${e ? String(e) : ""}`)));
    return text(`${out.content[0].text.slice(-3000)}\n${sync}`);
  },
);

server.registerTool(
  "cast_call",
  { description: "Llamada de lectura: cast call <to> <firma> [args].", inputSchema: { to: z.string().regex(/^0x[0-9a-fA-F]{40}$/), sig: z.string().min(3), args: z.array(z.string()).default([]), rpcUrl: z.string().optional() } },
  ({ to, sig, args, rpcUrl: u }) => run("cast", ["call", to, sig, ...args, "--rpc-url", rpcUrl(u)], { timeout: 20_000 }),
);
server.registerTool(
  "cast_send",
  { description: "Transacción firmada con una cuenta de Anvil (índice 0-9). Solo red local.", inputSchema: { to: z.string().regex(/^0x[0-9a-fA-F]{40}$/), sig: z.string().min(3), args: z.array(z.string()).default([]), account: z.number().int().min(0).max(9), rpcUrl: z.string().optional() } },
  ({ to, sig, args, account, rpcUrl: u }) => run("cast", ["send", to, sig, ...args, "--private-key", ANVIL_KEYS[account], "--rpc-url", rpcUrl(u)], { timeout: 30_000 }),
);
server.registerTool("cast_balance", { description: "Saldo en ETH de una dirección.", inputSchema: { address: z.string().regex(/^0x[0-9a-fA-F]{40}$/), rpcUrl: z.string().optional() } }, ({ address, rpcUrl: u }) =>
  run("cast", ["balance", address, "--ether", "--rpc-url", rpcUrl(u)], { timeout: 15_000 }),
);
server.registerTool("cast_receipt", { description: "Recibo de una transacción.", inputSchema: { tx: z.string().regex(/^0x[0-9a-fA-F]{64}$/), rpcUrl: z.string().optional() } }, ({ tx, rpcUrl: u }) =>
  run("cast", ["receipt", tx, "--rpc-url", rpcUrl(u)], { timeout: 15_000 }),
);
server.registerTool(
  "cast_rpc",
  { description: "Llamada JSON-RPC cruda (eth_*, anvil_*, evm_*).", inputSchema: { method: z.string().regex(/^(eth|anvil|evm|net|web3)_\w+$/), params: z.array(z.string()).default([]), rpcUrl: z.string().optional() } },
  ({ method, params, rpcUrl: u }) => run("cast", ["rpc", method, ...params, "--rpc-url", rpcUrl(u)], { timeout: 15_000 }),
);
server.registerTool("chisel_eval", { description: "Evalúa una expresión de Solidity con chisel.", inputSchema: { code: z.string().min(1).max(4000) } }, ({ code }) =>
  run("chisel", ["eval", code], { timeout: 60_000 }),
);

if (import.meta.url === `file://${process.argv[1]}`) {
  await server.connect(new StdioServerTransport());
  process.on("exit", () => anvil?.kill());
}
