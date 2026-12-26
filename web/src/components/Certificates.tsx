"use client";
// Certificados (TFM 1) con su estado calculado (válido, caducado, revocado) y revocación por el emisor.
import { CERT_STATUS } from "@/contracts/config";
import { useTx, useWallet } from "@/hooks/useWallet";
import { short, type Certificate } from "@/lib/api";
import { web3 } from "@/lib/web3";
import { TxStatus } from "./TxStatus";
import { Button } from "@/components/ui/button";

const COLOR = ["border-ok/60 text-ok", "border-warm/60 text-warm", "border-danger/60 text-danger"];

function Row({ c }: { c: Certificate }) {
  const { account, isAdmin } = useWallet();
  const tx = useTx();
  const canRevoke = c.status === 0 && (isAdmin || account?.toLowerCase() === c.issuerAddress?.toLowerCase());
  return (
    <li className="border-b border-line py-3 last:border-0" data-testid={`cert-${c.id}`}>
      <div className="flex flex-wrap items-center gap-3">
        <span className={`pill ${COLOR[c.status]}`}>{CERT_STATUS[c.status]}</span>
        <span className={`flex-1 ${c.status === 2 ? "line-through opacity-70" : ""}`}>{c.certificateType}</span>
        {canRevoke && (
          <Button variant="danger" className="text-xs"
            onClick={() => {
              const reason = prompt("Motivo de la revocación");
              if (reason) void tx.run(() => web3.revokeCertificate(BigInt(c.id), reason));
            }}
          >
            Revocar
          </Button>
        )}
      </div>
      <p className="mt-1 text-xs text-muted">
        {c.lotName && <span className="block text-warm">Lote #{c.batchId} · {c.lotName}</span>}
        {c.issuer} · emitido {new Date(c.issuedDate * 1000).toLocaleDateString("es-MX")} · caduca {new Date(c.expiryDate * 1000).toLocaleDateString("es-MX")} · documento <span className="mono">{short(c.documentHash)}</span>
      </p>
      <TxStatus tx={tx} />
    </li>
  );
}

export function Certificates({ items }: { items: Certificate[] }) {
  if (!items.length) return <p className="text-sm text-muted">Sin certificados.</p>;
  return <ul>{items.map((c) => <Row key={c.id} c={c} />)}</ul>;
}
