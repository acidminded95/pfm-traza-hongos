"use client";
// Vista completa de un lote, usada por /tokens/[id] (con acciones) y por la página pública /trace/[id].
import Link from "next/link";
import type { ReactNode } from "react";
import { BATCH_STATUS, ROLE_LABEL, type Role } from "@/contracts/config";
import { useLive } from "@/hooks/useLive";
import { useWallet } from "@/hooks/useWallet";
import { api, features, meta, short, type TraceNode } from "@/lib/api";
import { Certificates } from "./Certificates";
import { Genealogy } from "./Genealogy";
import { AuthorityPanel, EvidenceForm, StatusForm } from "./LotActions";
import { QrCode } from "./QrCode";
import { Timeline } from "./Timeline";
import { TransferList } from "./TransferList";
import { Icon, lotIcon, speciesOf } from "./Art";
import { Cultivation, STAGE } from "./Cultivation";
import { MapView, type Stop } from "./MapView";
import { Thread } from "./Thread";
import { ThreadText } from "./ThreadText";
import { date, num, unitOf } from "@/lib/format";
import { Card } from "@/components/ui/card";

const LABEL: Record<string, string> = { dose: "Dosis", lot: "Lote interno", bestBefore: "Consumo preferente", strain: "Cepa", volume: "Volumen", content: "Contenido", size: "Tamaño", filter: "Filtro", humidity: "Humedad", treatment: "Tratamiento", ratio: "Proporción de secado", stage: "Etapa", coldChain: "Cadena de frío", recipe: "Receta" };

/** Busca un lote entre los antepasados de otro. */
function find(n: TraceNode | undefined, id: number): TraceNode | null {
  if (!n || n.id === id) return n ?? null;
  for (const p of n.parents ?? []) {
    const hit = find(p, id);
    if (hit) return hit;
  }
  return null;
}

const descendants = (n?: TraceNode): number => (n?.children ?? []).reduce((sum, c) => sum + 1 + descendants(c), 0);

type Block = [height: number, card: ReactNode];
/** Reparte las tarjetas en dos columnas parejas: cada una va a la más corta. No mide la página, así que nada salta al abrir un detalle. */
function balance(blocks: Block[]): [ReactNode[], ReactNode[]] {
  const columns: [ReactNode[], ReactNode[]] = [[], []];
  const height = [0, 0];
  for (const [h, card] of blocks) {
    const i = height[1] < height[0] ? 1 : 0;
    columns[i].push(card);
    height[i] += h + 24;
  }
  return columns;
}

