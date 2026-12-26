// Direcciones, red y ABIs. scripts/sync-deployment.mjs reescribe deployment.json tras cada despliegue.
import deployment from "./deployment.json";
import SupplyChainAbi from "./SupplyChain.abi.json";
import FoodTraceabilityAbi from "./FoodTraceability.abi.json";

export const CONTRACT_CONFIG = {
  /** Contrato principal del enunciado (el mismo que `supplyChain`) y su ABI. */
  address: (process.env.NEXT_PUBLIC_SUPPLY_CHAIN ?? deployment.supplyChain) as `0x${string}`,
  abi: SupplyChainAbi,
  chainId: Number(process.env.NEXT_PUBLIC_CHAIN_ID ?? deployment.chainId),
  rpcUrl: process.env.NEXT_PUBLIC_RPC_URL ?? deployment.rpcUrl,
  supplyChain: (process.env.NEXT_PUBLIC_SUPPLY_CHAIN ?? deployment.supplyChain) as `0x${string}`,
  foodTraceability: (process.env.NEXT_PUBLIC_FOOD_TRACEABILITY ?? deployment.foodTraceability) as `0x${string}`,
  adminAddress: deployment.admin as `0x${string}`,
  apiUrl: process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8711",
};

const EXPLORERS: Record<number, string> = { 11155111: "https://sepolia.etherscan.io" };

/** Red del despliegue: Anvil en local o Sepolia. */
export const NETWORK_CONFIG = {
  chainId: CONTRACT_CONFIG.chainId,
  chainName: CONTRACT_CONFIG.chainId === 11155111 ? "Sepolia" : "Anvil local (Micelio)",
  rpcUrls: [CONTRACT_CONFIG.rpcUrl],
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  explorer: EXPLORERS[CONTRACT_CONFIG.chainId],
};

export const ABIS = { SupplyChain: SupplyChainAbi, FoodTraceability: FoodTraceabilityAbi };

/** Roles del README; Authority y Auditor son los añadidos de Micelio. */
export const ROLES = ["Producer", "Factory", "Retailer", "Consumer", "Authority", "Auditor"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABEL: Record<Role, string> = {
  Producer: "Proveedor de insumos",
  Factory: "Granja y procesado",
  Retailer: "Distribuidor",
  Consumer: "Restaurante o cliente",
  Authority: "Autoridad sanitaria",
  Auditor: "Auditor",
};

/** Flujo dirigido: a quién puede enviar cada rol. */
export const NEXT_ROLE: Partial<Record<Role, Role>> = { Producer: "Factory", Factory: "Retailer", Retailer: "Consumer" };

export enum UserStatus { Pending, Approved, Rejected, Canceled }
export enum TransferStatus { Pending, Accepted, Rejected }
export const BATCH_STATUS = ["Creado", "En tránsito", "En proceso", "Control de calidad", "Exportado", "Entregado"];
export const CERT_STATUS = ["Válido", "Caducado", "Revocado"];
/** Equivalencia de roles con el TFM 1 (ActorRole): Factory → Processor, Retailer → Transporter. */
export const ACTOR_ROLE: Partial<Record<Role, number>> = { Producer: 1, Factory: 2, Retailer: 3, Authority: 5 };
