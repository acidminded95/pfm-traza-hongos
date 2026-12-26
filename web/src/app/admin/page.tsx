"use client";
// Admin (README): resumen del sistema y accesos a la gestión.
import Link from "next/link";
import { CONTRACT_CONFIG } from "@/contracts/config";
import { Guard } from "@/components/Guard";
import { TokenCard } from "@/components/TokenCard";
import { useLive } from "@/hooks/useLive";
import { api } from "@/lib/api";
import { Card } from "@/components/ui/card";

export default function Admin() {
  return (
    <Guard admin>
      <AdminInner />
    </Guard>
  );
}

function AdminInner() {
  const stats = useLive(() => api.stats());
  const lots = useLive(() => api.lots());
  const recalled = (lots.data ?? []).filter((l) => l.recallSource > 0);
  const s = stats.data;
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-4xl">Administración</h1>
        <Link href="/admin/users" className="btn-primary">Gestionar usuarios{s?.pendingUsers ? ` (${s.pendingUsers} pendientes)` : ""}</Link>
      </div>
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="Cifras del sistema">
        {[["Usuarios", s?.users], ["Pendientes", s?.pendingUsers], ["Lotes", s?.tokens], ["Transferencias", s?.transfers], ["Eventos", s?.events], ["Certificados", s?.certificates], ["Lecturas de sensores", s?.readings], ["Último bloque", s?.lastBlock]].map(([k, v]) => (
          <div key={String(k)} className="card">
            <p className="text-3xl" style={{ fontFamily: "var(--font-display)" }}>{v ?? "…"}</p>
            <p className="text-xs text-muted">{k}</p>
          </div>
        ))}
      </section>
      <section>
        <h2 className="mb-3 text-2xl">Lotes con alerta sanitaria</h2>
        {recalled.length ? <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{recalled.map((l) => <TokenCard key={l.id} lot={l} />)}</div> : <p className="text-sm text-muted">Ninguno.</p>}
      </section>
      <Card as="section" className="text-sm">
        <h2 className="mb-2 text-xl">Contratos</h2>
        <p>SupplyChain <span className="mono text-muted">{CONTRACT_CONFIG.supplyChain}</span></p>
        <p>FoodTraceability <span className="mono text-muted">{CONTRACT_CONFIG.foodTraceability}</span></p>
        <p>Red <span className="mono text-muted">{CONTRACT_CONFIG.chainId}</span></p>
      </Card>
    </div>
  );
}
