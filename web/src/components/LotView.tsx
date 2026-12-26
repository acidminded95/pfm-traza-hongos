"use client";
// Vista completa de un lote, usada por /tokens/[id] (con acciones) y por la página pública /trace/[id].
import dynamic from "next/dynamic";
import Link from "next/link";
import { BATCH_STATUS } from "@/contracts/config";
import { useLive } from "@/hooks/useLive";
import { useWallet } from "@/hooks/useWallet";
import { api, features, meta, short } from "@/lib/api";
import { Certificates } from "./Certificates";
import { Genealogy } from "./Genealogy";
import { AuthorityPanel, EvidenceForm, StatusForm } from "./LotActions";
import { QrCode } from "./QrCode";
import { Timeline } from "./Timeline";
import { TransferList } from "./TransferList";
import type { Stop } from "./MapView";
import { Card } from "@/components/ui/card";

const MapView = dynamic(() => import("./MapView"), { ssr: false, loading: () => <div className="h-80 animate-pulse rounded-xl bg-raised" /> });

export function LotView({ id, actions = true }: { id: string; actions?: boolean }) {
  const { account, role, isAdmin } = useWallet();
  const lot = useLive(() => api.lot(id), [id]);
  const trace = useLive(() => api.trace(id), [id]);
  if (lot.error) return <Card as="p" className="text-danger">{lot.error === "lote no encontrado" ? `No existe el lote #${id}.` : lot.error}</Card>;
  if (!lot.data) return <p className="text-muted">Cargando lote #{id}…</p>;
  const l = lot.data;
  const f = features(l);
  const me = account?.toLowerCase();
  const myBalance = l.balances.find((b) => b.address === me)?.amount ?? "0";
  const participant = Boolean(me) && (l.creator.toLowerCase() === me || myBalance !== "0" || role === "Authority" || isAdmin);
  // el recorrido y la historia incluyen los lotes de los que procede
  const history = [...l.inheritedEvents, ...l.events].sort((a, b) => a.timestamp - b.timestamp || a.id - b.id);
  const stops: Stop[] = history
    .map((e) => ({ e, m: meta(e) }))
    .filter(({ m }) => m.geo)
    .map(({ e, m }) => ({ ...(m.geo as { lat: number; lng: number }), label: e.location, when: e.timestamp }));
  const photo = typeof f.photo === "string" ? f.photo : null;
  const hidden = new Set(["photo", "species", "kind", "unit", "origin"]);

  return (
    <article className="space-y-8" data-testid="lot-view">
      {l.recallSource > 0 && (
        <div role="alert" className="rounded-xl border border-danger/50 bg-danger/10 p-4 text-danger" data-testid="recall-banner">
          <b>Alerta sanitaria.</b>{" "}
          {l.recallSource === l.id ? (
            <>Este lote está retirado: {l.recall.reason}.</>
          ) : (
            <>Heredada del <Link className="underline" href={`/tokens/${l.recallSource}`}>lote #{l.recallSource}</Link>, que forma parte de su origen. No se puede transferir ni usar como insumo.</>
          )}
        </div>
      )}

      <header className="grid grid-cols-1 gap-6 md:grid-cols-[1fr_auto]">
        <div className="flex gap-5">
          {photo && <img src={api.fileUrl(photo)} alt="" className="hidden h-32 w-44 rounded-xl object-cover sm:block" />}
          <div>
            <p className="mono text-sm text-muted">Lote #{l.id} · {BATCH_STATUS[l.status] ?? ""}</p>
            <h1 className="text-4xl">{l.name}</h1>
            <p className="mt-1 text-muted">
              {l.totalSupply} {String(f.unit ?? "pza")} {typeof f.species === "string" && <>· <i>{f.species}</i></>} · creado por {l.creatorName ?? short(l.creator)} el {new Date(l.dateCreated * 1000).toLocaleDateString("es-MX")}
            </p>
            <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
              {Object.entries(f).filter(([k]) => !hidden.has(k)).map(([k, v]) => (
                <div key={k}><dt className="inline text-muted">{k}: </dt><dd className="inline">{String(v)}</dd></div>
              ))}
            </dl>
            {actions && participant && myBalance !== "0" && l.recallSource === 0 && role !== "Consumer" && (
              <Link href={`/tokens/${l.id}/transfer`} className="btn-primary mt-4">Transferir (saldo {myBalance})</Link>
            )}
          </div>
        </div>
        <QrCode id={l.id} />
      </header>

      <Card as="section">
        <h2 className="mb-4 text-2xl">Genealogía</h2>
        {trace.data ? <Genealogy up={trace.data.up} down={trace.data.down} base={actions ? "/tokens" : "/trace"} /> : <p className="text-muted">…</p>}
      </Card>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.3fr_1fr]">
        <section>
          <h2 className="mb-4 text-2xl">Línea de tiempo</h2>
          <Timeline events={history} />
        </section>
        <div className="space-y-8">
          <section>
            <h2 className="mb-4 text-2xl">Recorrido</h2>
            <MapView stops={stops} />
          </section>
          <Card as="section">
            <h2 className="mb-2 text-xl">Certificados</h2>
            <Certificates items={[...l.certificates, ...l.inheritedCertificates]} />
          </Card>
          <Card as="section">
            <h2 className="mb-2 text-xl">Quién lo tiene</h2>
            <ul className="text-sm">
              {l.balances.map((b) => (
                <li key={b.address} className="flex justify-between border-b border-line py-1 last:border-0">
                  <span>{b.name ?? short(b.address)} <span className="text-xs text-muted">{b.role}</span></span>
                  <span className="mono">{b.amount}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>

      <Card as="section">
        <h2 className="mb-2 text-xl">Transferencias</h2>
        <TransferList items={l.transfers} me={account} onDone={lot.reload} />
      </Card>

      {actions && participant && role !== "Consumer" && role !== "Auditor" && (
        <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Card>
            <h2 className="mb-3 text-xl">Registrar evidencias</h2>
            <EvidenceForm lot={l} />
          </Card>
          <Card className="space-y-6">
            <div>
              <h2 className="mb-3 text-xl">Estado del lote</h2>
              <StatusForm lot={l} />
            </div>
            {(role === "Authority" || isAdmin) && <AuthorityPanel lot={l} />}
          </Card>
        </section>
      )}
    </article>
  );
}
