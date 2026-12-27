"use client";
// TokenCard (README): resumen de un lote con su saldo, especie y estado sanitario.
import Link from "next/link";
import { features, type Lot } from "@/lib/api";
import { num, unitOf } from "@/lib/format";
import { Icon, lotIcon } from "./Art";
import { Thread } from "./Thread";

export function TokenCard({ lot, balance }: { lot: Lot; balance?: string }) {
  const f = features(lot);
  const unit = unitOf({ name: lot.name, featuresJson: f });
  const alert = lot.recallSource > 0;
  return (
    <Link href={`/tokens/${lot.id}`} className="card group flex flex-col gap-3" data-testid={`token-${lot.id}`}>
      <div className="flex items-center gap-4">
        <Icon name={lotIcon({ name: lot.name, featuresJson: f })} className="h-[76px] w-[76px] flex-none rounded-full bg-raised p-2.5" />
        <div className="min-w-0 flex-1">
          <p className="mono text-muted">#{lot.id}</p>
          <h3 className="leading-snug group-hover:underline">{lot.name}</h3>
          <p className="text-sm text-muted">
            {balance !== undefined ? <><b className="text-ink">{num(balance)}</b> de </> : null}
            {num(lot.totalSupply)} {unit}
            {typeof f.species === "string" && <>, <i>{f.species}</i></>}
          </p>
        </div>
      </div>
      {balance !== undefined && <Thread className="mt-auto h-6" track to={Number(balance) / Math.max(1, lot.totalSupply)} width={11} tone={alert ? "no" : "light"} flip={lot.id % 2 === 1} />}
      {alert && (
        <p className="rounded-md bg-danger-bg px-3 py-1.5 text-sm font-semibold text-danger">
          Alerta sanitaria {lot.recallSource === lot.id ? "en este lote" : `heredada del lote #${lot.recallSource}`}
        </p>
      )}
    </Link>
  );
}