export function LotView({ id, actions = true }: { id: string; actions?: boolean }) {
  const { account, role, isAdmin } = useWallet();
  const lot = useLive(() => api.lot(id), [id]);
  const trace = useLive(() => api.trace(id), [id]);
  if (lot.error) return <Card as="p" className="font-semibold text-danger">{lot.error === "lote no encontrado" ? `No existe el lote #${id}.` : lot.error}</Card>;
  // se espera también a la genealogía: su tamaño decide el reparto de las tarjetas
  if (!lot.data || (!trace.data && !trace.error)) return <p className="text-muted">Cargando lote #{id}…</p>;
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

  const alert = l.recallSource > 0;
  const own = l.recallSource === l.id;
  const unit = unitOf({ name: l.name, featuresJson: f });
  const icon = lotIcon({ name: l.name, featuresJson: f });
  const source = own ? null : find(trace.data?.up, l.recallSource);
  const staged = history.some((e) => e.eventType.startsWith("etapa:"));

  const origin = l.parents.length === 0;
  const certificates = [...l.certificates, ...l.inheritedCertificates];
  const canRecord = actions && participant && role !== "Consumer" && role !== "Auditor";
  const authority = role === "Authority" || isAdmin;

  const genealogy = (
    <Card as="section" key="genealogy">
      <h2 className="mb-1 text-3xl">Genealogía</h2>
      {trace.data ? <Genealogy up={trace.data.up} down={trace.data.down} base={actions ? "/tokens" : "/trace"} /> : <p className="text-muted">Cargando…</p>}
    </Card>
  );
  // Lo que cabe en media página, con su alto aproximado en px. Lo que no tiene datos no ocupa una tarjeta: se nombra al final.
  const blocks: Block[] = [];
  if (origin) blocks.push([200 + 85 * descendants(trace.data?.down), genealogy]);
  if (history.length) blocks.push([110 + 165 * history.length, (
    <Card as="section" key="timeline">
      <h2 className="mb-4 text-3xl">Línea de tiempo</h2>
      <Timeline events={history} />
    </Card>
  )]);
  if (certificates.length) blocks.push([80 + 140 * certificates.length, (
    <Card as="section" key="certificates">
      <h2 className="mb-1 text-3xl">Certificados</h2>
      <Certificates items={certificates} />
    </Card>
  )]);
  blocks.push([80 + 105 * l.balances.length, (
    <Card as="section" key="holders">
      <h2 className="mb-1">Quién lo tiene</h2>
      {l.balances.length === 0 && <p className="text-muted">Nadie: ya se consumió por completo.</p>}
      <ul className="rows">
        {l.balances.map((b, i) => (
          <li key={b.address}>
            <p className="flex justify-between gap-4">
              <span><b className="font-semibold">{b.name ?? short(b.address)}</b> {b.role && <span className="block text-sm text-muted">{ROLE_LABEL[b.role as Role] ?? b.role}</span>}</span>
              <span className="flex-none text-right font-semibold tabular-nums">{num(b.amount)} {unit}</span>
            </p>
            <Thread className="h-6" track to={Number(b.amount) / Math.max(1, l.totalSupply)} width={11} tone={alert ? "no" : "light"} flip={i % 2 === 1} />
          </li>
        ))}
      </ul>
    </Card>
  )]);
  if (l.transfers.length) blocks.push([80 + 135 * l.transfers.length, (
    <Card as="section" key="transfers">
      <h2 className="mb-1">Transferencias</h2>
      <TransferList items={l.transfers} me={account} onDone={lot.reload} />
    </Card>
  )]);
  if (canRecord) blocks.push([560, (
    <Card as="section" key="evidence">
      <h2 className="mb-3">Registrar evidencias</h2>
      <EvidenceForm lot={l} />
    </Card>
  )], [authority ? 620 : 140, (
    <Card as="section" key="status" className="space-y-6">
      <div>
        <h2 className="mb-3">Estado del lote</h2>
        <StatusForm lot={l} />
      </div>
      {authority && <AuthorityPanel lot={l} />}
    </Card>
  )]);
  const missing = [!stops.length && "ubicaciones", !history.length && "eventos", !certificates.length && "certificados", !l.transfers.length && "transferencias"].filter((x) => x !== false);

  return (
    <article className="space-y-6" data-testid="lot-view">
      <header className="grid items-start gap-x-10 gap-y-6 pb-2 md:grid-cols-[minmax(0,1fr)_auto]">
        <div className="flex flex-col gap-x-7 gap-y-4 sm:flex-row sm:items-start">
          <Icon name={icon} className="h-28 w-28 flex-none rounded-full bg-surface p-3.5 sm:h-36 sm:w-36 sm:p-4" />
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2.5"><span className="mono">Lote #{l.id}</span><span className={`pill ${alert ? "pill-no" : ""}`}>{alert ? "Bloqueado" : (BATCH_STATUS[l.status] ?? "")}</span></p>
            <h1 className="mt-1 text-[clamp(1.9rem,3.6vw,2.9rem)]"><ThreadText>{l.name}</ThreadText></h1>
            <p className="mt-2 text-lg text-muted">
              {num(l.totalSupply)} {unit}{typeof f.species === "string" && <> de <i>{f.species}</i></>}. Lo registró {l.creatorName ?? short(l.creator)} el {date(l.dateCreated)}.
            </p>
            <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2">
              {Object.entries(f).filter(([k]) => !hidden.has(k)).map(([k, v]) => (
                <div key={k}><dt className="text-sm text-muted">{LABEL[k] ?? k}</dt><dd className="font-semibold">{k === "stage" ? (STAGE[String(v)] ?? String(v)) : String(v)}</dd></div>
              ))}
            </dl>
            {actions && participant && myBalance !== "0" && !alert && role !== "Consumer" && (
              <Link href={`/tokens/${l.id}/transfer`} className="btn-primary mt-5">Transferir (saldo {num(myBalance)})</Link>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-start gap-4">
          {photo && <img src={api.fileUrl(photo)} alt={`Foto del lote ${l.id}`} className="h-40 w-52 rounded-lg object-cover" />}
          <QrCode id={l.id} />
        </div>
      </header>

      {alert && (
        <section role="alert" className="rounded-xl bg-danger-bg p-6 sm:p-8" data-testid="recall-banner">
          <h2 className="text-2xl text-danger">Alerta sanitaria</h2>
          <p className="mt-1 max-w-[62ch]">
            {own ? (
              <>Este lote está retirado: {l.recall.reason}.</>
            ) : (
              <>Heredada del <Link className="font-semibold underline" href={`${actions ? "/tokens" : "/trace"}/${l.recallSource}`}>lote #{l.recallSource}</Link>, que forma parte de su origen. No se puede transferir ni usar como insumo.</>
            )}
          </p>
          <div className="mt-6 grid max-w-3xl items-center text-center sm:grid-cols-[150px_1fr_150px]" aria-hidden="true">
            <span><Icon name={source ? lotIcon(source) : icon} className="mx-auto h-24 w-24 rounded-full border-4 border-[var(--coral-luz)] bg-surface p-3" /><b className="mt-2 block">Lote #{l.recallSource}</b></span>
            <span className="my-2 sm:hidden"><Thread className="mx-auto h-14 w-10" vertical tone="no" width={11} to={0.6} track /></span>
            <span className="-mt-8 hidden sm:block"><Thread className="h-20" tone="no" width={11} to={0.6} track /></span>
            <span><Icon name="cand" className="mx-auto h-24 w-24 rounded-full border-4 border-[var(--coral-luz)] bg-surface p-3" /><b className="mt-2 block">Envíos bloqueados</b></span>
          </div>
        </section>
      )}

      {!origin && genealogy}

      {staged && (
        <Card as="section">
          <h2 className="mb-4 text-3xl">Cultivo</h2>
          <Cultivation events={history} species={speciesOf({ name: l.name, featuresJson: f })} />
        </Card>
      )}

      {stops.length > 0 && (
        <Card as="section">
          <h2 className="mb-4 text-3xl">Recorrido</h2>
          <MapView stops={stops} />
        </Card>
      )}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        {balance(blocks).map((column, i) => <div key={i} className="min-w-0 space-y-6 empty:hidden">{column}</div>)}
      </div>

      {missing.length > 0 && (
        <p className="rounded-xl border-2 border-dashed border-line px-5 py-3.5 text-muted" data-testid="missing">
          Todavía sin {new Intl.ListFormat("es-MX", { type: "conjunction" }).format(missing).replace(" y ", " ni ")}.
        </p>
      )}
    </article>
  );
}
