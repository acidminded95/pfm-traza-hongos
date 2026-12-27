"use client";
// Admin (README): resumen del sistema y accesos a la gestión.
import Link from "next/link";
import { CONTRACT_CONFIG } from "@/contracts/config";
import { Guard } from "@/components/Guard";
import { PageHead } from "@/components/PageHead";
import { ThreadText } from "@/components/ThreadText";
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
      <PageHead title="Administración" lead="Quién entra a la red y cómo están sus lotes.">
        <Link href="/admin/users" className="btn-primary">Gestionar usuarios{s?.pendingUsers ? ` (${s.pendingUsers} pendientes)` : ""}</Link>
      </PageHead>
      <section className="grid grid-cols-2 gap-x-6 gap-y-5 md:grid-cols-4" aria-label="Cifras del sistema">
        {[["Usuarios", s?.users], ["Pendientes", s?.pendingUsers], ["Lotes", s?.tokens], ["Transferencias", s?.transfers], ["Eventos", s?.events], ["Certificados", s?.certificates], ["Lecturas de sensores", s?.readings], ["Último bloque", s?.lastBlock]].map(([k, v]) => (
          <div key={String(k)}>
            <p className="font-display text-[clamp(2.8rem,5vw,4.2rem)] font-bold leading-[1.3]"><ThreadText>{String(v ?? "…")}</ThreadText></p>
            <p className="font-semibold">{k}</p>
          </div>
        ))}
      </section>
      <section>
        <h2 className="mb-3 text-3xl">Lotes con alerta sanitaria</h2>
        {recalled.length ? <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">{recalled.map((l) => <TokenCard key={l.id} lot={l} />)}</div> : <p className="text-muted">Ninguno.</p>}
      </section>
      <Card as="section" className="break-words">
        <h2 className="mb-2">Contratos</h2>
        <p>SupplyChain <span className="mono break-all text-muted">{CONTRACT_CONFIG.supplyChain}</span></p>
        <p>FoodTraceability <span className="mono break-all text-muted">{CONTRACT_CONFIG.foodTraceability}</span></p>
        <p>Red <span className="mono break-all text-muted">{CONTRACT_CONFIG.chainId}</span></p>
      </Card>
    </div>
  );
}
