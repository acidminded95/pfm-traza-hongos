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

const SHOWN = 9;
/** Con pocos lotes las tarjetas se ensanchan para llenar la fila. */
const COLUMNS: Record<number, string> = { 1: "", 2: "sm:grid-cols-2", 4: "sm:grid-cols-2" };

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
  const alerts = useLive(() => api.lots());
  const transfers = useLive(() => api.transfers(account!), [account]);
  const activity = useLive(() => api.activity(12));
  const pending = (transfers.data ?? []).filter((t) => t.status === 0 && t.to.toLowerCase() === account!.toLowerCase());
  const canCreate = role === "Producer" || role === "Factory" || role === "Retailer";

  // quien no guarda lotes (autoridad, auditor, administrador) ve los que tienen alerta
  const own = canCreate || Boolean(mine.data?.length);
  const lots = (own ? mine.data : alerts.data?.filter((l) => l.recallSource > 0)) ?? [];

  return (
    <div className="space-y-6">
      <PageHead title="Panel" lead={role && NEXT_ROLE[role as Role] ? `Lo que entra, lo que queda y lo que sale. Tus envíos van a: ${ROLE_LABEL[NEXT_ROLE[role as Role]!].toLowerCase()}.` : "Lo que pasa en la red en este momento."}>
          {canCreate && <Link href="/tokens/create" className="btn-primary">Crear lote</Link>}
          {isAdmin && <Link href="/admin/users" className="btn-ghost">Usuarios ({stats.data?.pendingUsers ?? 0} pendientes)</Link>}
      </PageHead>

      <section className="card grid grid-cols-2 gap-x-2 gap-y-3 py-4! sm:gap-x-6 md:grid-cols-5" aria-label="Cifras">
        {([
          ["Lotes", stats.data?.tokens],
          ["Transferencias", stats.data?.transfers],
          ["Pendientes para ti", pending.length],
          ["Certificados", stats.data?.certificates],
          ["Con alerta", stats.data?.recalled],
        ] as const).map(([k, v]) => (
          <div key={k} className="flex items-center gap-3">
            <p className="font-display text-[2.6rem] font-bold leading-[1.3]"><ThreadText>{String(v ?? "…")}</ThreadText></p>
            <p className="font-semibold leading-tight">{k}</p>
          </div>
        ))}
      </section>

      {pending.length > 0 && (
        <Card as="section">
          <h2 className="mb-2">Esperan tu firma</h2>
          <TransferList items={pending} me={account} onDone={transfers.reload} className={pending.length > 1 ? "grid gap-x-12 gap-y-6 lg:grid-cols-2" : ""} />
        </Card>
      )}

      {(lots.length > 0 || canCreate) && (
        <section>
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-6">
            <h2 className="text-3xl">{own ? "Mis lotes" : "Lotes con alerta"}</h2>
            {lots.length > SHOWN && <Link href="/tokens" className="inline-flex min-h-11 items-center font-semibold underline decoration-[var(--lila-3)] underline-offset-4">Ver los {lots.length} lotes</Link>}
          </div>
          <div className={`grid grid-cols-1 gap-5 ${COLUMNS[lots.length] ?? "sm:grid-cols-2 lg:grid-cols-3"}`}>
            {lots.slice(0, SHOWN).map((l) => <TokenCard key={l.id} lot={l} balance={own ? l.balance : undefined} />)}
          </div>
          {mine.data?.length === 0 && canCreate && <p className="text-muted">Aún no tienes lotes.</p>}
        </section>
      )}

      <Card as="section">
        <h2 className="mb-3">Actividad en la cadena</h2>
        <div className="grid gap-x-10 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 4, 8].map((from) => (
            <ul key={from} className="relative space-y-3 pl-8 before:absolute before:bottom-2 before:left-1.5 before:top-2 before:w-1.5 before:rounded-full before:bg-accent empty:hidden">
              {(activity.data ?? []).slice(from, from + 4).map((a) => (
                <li key={`${a.tx}-${a.name}`}>
                  {ACTIVITY[a.name] ?? a.name}{"tokenId" in a.args || "batchId" in a.args ? <>, <Link href={`/tokens/${String(a.args.tokenId ?? a.args.batchId)}`} className="mono underline decoration-[var(--lila-3)] underline-offset-4">#{String(a.args.tokenId ?? a.args.batchId)}</Link></> : null}
                  <span className="block text-sm text-muted">Bloque {a.block}</span>
                </li>
              ))}
            </ul>
          ))}
        </div>
      </Card>
    </div>
  );
}
