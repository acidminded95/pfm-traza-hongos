"use client";
// Certificados (TFM 1) con su estado calculado (válido, caducado, revocado) y revocación por el emisor.
import { CERT_STATUS } from "@/contracts/config";
import { useTx, useWallet } from "@/hooks/useWallet";
import { short, type Certificate } from "@/lib/api";
import { web3 } from "@/lib/web3";
import { date } from "@/lib/format";
import { SporePrint } from "./Art";
import { Thread } from "./Thread";
import { TxStatus } from "./TxStatus";
import { Button } from "@/components/ui/button";

const COLOR = ["pill-ok", "", "pill-no"];

function Row({ c }: { c: Certificate }) {
  const { account, isAdmin } = useWallet();
  const tx = useTx();
  const canRevoke = c.status === 0 && (isAdmin || account?.toLowerCase() === c.issuerAddress?.toLowerCase());
  return (
    <li className="grid grid-cols-[64px_minmax(0,1fr)] gap-x-4 sm:grid-cols-[84px_minmax(0,1fr)]" data-testid={`cert-${c.id}`}>
      <SporePrint seed={c.id * 7 + 3} ok={c.status === 0} />
      <div>
      <b className="font-display text-lg leading-snug">{c.certificateType}</b>
      <div className="my-1.5 flex flex-wrap items-center gap-3">
        <Thread className="h-7 w-16" to={c.status === 0 ? 1 : 0.42} track tone={c.status === 0 ? "ok" : c.status === 2 ? "no" : "light"} />
        <span className={`pill ${COLOR[c.status]}`}>{CERT_STATUS[c.status]}</span>
        {canRevoke && (
          <Button variant="danger"
            onClick={() => {
              const reason = prompt("Motivo de la revocación");
              if (reason) void tx.run(() => web3.revokeCertificate(BigInt(c.id), reason));
            }}
          >
            Revocar
          </Button>
        )}
      </div>
      <p className="text-sm text-muted">
        {c.lotName && <span className="block">Lote #{c.batchId}, {c.lotName}</span>}
        {c.issuer}. Del {date(c.issuedDate)} al {date(c.expiryDate)}. Documento <span className="mono">{short(c.documentHash)}</span>
      </p>
      <TxStatus tx={tx} />
      </div>
    </li>
  );
}

export function Certificates({ items }: { items: Certificate[] }) {
  if (!items.length) return <p className="text-muted">Sin certificados.</p>;
  return <ul className="rows">{items.map((c) => <Row key={c.id} c={c} />)}</ul>;
}
