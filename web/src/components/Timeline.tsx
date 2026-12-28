"use client";
// Línea de tiempo (TFM 1): eventos del lote con fotos, lecturas de sensores y verificación Merkle.
import Link from "next/link";
import { useState } from "react";
import { api, meta, short, type LotEvent } from "@/lib/api";
import { dateTime } from "@/lib/format";
import { SENSOR, STAGE, unitLabel } from "./Cultivation";
import { TxLink } from "./TxLink";
import { Sparkline } from "./Sparkline";

/** Los tipos se guardan en la cadena sin acentos; aquí se leen bien. */
const WORDS: Record<string, string> = { contaminacion: "contaminación", inspeccion: "inspección", "humedad-sustrato": "humedad del sustrato" };
const words = (s: string) => WORDS[s] ?? s.replace(/-/g, " ");

function title(type: string) {
  if (type.startsWith("etapa:")) return STAGE[type.slice(6)] ?? type.slice(6);
  if (type.startsWith("alerta:")) return `Alerta: ${words(type.slice(7))}`;
  if (type.startsWith("control:")) return `Control: ${words(type.slice(8))}`;
  return type.charAt(0).toUpperCase() + type.slice(1);
}

function Readings({ root }: { root: string }) {
  const [data, setData] = useState<Awaited<ReturnType<typeof api.readings>> | null>(null);
  const [proof, setProof] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const toggle = async () => {
    setOpen(!open);
    if (!data) setData(await api.readings(root).catch(() => null));
  };
  const check = async () => {
    const i = Math.floor(Math.random() * (data?.readings.length ?? 1));
    const p = await api.proof(root, i);
    setProof(p.verified ? `Lectura ${i} (${p.reading.sensor} ${p.reading.value} ${p.reading.unit}) verificada con ${p.proof.length} hashes.` : "La prueba no cuadra.");
  };
  const sensors = data ? Object.keys(data.summary) : [];
  return (
    <div className="mt-2">
      <button className="mono min-h-11 rounded-full bg-raised px-4 hover:bg-line" onClick={toggle} aria-expanded={open}>
        Raíz Merkle {short(root)} {open ? "▴" : "▾"}
      </button>
      {open && data && (
        <div className="mt-2 space-y-3 rounded-lg bg-raised p-4">
          {sensors.map((s) => {
            const values = data.readings.filter((r) => r.sensor === s).map((r) => r.value);
            const r = data.ranges[s];
            const sum = data.summary[s];
            return (
              <div key={s} className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[110px_minmax(0,220px)_auto] sm:items-center">
                <span className="text-muted">{SENSOR[s] ?? s}</span>
                <Sparkline values={values} min={r?.min} max={r?.max} label={`${SENSOR[s] ?? s}: de ${sum.min} a ${sum.max} ${unitLabel(sum.unit)}`} />
                <span>media {sum.avg} {unitLabel(sum.unit)}{sum.fuera > 0 && <b className="block text-danger">{sum.fuera} fuera de rango</b>}</span>
              </div>
            );
          })}
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className={`font-semibold ${data.valid ? "text-ok" : "text-danger"}`}>{data.valid ? `✓ ${data.readings.length} lecturas coinciden con la raíz registrada en la cadena` : "✗ Las lecturas no coinciden"}</span>
            <button className="chip bg-surface" onClick={check}>Probar una lectura al azar</button>
            {proof && <span className="text-muted">{proof}</span>}
          </div>
        </div>
      )}
    </div>
  );
}

export function Timeline({ events }: { events: LotEvent[] }) {
  if (!events.length) return <p className="text-muted">Sin eventos registrados todavía.</p>;
  return (
    <ol className="relative space-y-5 pl-9 before:absolute before:bottom-2 before:left-[9px] before:top-2 before:w-1.5 before:rounded-full before:bg-accent" data-testid="timeline">
      {events.map((e) => {
        const m = meta(e);
        const photos = (m.photos as string[] | undefined) ?? [];
        const alert = e.eventType.startsWith("alerta:");
        return (
          <li key={e.id} className="relative">
            <span className={`absolute -left-9 top-1 h-6 w-6 rounded-full border-4 border-accent ${alert ? "bg-[var(--coral-luz)]" : "bg-[var(--luz)]"}`} aria-hidden="true" />
            <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
            <p className="text-sm text-muted">
              {dateTime(e.timestamp)}, {e.actorName ?? short(e.actor)}
            </p>
            <h4 className={`${alert ? "text-danger" : ""}`}>{title(e.eventType)}</h4>
            <p className="text-sm text-muted">{e.location}</p>
            {e.lotName && <Link href={`/trace/${e.batchId}`} className="text-sm font-semibold underline decoration-[var(--lila-3)] underline-offset-4">Lote #{e.batchId}, {e.lotName}</Link>}
            {typeof m.notes === "string" && m.notes && <p className="mt-1">{m.notes}</p>}
            {e.txHash && <p className="text-sm text-muted">Transacción <TxLink hash={e.txHash} /></p>}
            </div>
            {photos.length > 0 && (
              <div className="flex flex-none flex-col gap-2">
                {photos.map((cid) => (
                  <a key={cid} href={api.fileUrl(cid)} target="_blank" rel="noreferrer">
                    <img src={api.fileUrl(cid)} alt={`Evidencia de ${title(e.eventType)}`} className="h-[68px] w-[102px] rounded-md object-cover sm:h-24 sm:w-36" />
                  </a>
                ))}
              </div>
            )}
            </div>
            {typeof m.merkleRoot === "string" && <Readings root={m.merkleRoot} />}
          </li>
        );
      })}
    </ol>
  );
}
