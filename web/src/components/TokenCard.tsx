"use client";
// TokenCard (README): resumen de un lote con su saldo, especie y estado sanitario.
import Link from "next/link";
import { api, features, type Lot } from "@/lib/api";

export function TokenCard({ lot, balance }: { lot: Lot; balance?: string }) {
  const f = features(lot);
  const photo = typeof f.photo === "string" ? f.photo : null;
  return (
    <Link href={`/tokens/${lot.id}`} className="card group block transition hover:border-accent" data-testid={`token-${lot.id}`}>
      <div className="flex gap-4">
        <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-raised">
          {photo ? <img src={api.fileUrl(photo)} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-2xl text-muted">⌁</div>}
        </div>
        <div className="min-w-0 flex-1">
          <p className="mono text-xs text-muted">Lote #{lot.id} · {String(f.kind ?? (lot.parentId ? "derivado" : "insumo"))}</p>
          <h3 className="truncate text-lg group-hover:text-accent">{lot.name}</h3>
          <p className="text-sm text-muted">
            {balance !== undefined ? <>Saldo <b className="text-ink">{balance}</b> de </> : null}
            {lot.totalSupply} {String(f.unit ?? "pza")}
            {typeof f.species === "string" && <> · <i>{f.species}</i></>}
          </p>
        </div>
      </div>
      {lot.recallSource > 0 && (
        <p className="mt-3 rounded-md bg-danger/10 px-2 py-1 text-xs text-danger">
          Alerta sanitaria {lot.recallSource === lot.id ? "en este lote" : `heredada del lote #${lot.recallSource}`}
        </p>
      )}
    </Link>
  );
}
