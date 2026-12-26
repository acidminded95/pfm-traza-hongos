#!/usr/bin/env node
// Copia direcciones y ABI del último despliegue a shared/ (backend y MCP) y a web/src/contracts/.
// uso: node scripts/sync-deployment.mjs <chainId> <rpcUrl> [archivo]
// Con [archivo] solo escribe ahí las direcciones y no toca la configuración local.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const [chainId, rpcUrl, only] = process.argv.slice(2);
const run = JSON.parse(readFileSync(join(root, `sc/broadcast/Deploy.s.sol/${chainId}/run-latest.json`), "utf8"));
const created = run.transactions.filter((t) => t.transactionType === "CREATE");
const addr = (name) => created.find((t) => t.contractName === name).contractAddress;
const firstReceipt = run.receipts.find((r) => r.transactionHash === created[0].hash);

const deployment = {
  chainId: Number(chainId),
  rpcUrl,
  supplyChain: addr("SupplyChain"),
  foodTraceability: addr("FoodTraceability"),
  deploymentBlock: Number(firstReceipt.blockNumber),
  admin: run.transactions[0].transaction.from,
};
if (only) {
  writeFileSync(join(root, only), JSON.stringify(deployment, null, 2) + "\n");
  process.exit(0);
}
const abi = (name) => JSON.parse(readFileSync(join(root, `sc/out/${name}.sol/${name}.json`), "utf8")).abi;

mkdirSync(join(root, "shared/abi"), { recursive: true });
writeFileSync(join(root, "shared/deployment.json"), JSON.stringify(deployment, null, 2) + "\n");
for (const n of ["SupplyChain", "FoodTraceability"]) {
  writeFileSync(join(root, `shared/abi/${n}.json`), JSON.stringify(abi(n), null, 2) + "\n");
}

// web/src/contracts: lo pide el README (config.ts con dirección, ABI y admin)
const web = join(root, "web/src/contracts");
mkdirSync(web, { recursive: true });
writeFileSync(join(web, "deployment.json"), JSON.stringify(deployment, null, 2) + "\n");
writeFileSync(join(web, "SupplyChain.abi.json"), JSON.stringify(abi("SupplyChain")) + "\n");
writeFileSync(join(web, "FoodTraceability.abi.json"), JSON.stringify(abi("FoodTraceability")) + "\n");
console.log(`[sync] ${deployment.supplyChain} / ${deployment.foodTraceability} (bloque ${deployment.deploymentBlock})`);
