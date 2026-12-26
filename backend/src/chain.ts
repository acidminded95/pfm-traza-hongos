// Conexión con la cadena: proveedor, contratos y lectura del despliegue de shared/.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Contract, JsonRpcProvider, Wallet, type ContractRunner } from "ethers";

const shared = join(dirname(fileURLToPath(import.meta.url)), "../../shared");

export interface Deployment {
  chainId: number;
  rpcUrl: string;
  supplyChain: string;
  foodTraceability: string;
  deploymentBlock: number;
  admin: string;
}

export const deployment: Deployment = JSON.parse(readFileSync(process.env.DEPLOYMENT_FILE ?? join(shared, "deployment.json"), "utf8"));
export const SC_ABI = JSON.parse(readFileSync(join(shared, "abi/SupplyChain.json"), "utf8"));
export const FT_ABI = JSON.parse(readFileSync(join(shared, "abi/FoodTraceability.json"), "utf8"));

export const RPC_URL = process.env.RPC_URL ?? deployment.rpcUrl;

export function provider(): JsonRpcProvider {
  // polling corto: Anvil mina al instante
  return new JsonRpcProvider(RPC_URL, deployment.chainId, { staticNetwork: true, pollingInterval: 1000 });
}

export function contracts(runner: ContractRunner) {
  return {
    sc: new Contract(deployment.supplyChain, SC_ABI, runner),
    ft: new Contract(deployment.foodTraceability, FT_ABI, runner),
  };
}

/** Claves públicas de Anvil (mnemónico de prueba). Solo valen en la red local. */
export const ANVIL_KEYS = [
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

export function anvilWallet(index: number, p: JsonRpcProvider): Wallet {
  return new Wallet(ANVIL_KEYS[index], p);
}
