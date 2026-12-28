/**
 * Wallet EIP-1193 simulada que se inyecta como window.ethereum. Reenvía todo a Anvil, que firma
 * con sus cuentas desbloqueadas, y permite provocar lo que en MetaMask haría la persona:
 * cambiar de cuenta o de red, y rechazar una transacción.
 */
export type WalletControls = {
  switchAccount(index: number): void;
  setChain(hex: string): void;
  rejectNext(): void;
  /** la siguiente petición de cambio de red falla con este código */
  failSwitch(code: number): void;
  /** eth_requestAccounts se queda sin responder, como una ventana de MetaMask escondida */
  holdConnect(): void;
  hideContract(hidden: boolean): void;
  sentCount(): number;
};

declare global {
  interface Window {
    __wallet: WalletControls;
  }
}

export function installWallet(rpcUrl: string) {
  const accounts = [
    "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
    "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
    "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC",
    "0x90F79bf6EB2c4f870365E785982E1f101E93b906",
    "0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65",
    "0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc",
    "0x976EA74026E726554dB657fA54763abd0C3a0aa9",
    "0x14dC79964da2C08b23698B3D3cc7Ca32193d9955",
    "0x23618e81E3f5cdF7f54C3d65f7FBc0aBf5B21E8f",
    "0xa0Ee7A142d267C1f36714E4a8F75612F20a79720",
  ];
  const listeners: Record<string, ((value: unknown) => void)[]> = {};
  const emit = (event: string, value: unknown) => (listeners[event] ?? []).forEach((fn) => fn(value));
  const store = {
    get: (key: string, fallback: string) => localStorage.getItem(`wallet:${key}`) ?? fallback,
    set: (key: string, value: string) => localStorage.setItem(`wallet:${key}`, value),
  };
  const current = () => accounts[Number(store.get("account", "0"))];
  const connected = () => store.get("connected", "0") === "1";
  let rejectNext = false;
  let switchError = 0;
  let hold = false;
  let hideContract = false;

  const rpc = async (method: string, params: unknown[]) => {
    const response = await fetch(rpcUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    });
    const body = await response.json();
    if (body.error) throw body.error;
    return body.result;
  };

  const provider = {
    isMetaMask: true,
    on(event: string, fn: (value: unknown) => void) {
      (listeners[event] ??= []).push(fn);
    },
    removeListener(event: string, fn: (value: unknown) => void) {
      listeners[event] = (listeners[event] ?? []).filter((other) => other !== fn);
    },
    async request({ method, params = [] }: { method: string; params?: unknown[] }) {
      switch (method) {
        case "eth_requestAccounts":
          if (hold) return new Promise(() => undefined);
          store.set("connected", "1");
          return [current()];
        case "eth_accounts":
          return connected() ? [current()] : [];
        case "eth_chainId":
          return store.get("chain", "0x7a69");
        case "wallet_revokePermissions":
          store.set("connected", "0");
          return null;
        case "wallet_switchEthereumChain": {
          if (switchError) {
            const code = switchError;
            switchError = 0;
            throw { code, message: "wallet error" };
          }
          const { chainId } = (params as { chainId: string }[])[0];
          store.set("chain", chainId);
          emit("chainChanged", chainId);
          return null;
        }
        case "eth_getCode":
          if (hideContract) return "0x";
          return rpc(method, params);
        case "eth_sendTransaction":
          if (rejectNext) {
            rejectNext = false;
            throw { code: 4001, message: "User rejected the request." };
          }
          store.set("sent", String(Number(store.get("sent", "0")) + 1));
          return rpc(method, params);
        default:
          return rpc(method, params);
      }
    },
  };

  (window as unknown as { ethereum: unknown }).ethereum = provider;
  const announce = () => window.dispatchEvent(new CustomEvent("eip6963:announceProvider", {
    detail: Object.freeze({ info: { uuid: "mm", name: "MetaMask", icon: "", rdns: "io.metamask" }, provider }),
  }));
  window.addEventListener("eip6963:requestProvider", announce);
  announce();

  window.__wallet = {
    switchAccount(index) {
      store.set("account", String(index));
      emit("accountsChanged", [accounts[index]]);
    },
    setChain(hex) {
      store.set("chain", hex);
      emit("chainChanged", hex);
    },
    rejectNext() {
      rejectNext = true;
    },
    holdConnect() {
      hold = true;
    },
    failSwitch(code) {
      switchError = code;
    },
    hideContract(hidden) {
      hideContract = hidden;
    },
    sentCount: () => Number(store.get("sent", "0")),
  };
}

/** Phantom simulada: ocupa window.ethereum, dice ser MetaMask, falla en todo y apunta lo que le piden. */
export function installPhantom() {
  const calls: string[] = [];
  const provider = {
    isMetaMask: true,
    isPhantom: true,
    on: (event: string) => void calls.push(`on:${event}`),
    removeListener: () => undefined,
    async request({ method }: { method: string }) {
      calls.push(method);
      throw new Error("Unexpected error");
    },
  };
  Object.defineProperty(window, "ethereum", { get: () => provider, set: () => undefined, configurable: false });
  const announce = () => window.dispatchEvent(new CustomEvent("eip6963:announceProvider", {
    detail: Object.freeze({ info: { uuid: "ph", name: "Phantom", icon: "", rdns: "app.phantom" }, provider }),
  }));
  window.addEventListener("eip6963:requestProvider", announce);
  announce();
  (window as unknown as { __phantom: string[] }).__phantom = calls;
}
