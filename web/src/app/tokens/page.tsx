"use client";
// Lotes (README): los que tengo y, para Auditor/Autoridad/admin, toda la red. Con búsqueda.
import Link from "next/link";
import { useState } from "react";
import { Guard } from "@/components/Guard";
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
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="flex-1 text-4xl">Lotes</h1>
        <input className="input max-w-xs" placeholder="Buscar: reishi, sustrato…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar lotes" />
        <div className="flex rounded-lg border border-line p-1 text-sm">
          {(["mine", "all"] as const).map((s) => (
            <button key={s} className={`rounded-md px-3 py-1 ${scope === s ? "bg-raised text-ink" : "text-muted"}`} onClick={() => setScope(s)}>
              {s === "mine" ? "Míos" : "Toda la red"}
            </button>
          ))}
        </div>
        {canCreate && <Link href="/tokens/create" className="btn-primary">Crear lote</Link>}
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {(lots.data ?? []).map((l) => <TokenCard key={l.id} lot={l} />)}
      </div>
      {lots.data?.length === 0 && <p className="text-muted">No hay lotes que mostrar.</p>}
    </div>
  );
}
