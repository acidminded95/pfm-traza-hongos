// Web3Service (README): toda la interacción con los contratos pasa por aquí.
// Lecturas con un proveedor JSON-RPC propio; escrituras con el firmante de MetaMask.
import { BrowserProvider, Contract, JsonRpcProvider, type Eip1193Provider, type Signer } from "ethers";
import { ABIS, CONTRACT_CONFIG, type Role } from "@/contracts/config";

declare global {
  interface Window {
    ethereum?: Eip1193Provider & { on?: (e: string, f: (...a: unknown[]) => void) => void; removeListener?: (e: string, f: (...a: unknown[]) => void) => void };
  }
}

export interface UserInfo { id: bigint; userAddress: string; role: string; status: number }

/** Traduce el error de un revert (errores personalizados) a un mensaje legible. */
export function humanError(e: unknown): string {
  const x = e as { code?: string | number; shortMessage?: string; reason?: string; revert?: { name?: string }; info?: { error?: { message?: string } } };
  if (x?.code === "ACTION_REJECTED" || x?.code === 4001) return "Has cancelado la firma en la cartera.";
  const name = x?.revert?.name;
  const MAP: Record<string, string> = {
    NotAdmin: "Solo el administrador puede hacerlo.",
    NotApproved: "Tu cuenta aún no está aprobada.",
    InvalidRole: "Rol no válido.",
    AlreadyRegistered: "Ya tienes una solicitud pendiente o aprobada.",
    RoleCannotCreate: "Tu rol no puede crear este tipo de lote.",
    InvalidParent: "Lote de origen no válido.",
    InsufficientBalance: "Saldo insuficiente.",
    InvalidRecipient: "Destinatario no válido o no aprobado.",
    InvalidRoleTransfer: "El flujo no permite enviar a ese rol.",
    NotRecipient: "Solo el destinatario puede responder.",
    TransferNotPending: "La transferencia ya no está pendiente.",
    TokenRecalled: "Lote bloqueado por una alerta sanitaria.",
    NotAuthority: "Solo una autoridad sanitaria puede hacerlo.",
    InactiveActor: "Registra tu actor (perfil) antes de operar.",
    NotHolder: "Debes poseer el lote o haberlo creado.",
    InvalidExpiry: "La caducidad debe ser futura.",
    WrongRole: "Ese rol no coincide con el aprobado.",
  };
  if (name && MAP[name]) return MAP[name];
  return x?.reason ?? x?.shortMessage ?? x?.info?.error?.message ?? String(e);
}

export class Web3Service {
  readonly read: JsonRpcProvider;
  private signer?: Signer;

  constructor() {
    this.read = new JsonRpcProvider(CONTRACT_CONFIG.rpcUrl, CONTRACT_CONFIG.chainId, { staticNetwork: true });
  }

  setSigner(s?: Signer) {
    this.signer = s;
  }

  sc(write = false) {
    return new Contract(CONTRACT_CONFIG.supplyChain, ABIS.SupplyChain, write ? this.mustSigner() : this.read);
  }
  ft(write = false) {
    return new Contract(CONTRACT_CONFIG.foodTraceability, ABIS.FoodTraceability, write ? this.mustSigner() : this.read);
  }
  private mustSigner(): Signer {
    if (!this.signer) throw new Error("Conecta tu cartera primero.");
    return this.signer;
  }

  static async connectWallet(): Promise<{ provider: BrowserProvider; account: string; chainId: number }> {
    if (!window.ethereum) throw new Error("No se encontró MetaMask en este navegador.");
    const provider = new BrowserProvider(window.ethereum);
    const [account] = (await provider.send("eth_requestAccounts", [])) as string[];
    const chainId = Number((await provider.getNetwork()).chainId);
    return { provider, account, chainId };
  }

  static async switchNetwork() {
    const id = `0x${CONTRACT_CONFIG.chainId.toString(16)}`;
    try {
      await window.ethereum!.request({ method: "wallet_switchEthereumChain", params: [{ chainId: id }] });
    } catch (e) {
      if ((e as { code?: number }).code !== 4902) throw e;
      await window.ethereum!.request({
        method: "wallet_addEthereumChain",
        params: [{ chainId: id, chainName: "Anvil local (Micelio)", rpcUrls: [CONTRACT_CONFIG.rpcUrl], nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 } }],
      });
    }
  }

  // ------------------------------------------------------------ usuarios (README)
  async getUserInfo(addr: string): Promise<UserInfo> {
    return (await this.sc().getUserInfo(addr)) as UserInfo;
  }
  async isAdmin(addr: string): Promise<boolean> {
    return this.sc().isAdmin(addr);
  }
  requestUserRole(role: Role) {
    return this.sc(true).requestUserRole(role);
  }
  changeStatusUser(addr: string, status: number) {
    return this.sc(true).changeStatusUser(addr, status);
  }

  // ------------------------------------------------------------ tokens
  createToken(name: string, supply: bigint, features: string, parentId: bigint) {
    return this.sc(true).createToken(name, supply, features, parentId);
  }
  createDerivedToken(name: string, supply: bigint, features: string, parents: bigint[], amounts: bigint[]) {
    return this.sc(true).createDerivedToken(name, supply, features, parents, amounts);
  }
  getToken(id: bigint) {
    return this.sc().getToken(id);
  }
  getTokenBalance(id: bigint, addr: string): Promise<bigint> {
    return this.sc().getTokenBalance(id, addr);
  }
  getUserTokens(addr: string): Promise<bigint[]> {
    return this.sc().getUserTokens(addr);
  }

  // ------------------------------------------------------------ transferencias
  transfer(to: string, id: bigint, amount: bigint) {
    return this.sc(true).transfer(to, id, amount);
  }
  acceptTransfer(id: bigint) {
    return this.sc(true).acceptTransfer(id);
  }
  rejectTransfer(id: bigint) {
    return this.sc(true).rejectTransfer(id);
  }
  getUserTransfers(addr: string): Promise<bigint[]> {
    return this.sc().getUserTransfers(addr);
  }
  getTransfer(id: bigint) {
    return this.sc().getTransfer(id);
  }

  // ------------------------------------------------------------ alertas sanitarias
  recallToken(id: bigint, reason: string) {
    return this.sc(true).recallToken(id, reason);
  }
  liftRecall(id: bigint) {
    return this.sc(true).liftRecall(id);
  }

  // ------------------------------------------------------------ TFM 1
  registerActor(name: string, role: number, location: string) {
    return this.ft(true).registerActor(name, role, location);
  }
  getActor(addr: string) {
    return this.ft().getActor(addr);
  }
  recordEvent(batch: bigint, type: string, location: string, metadata: string) {
    return this.ft(true).recordEvent(batch, type, location, metadata);
  }
  updateBatchStatus(batch: bigint, status: number) {
    return this.ft(true).updateBatchStatus(batch, status);
  }
  issueCertificate(batch: bigint, type: string, issuer: string, docHash: string, expiry: bigint) {
    return this.ft(true).issueCertificate(batch, type, issuer, docHash, expiry);
  }
  revokeCertificate(id: bigint, reason: string) {
    return this.ft(true).revokeCertificate(id, reason);
  }
  verifyCertificate(id: bigint): Promise<boolean> {
    return this.ft().verifyCertificate(id);
  }
}

export const web3 = new Web3Service();
