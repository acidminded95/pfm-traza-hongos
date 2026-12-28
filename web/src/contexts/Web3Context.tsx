"use client";
// Estado global de la cartera (README): cuenta, red, rol y si es admin. Se recuerda en localStorage
// y se reconecta sola; al cambiar de cuenta o de red en MetaMask se actualiza todo sin recargar.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { BrowserProvider } from "ethers";
import { CONTRACT_CONFIG, UserStatus, type Role } from "@/contracts/config";
import { getMetaMask, onMetaMask, type WalletProvider } from "@/lib/wallet";
import { web3, Web3Service, humanError, type UserInfo } from "@/lib/web3";

const KEY = "micelio:wallet";
const ANSWER_WITHIN = 20_000; // ms: después se suelta el botón, por si la ventana de MetaMask quedó escondida

export interface Web3State {
  account: string | null;
  chainId: number | null;
  wrongNetwork: boolean;
  isAdmin: boolean;
  user: UserInfo | null;
  role: Role | null;
  approved: boolean;
  connecting: boolean;
  error: string | null;
  connect: () => Promise<void>;
  disconnect: () => void;
  switchNetwork: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const Ctx = createContext<Web3State | null>(null);

export function Web3Provider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<string | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [user, setUser] = useState<UserInfo | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const turn = useRef(0);
  const attempt = useRef(0);

  const load = useCallback(async (addr: string) => {
    const [admin, info] = await Promise.all([web3.isAdmin(addr), web3.getUserInfo(addr)]);
    return { admin, user: info.id === 0n ? null : info };
  }, []);

  const attach = useCallback(
    async (addr: string) => {
      // si se cambia de cuenta varias veces seguidas, solo cuenta la última
      const mine = ++turn.current;
      localStorage.setItem(KEY, JSON.stringify({ connected: true }));
      const provider = new BrowserProvider(await getMetaMask());
      const [signer, network, who] = await Promise.all([
        provider.getSigner(addr),
        provider.getNetwork(),
        load(addr).catch((e) => ({ admin: false, user: null, error: humanError(e) })),
      ]);
      if (mine !== turn.current) return;
      web3.setSigner(signer);
      setIsAdmin(who.admin);
      setUser(who.user);
      setError("error" in who ? who.error : null);
      setChainId(Number(network.chainId));
      setAccount(addr);
    },
    [load],
  );

  const connect = useCallback(async () => {
    const mine = ++attempt.current;
    setConnecting(true);
    setError(null);
    const timer = setTimeout(() => {
      if (mine !== attempt.current) return;
      setConnecting(false);
      setError("MetaMask espera tu respuesta. Ábrela desde su icono, o vuelve a intentarlo.");
    }, ANSWER_WITHIN);
    try {
      const { account: a } = await Web3Service.connectWallet();
      await attach(a);
    } catch (e) {
      if (mine === attempt.current) setError(humanError(e));
    } finally {
      clearTimeout(timer);
      if (mine === attempt.current) setConnecting(false);
    }
  }, [attach]);

  const disconnect = useCallback(() => {
    turn.current++;
    setError(null);
    localStorage.removeItem(KEY);
    web3.setSigner(undefined);
    setAccount(null);
    setUser(null);
    setIsAdmin(false);
  }, []);

  const switchNetwork = useCallback(async () => {
    setError(null);
    try {
      await Web3Service.switchNetwork();
    } catch (e) {
      setError(humanError(e));
    }
  }, []);

  // reconexión automática y escucha de cambios de cuenta/red
  useEffect(() => {
    let eth: WalletProvider | null = null;
    const onAccounts = (accs: unknown) => {
      if (!localStorage.getItem(KEY)) return; // desconectada aquí: cambiar de cuenta no la vuelve a conectar
      const a = (accs as string[])[0];
      if (a) attach(a).catch((e) => setError(humanError(e)));
      else disconnect();
    };
    const onChain = (id: unknown) => setChainId(Number(id));
    const off = onMetaMask((p) => {
      eth = p;
      p.on?.("accountsChanged", onAccounts);
      p.on?.("chainChanged", onChain);
      if (!localStorage.getItem(KEY)) return;
      // si la cartera aún no responde, la página sigue sin conectar y queda el botón
      p.request({ method: "eth_accounts" }).then((accs) => {
        const a = (accs as string[])[0];
        if (a) return attach(a);
      }).catch(() => undefined);
    });
    return () => {
      off();
      eth?.removeListener?.("accountsChanged", onAccounts);
      eth?.removeListener?.("chainChanged", onChain);
    };
  }, [attach, disconnect]);

  const value = useMemo<Web3State>(
    () => ({
      account,
      chainId,
      wrongNetwork: chainId !== null && chainId !== CONTRACT_CONFIG.chainId,
      isAdmin,
      user,
      role: (user?.role as Role) ?? null,
      approved: Number(user?.status) === UserStatus.Approved,
      connecting,
      error,
      connect,
      disconnect,
      switchNetwork,
      refreshUser: async () => {
        if (!account) return;
        const who = await load(account);
        setIsAdmin(who.admin);
        setUser(who.user);
      },
    }),
    [account, chainId, isAdmin, user, connecting, error, connect, disconnect, switchNetwork, load],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useWeb3(): Web3State {
  const v = useContext(Ctx);
  if (!v) throw new Error("useWeb3 fuera de Web3Provider");
  return v;
}
