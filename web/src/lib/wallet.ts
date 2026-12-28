// Encuentra MetaMask aunque haya más carteras instaladas. Todas compiten por window.ethereum y gana cualquiera
// (Phantom, por ejemplo, lo ocupa), así que se pregunta por EIP-6963 y se elige por su identificador.
import type { Eip1193Provider } from "ethers";

export type WalletProvider = Eip1193Provider & {
  isMetaMask?: boolean;
  isPhantom?: boolean;
  providers?: WalletProvider[];
  on?: (e: string, f: (...a: unknown[]) => void) => void;
  removeListener?: (e: string, f: (...a: unknown[]) => void) => void;
};

declare global {
  interface Window {
    ethereum?: WalletProvider;
  }
}

const LEGACY_AFTER = 400; // ms que se espera un anuncio antes de mirar window.ethereum
const GIVE_UP_AFTER = 1500;

let found: WalletProvider | null = null;
let started = false;
const waiting = new Set<(p: WalletProvider) => void>();

function settle(p: WalletProvider) {
  if (found) return;
  found = p;
  for (const fn of [...waiting]) fn(p);
  waiting.clear();
}

/** Versiones antiguas de MetaMask no se anuncian; Phantom también dice ser MetaMask y hay que descartarla. */
function legacy() {
  const eth = window.ethereum;
  const p = [...(eth?.providers ?? []), eth].find((x) => x?.isMetaMask && !x.isPhantom);
  if (p) settle(p);
}

function start() {
  if (started) return;
  started = true;
  window.addEventListener("eip6963:announceProvider", (e) => {
    const d = (e as CustomEvent<{ info?: { rdns?: string }; provider?: WalletProvider }>).detail;
    if (d?.provider && /^io\.metamask(\.|$)/.test(d.info?.rdns ?? "")) settle(d.provider);
  });
  window.dispatchEvent(new Event("eip6963:requestProvider"));
  setTimeout(legacy, LEGACY_AFTER);
}

/** Avisa en cuanto aparece MetaMask, ahora o más tarde. Devuelve cómo dejar de esperar. */
export function onMetaMask(fn: (p: WalletProvider) => void): () => void {
  start();
  if (found) fn(found);
  else waiting.add(fn);
  return () => void waiting.delete(fn);
}

/** MetaMask, o un error claro si no está instalada o está apagada. */
export function getMetaMask(): Promise<WalletProvider> {
  start();
  if (found) return Promise.resolve(found);
  return new Promise((resolve, reject) => {
    const off = onMetaMask((p) => {
      clearTimeout(timer);
      resolve(p);
    });
    const timer = setTimeout(() => {
      legacy();
      off();
      reject(new Error("No se encontró MetaMask en este navegador. Instálala o actívala y recarga la página."));
    }, GIVE_UP_AFTER);
  });
}
