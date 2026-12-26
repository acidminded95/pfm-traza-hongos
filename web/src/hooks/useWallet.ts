"use client";
// useWallet (README): atajo sobre el contexto, más un ayudante para enviar transacciones con estado.
import { useCallback, useState } from "react";
import type { ContractTransactionResponse } from "ethers";
import { useWeb3 } from "@/contexts/Web3Context";
import { humanError } from "@/lib/web3";
import { api } from "@/lib/api";

export function useWallet() {
  return useWeb3();
}

export type TxState = { status: "idle" | "signing" | "mining" | "done" | "error"; hash?: string; error?: string };

/** Firma, espera al bloque y pide al backend que indexe, para que la interfaz refleje el cambio al momento. */
export function useTx() {
  const [state, setState] = useState<TxState>({ status: "idle" });
  const run = useCallback(async (send: () => Promise<ContractTransactionResponse>) => {
    try {
      setState({ status: "signing" });
      const tx = await send();
      setState({ status: "mining", hash: tx.hash });
      await tx.wait();
      await api.sync().catch(() => undefined);
      setState({ status: "done", hash: tx.hash });
      return true;
    } catch (e) {
      setState({ status: "error", error: humanError(e) });
      return false;
    }
  }, []);
  return { ...state, run, reset: () => setState({ status: "idle" }) };
}
