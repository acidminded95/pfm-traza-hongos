"use client";
import type { TxState } from "@/hooks/useWallet";

/** Estado de una transacción: firmando, en bloque, hecha o error legible. */
export function TxStatus({ tx }: { tx: TxState }) {
  if (tx.status === "idle") return null;
  const text = { signing: "Firma en MetaMask…", mining: "Esperando al bloque…", done: "Hecho.", error: tx.error }[tx.status];
  const color = tx.status === "error" ? "text-danger" : tx.status === "done" ? "text-ok" : "text-muted";
  return (
    <p role="status" className={`text-sm ${color}`} data-testid="tx-status">
      {text} {tx.hash && <span className="mono text-xs opacity-70">{tx.hash.slice(0, 10)}…</span>}
    </p>
  );
}
