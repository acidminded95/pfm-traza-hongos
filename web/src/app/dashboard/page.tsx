"use client";
// Panel (README): cifras, mis lotes, transferencias que esperan mi firma y actividad reciente.
import Link from "next/link";
import { NEXT_ROLE, ROLE_LABEL, type Role } from "@/contracts/config";
import { Guard } from "@/components/Guard";
import { TokenCard } from "@/components/TokenCard";
import { TransferList } from "@/components/TransferList";
import { useLive } from "@/hooks/useLive";
import { useWallet } from "@/hooks/useWallet";
import { api } from "@/lib/api";
import { Card } from "@/components/ui/card";

const ACTIVITY: Record<string, string> = {
  TokenCreated: "Lote creado",
  TransferRequested: "Transferencia enviada",
  TransferAccepted: "Transferencia aceptada",
  TransferRejected: "Transferencia rechazada",
  UserRoleRequested: "Rol solicitado",
  UserStatusChanged: "Estado de usuario",
  InputsConsumed: "Insumos consumidos",
  RecallIssued: "Alerta sanitaria",
  RecallLifted: "Alerta levantada",
  BatchEventRecorded: "Evento registrado",
  CertificateIssued: "Certificado emitido",
  CertificateRevoked: "Certificado revocado",
  ActorRegistered: "Actor registrado",
  BatchStatusChanged: "Estado de lote",
  BatchCreated: "Lote creado (TFM)",
};

export default function Dashboard() {
  return (
    <Guard>
      <DashboardInner />
    </Guard>
  );
}

function DashboardInner() {
  const { account, role, isAdmin } = useWallet();
  const stats = useLive(() => api.stats());
  const mine = useLive(() => api.lots({ holder: account! }), [account]);
  const transfers = useLive(() => api.transfers(account!), [account]);
  const activity = useLive(() => api.activity(12));
  const pending = (transfers.data ?? []).filter((t) => t.status === 0 && t.to.toLowerCase() === account!.toLowerCase());
  const canCreate = role === "Producer" || role === "Factory" || role === "Retailer";

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-warm">{isAdmin ? "Administrador" : ROLE_LABEL[role as Role]}</p>
          <h1 className="text-4xl">Panel</h1>
          {role && NEXT_ROLE[role as Role] && <p className="text-sm text-muted">Envías a: {ROLE_LABEL[NEXT_ROLE[role as Role]!]}</p>}
        </div>
        <div className="flex gap-2">
          {canCreate && <Link href="/tokens/create" className="btn-primary">Crear lote</Link>}
          {isAdmin && <Link href="/admin/users" className="btn-ghost">Usuarios ({stats.data?.pendingUsers ?? 0} pendientes)</Link>}
        </div>
      </div>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-5" aria-label="Cifras">
        {[
          ["Lotes", stats.data?.tokens],
          ["Transferencias", stats.data?.transfers],
          ["Pendientes para ti", pending.length],
          ["Certificados", stats.data?.certificates],
          ["Con alerta", stats.data?.recalled],
        ].map(([k, v]) => (
          <div key={String(k)} className="card">
            <p className="text-3xl" style={{ fontFamily: "var(--font-display)" }}>{v ?? "…"}</p>
            <p className="text-xs text-muted">{k}</p>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.4fr_1fr]">
        <section>
          <h2 className="mb-3 text-2xl">Mis lotes</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(mine.data ?? []).map((l) => <TokenCard key={l.id} lot={l} />)}
          </div>
          {mine.data?.length === 0 && <p className="text-sm text-muted">Aún no tienes lotes.</p>}
        </section>
        <section className="space-y-6">
          <Card>
            <h2 className="mb-2 text-xl">Esperan tu firma</h2>
            <TransferList items={pending} me={account} onDone={transfers.reload} empty="Nada pendiente." />
          </Card>
          <Card>
            <h2 className="mb-2 text-xl">Actividad en la cadena</h2>
            <ul className="space-y-2 text-sm">
              {(activity.data ?? []).map((a) => (
                <li key={`${a.tx}-${a.name}`} className="flex justify-between gap-2">
                  <span>{ACTIVITY[a.name] ?? a.name}{"tokenId" in a.args || "batchId" in a.args ? ` · #${String(a.args.tokenId ?? a.args.batchId)}` : ""}</span>
                  <span className="mono text-xs text-muted">bloque {a.block}</span>
                </li>
              ))}
            </ul>
          </Card>
        </section>
      </div>
    </div>
  );
}
