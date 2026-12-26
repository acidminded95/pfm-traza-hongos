"use client";
// Estado global de la cartera (README): cuenta, red, rol y si es admin. Se recuerda en localStorage
// y se reconecta sola; al cambiar de cuenta o de red en MetaMask se actualiza todo sin recargar.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { BrowserProvider } from "ethers";
import { CONTRACT_CONFIG, UserStatus, type Role } from "@/contracts/config";
import { web3, Web3Service, humanError, type UserInfo } from "@/lib/web3";

const KEY = "micelio:wallet";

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

  const load = useCallback(async (addr: string) => {
    const [admin, info] = await Promise.all([web3.isAdmin(addr), web3.getUserInfo(addr)]);
    setIsAdmin(admin);
    setUser(info.id === 0n ? null : info);
  }, []);

  const attach = useCallback(
    async (addr: string) => {
      const provider = new BrowserProvider(window.ethereum!);
      web3.setSigner(await provider.getSigner(addr));
      const network = await provider.getNetwork();
      localStorage.setItem(KEY, JSON.stringify({ connected: true }));
      // primero el rol y luego la cuenta: así la interfaz nunca mezcla la cuenta nueva con el rol anterior
      await load(addr).catch((e) => {
        setIsAdmin(false);
        setUser(null);
        setError(humanError(e));
      });
      setChainId(Number(network.chainId));
      setAccount(addr);
    },
    [load],
  );

  const connect = useCallback(async () => {
    setConnecting(true);
    setError(null);
    try {
      const { account: a } = await Web3Service.connectWallet();
      await attach(a);
    } catch (e) {
      setError(humanError(e));
    } finally {
      setConnecting(false);
    }
  }, [attach]);

  const disconnect = useCallback(() => {
    localStorage.removeItem(KEY);
    web3.setSigner(undefined);
    setAccount(null);
    setUser(null);
    setIsAdmin(false);
  }, []);

  // reconexión automática y escucha de cambios de cuenta/red
  useEffect(() => {
    const eth = window.ethereum;
    if (!eth) return;
    if (localStorage.getItem(KEY)) {
      eth.request({ method: "eth_accounts" }).then((accs) => {
        const a = (accs as string[])[0];
        if (a) void attach(a);
      });
    }
    const onAccounts = (accs: unknown) => {
      if (!localStorage.getItem(KEY)) return; // desconectada aquí: cambiar de cuenta no la vuelve a conectar
      const a = (accs as string[])[0];
      if (a) void attach(a);
      else disconnect();
    };
    const onChain = (id: unknown) => setChainId(Number(id));
    eth.on?.("accountsChanged", onAccounts);
    eth.on?.("chainChanged", onChain);
    return () => {
      eth.removeListener?.("accountsChanged", onAccounts);
      eth.removeListener?.("chainChanged", onChain);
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
      switchNetwork: Web3Service.switchNetwork,
      refreshUser: async () => {
        if (account) await load(account);
      },
    }),
    [account, chainId, isAdmin, user, connecting, error, connect, disconnect, load],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useWeb3(): Web3State {
  const v = useContext(Ctx);
  if (!v) throw new Error("useWeb3 fuera de Web3Provider");
  return v;
}
