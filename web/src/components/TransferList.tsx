"use client";
// TransferList (README): entrantes y salientes, con aceptar/rechazar para el destinatario.
import Link from "next/link";
import { TransferStatus } from "@/contracts/config";
import { useTx } from "@/hooks/useWallet";
import { short, type Transfer } from "@/lib/api";
import { web3 } from "@/lib/web3";
import { date, num } from "@/lib/format";
import { threadWidth } from "@/lib/geometry";
import { Thread } from "./Thread";
import { TxStatus } from "./TxStatus";
import { Button } from "@/components/ui/button";

const LABEL = ["Pendiente", "Aceptada", "Rechazada"];
const COLOR = ["", "pill-ok", "pill-no"];
const TONE = ["light", "ok", "no"] as const;
const REACH = [0.5, 1, 0.12]; // pendiente a medio camino; rechazada, de vuelta

export function TransferRow({ t, me, onDone }: { t: Transfer; me?: string | null; onDone?: () => void }) {
  const tx = useTx();
  const incoming = me && t.to.toLowerCase() === me.toLowerCase();
  const act = async (fn: () => ReturnType<typeof web3.acceptTransfer>) => {
    if (await tx.run(fn)) onDone?.();
  };
  return (
    <li data-testid={`transfer-${t.id}`}>
      <div className="grid grid-cols-[minmax(0,auto)_minmax(44px,1fr)_minmax(0,auto)] items-center gap-3 font-semibold leading-snug">
        <span>{t.fromName ?? short(t.from)}</span>
        <Thread className="h-9" track to={REACH[t.status]} tone={TONE[t.status]} width={Math.min(13, threadWidth(t.amount) + 1)} pulse={t.status === TransferStatus.Pending} flip={t.id % 2 === 1} />
        <span>{t.toName ?? short(t.to)}</span>
      </div>
      <p className="mt-1 text-muted">
        <Link href={`/tokens/${t.tokenId}`} className="text-ink underline decoration-[var(--lila-3)] underline-offset-4 hover:decoration-current">{num(t.amount)} × {t.tokenName ?? `lote #${t.tokenId}`}</Link>, {date(t.dateCreated)}
      </p>
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        {incoming && t.status === TransferStatus.Pending ? (
          <>
            <Button onClick={() => act(() => web3.acceptTransfer(BigInt(t.id)))} data-testid={`accept-${t.id}`}>Aceptar</Button>
            <Button variant="ghost" onClick={() => act(() => web3.rejectTransfer(BigInt(t.id)))} data-testid={`reject-${t.id}`}>Rechazar</Button>
          </>
        ) : (
          <span className={`pill ${COLOR[t.status]}`}>{LABEL[t.status]}</span>
        )}
      </div>
      <TxStatus tx={tx} />
    </li>
  );
}

export function TransferList({ items, me, onDone, empty = "Sin transferencias.", className = "rows" }: { items: Transfer[]; me?: string | null; onDone?: () => void; empty?: string; className?: string }) {
  if (!items.length) return <p className="text-muted">{empty}</p>;
  return <ul className={className}>{items.map((t) => <TransferRow key={t.id} t={t} me={me} onDone={onDone} />)}</ul>;
}
