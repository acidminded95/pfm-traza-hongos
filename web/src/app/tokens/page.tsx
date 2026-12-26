"use client";
// Lotes (README): los que tengo y, para Auditor/Autoridad/admin, toda la red. Con búsqueda.
import Link from "next/link";
import { useState } from "react";
import { Guard } from "@/components/Guard";
import { StateArt } from "@/components/Art";
import { PageHead } from "@/components/PageHead";
import { TokenCard } from "@/components/TokenCard";
import { useLive } from "@/hooks/useLive";
import { useWallet } from "@/hooks/useWallet";
import { api } from "@/lib/api";

export default function Tokens() {
  return (
    <Guard>
      <TokensInner />
    </Guard>
  );
}

function TokensInner() {
  const { account, role, isAdmin } = useWallet();
  const seesAll = isAdmin || role === "Auditor" || role === "Authority";
  const [scope, setScope] = useState<"mine" | "all">(seesAll ? "all" : "mine");
  const [q, setQ] = useState("");
  const lots = useLive(() => api.lots(scope === "mine" ? { holder: account!, q } : { q }), [scope, q, account]);
  const canCreate = role === "Producer" || role === "Factory" || role === "Retailer";
  return (
    <div className="space-y-6">
      <PageHead title="Lotes" lead="Abre un lote para ver su historia, transferirlo o registrar evidencias.">
        {canCreate && <Link href="/tokens/create" className="btn-primary">Crear lote</Link>}
      </PageHead>
      <div className="flex flex-wrap items-center gap-3">
        <input className="input max-w-xs" placeholder="Buscar: reishi, sustrato…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar lotes" />
        <div className="flex gap-2" role="group" aria-label="Qué lotes">
          {(["mine", "all"] as const).map((s) => (
            <button key={s} className="chip" aria-pressed={scope === s} onClick={() => setScope(s)}>
              {s === "mine" ? "Míos" : "Toda la red"}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {(lots.data ?? []).map((l) => <TokenCard key={l.id} lot={l} balance={l.balance} />)}
      </div>
      {lots.data?.length === 0 && (
        <div className="py-6 text-center">
          <StateArt name="vacia" />
          <p className="mt-3">{q ? "Ningún lote coincide. Prueba con otro nombre." : "No hay lotes que mostrar."}</p>
        </div>
      )}
    </div>
  );
}
