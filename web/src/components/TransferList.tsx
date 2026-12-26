"use client";
// TransferList (README): entrantes y salientes, con aceptar/rechazar para el destinatario.
import Link from "next/link";
import { TransferStatus } from "@/contracts/config";
import { useTx } from "@/hooks/useWallet";
import { short, type Transfer } from "@/lib/api";
import { web3 } from "@/lib/web3";
import { TxStatus } from "./TxStatus";
import { Button } from "@/components/ui/button";

const LABEL = ["Pendiente", "Aceptada", "Rechazada"];
const COLOR = ["border-warm/60 text-warm", "border-ok/60 text-ok", "border-danger/60 text-danger"];

export function TransferRow({ t, me, onDone }: { t: Transfer; me?: string | null; onDone?: () => void }) {
  const tx = useTx();
  const incoming = me && t.to.toLowerCase() === me.toLowerCase();
  const act = async (fn: () => ReturnType<typeof web3.acceptTransfer>) => {
    if (await tx.run(fn)) onDone?.();
  };
  return (
    <li className="flex flex-wrap items-center gap-3 border-b border-line py-3 last:border-0" data-testid={`transfer-${t.id}`}>
      <span className="mono w-10 text-xs text-muted">#{t.id}</span>
      <div className="min-w-0 flex-1">
        <Link href={`/tokens/${t.tokenId}`} className="block truncate hover:text-accent">
          {t.amount} × {t.tokenName ?? `lote #${t.tokenId}`}
        </Link>
        <span className="text-xs text-muted">
          {t.fromName ?? short(t.from)} → {t.toName ?? short(t.to)} · {new Date(t.dateCreated * 1000).toLocaleDateString("es-MX")}
        </span>
      </div>
      <span className={`pill ${COLOR[t.status]}`}>{LABEL[t.status]}</span>
      {incoming && t.status === TransferStatus.Pending && (
        <span className="flex gap-2">
          <Button onClick={() => act(() => web3.acceptTransfer(BigInt(t.id)))} data-testid={`accept-${t.id}`}>Aceptar</Button>
          <Button variant="danger" onClick={() => act(() => web3.rejectTransfer(BigInt(t.id)))} data-testid={`reject-${t.id}`}>Rechazar</Button>
        </span>
      )}
      <div className="w-full empty:hidden"><TxStatus tx={tx} /></div>
    </li>
  );
}

export function TransferList({ items, me, onDone, empty = "Sin transferencias." }: { items: Transfer[]; me?: string | null; onDone?: () => void; empty?: string }) {
  if (!items.length) return <p className="text-sm text-muted">{empty}</p>;
  return <ul>{items.map((t) => <TransferRow key={t.id} t={t} me={me} onDone={onDone} />)}</ul>;
}
