import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WalletProvider } from "@/lib/wallet";

const make = (x: Partial<WalletProvider> = {}) => ({ request: vi.fn(), ...x }) as unknown as WalletProvider;
const announce = (rdns: string, provider: WalletProvider) =>
  window.dispatchEvent(new CustomEvent("eip6963:announceProvider", { detail: { info: { rdns }, provider } }));

describe("elección de MetaMask", () => {
  let mod: typeof import("@/lib/wallet");
  beforeEach(async () => {
    vi.useFakeTimers();
    vi.resetModules();
    mod = await import("@/lib/wallet");
  });
  afterEach(() => {
    vi.useRealTimers();
    delete window.ethereum;
  });

  it("elige la anunciada por MetaMask aunque Phantom ocupe window.ethereum", async () => {
    const phantom = make({ isMetaMask: true, isPhantom: true });
    const metamask = make({ isMetaMask: true });
    window.ethereum = phantom;
    const got = mod.getMetaMask();
    announce("app.phantom", phantom);
    announce("io.metamask", metamask);
    expect(await got).toBe(metamask);
    expect(await mod.getMetaMask()).toBe(metamask); // ya encontrada: responde al momento
  });

  it("acepta una MetaMask antigua que no se anuncia", async () => {
    const metamask = make({ isMetaMask: true });
    window.ethereum = make({ isMetaMask: true, isPhantom: true, providers: [metamask] });
    const got = mod.getMetaMask();
    await vi.advanceTimersByTimeAsync(500);
    expect(await got).toBe(metamask);
  });

  it("con solo Phantom avisa, y si MetaMask aparece después la escucha", async () => {
    window.ethereum = make({ isMetaMask: true, isPhantom: true });
    const seen = vi.fn();
    mod.onMetaMask(seen);
    const got = expect(mod.getMetaMask()).rejects.toThrow(/No se encontró MetaMask/);
    await vi.advanceTimersByTimeAsync(2000);
    await got;
    expect(seen).not.toHaveBeenCalled();
    const metamask = make();
    announce("io.metamask", metamask);
    expect(seen).toHaveBeenCalledWith(metamask);
  });
});
