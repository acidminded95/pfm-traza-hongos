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
import { PageHead } from "@/components/PageHead";
import { ThreadText } from "@/components/ThreadText";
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
  BatchCreated: "Lote creado",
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
      <PageHead title="Panel" lead={role && NEXT_ROLE[role as Role] ? `Lo que entra, lo que queda y lo que sale. Tus envíos van a: ${ROLE_LABEL[NEXT_ROLE[role as Role]!].toLowerCase()}.` : "Lo que pasa en la red en este momento."}>
          {canCreate && <Link href="/tokens/create" className="btn-primary">Crear lote</Link>}
          {isAdmin && <Link href="/admin/users" className="btn-ghost">Usuarios ({stats.data?.pendingUsers ?? 0} pendientes)</Link>}
      </PageHead>

      <section className="grid grid-cols-2 gap-x-6 gap-y-5 md:grid-cols-5" aria-label="Cifras">
        {[
          ["Lotes", stats.data?.tokens],
          ["Transferencias", stats.data?.transfers],
          ["Pendientes para ti", pending.length],
          ["Certificados", stats.data?.certificates],
          ["Con alerta", stats.data?.recalled],
        ].map(([k, v]) => (
          <div key={String(k)}>
            <p className="font-display text-[clamp(2.8rem,5vw,4.2rem)] font-bold leading-[1.3]"><ThreadText>{String(v ?? "…")}</ThreadText></p>
            <p className="font-semibold">{k}</p>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.4fr_1fr]">
        <section>
          <h2 className="mb-3 text-3xl">Mis lotes</h2>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            {(mine.data ?? []).map((l) => <TokenCard key={l.id} lot={l} balance={l.balance} />)}
          </div>
          {mine.data?.length === 0 && <p className="text-muted">Aún no tienes lotes.</p>}
        </section>
        <section className="space-y-6">
          <Card>
            <h2 className="mb-2">Esperan tu firma</h2>
            <TransferList items={pending} me={account} onDone={transfers.reload} empty="Nada pendiente." />
          </Card>
          <Card>
            <h2 className="mb-2">Actividad en la cadena</h2>
            <ul className="relative space-y-3 pl-8 before:absolute before:bottom-2 before:left-1.5 before:top-2 before:w-1.5 before:rounded-full before:bg-accent">
              {(activity.data ?? []).map((a) => (
                <li key={`${a.tx}-${a.name}`}>
                  {ACTIVITY[a.name] ?? a.name}{"tokenId" in a.args || "batchId" in a.args ? <>, <Link href={`/tokens/${String(a.args.tokenId ?? a.args.batchId)}`} className="mono underline decoration-[var(--lila-3)] underline-offset-4">#{String(a.args.tokenId ?? a.args.batchId)}</Link></> : null}
                  <span className="block text-sm text-muted">Bloque {a.block}</span>
                </li>
              ))}
            </ul>
          </Card>
        </section>
      </div>
    </div>
  );
}
