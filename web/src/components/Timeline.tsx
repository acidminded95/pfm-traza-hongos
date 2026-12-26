"use client";
// Línea de tiempo (TFM 1): eventos del lote con fotos, lecturas de sensores y verificación Merkle.
import Link from "next/link";
import { useState } from "react";
import { api, meta, short, type LotEvent } from "@/lib/api";
import { Sparkline } from "./Sparkline";

const STAGE: Record<string, string> = {
  inoculacion: "Inoculación",
  incubacion: "Incubación",
  fructificacion: "Fructificación",
  cosecha: "Cosecha",
  secado: "Secado",
  transporte: "Transporte en frío",
};

function title(type: string) {
  if (type.startsWith("etapa:")) return STAGE[type.slice(6)] ?? type.slice(6);
  if (type.startsWith("alerta:")) return `Alerta: ${type.slice(7)}`;
  if (type.startsWith("control:")) return `Control: ${type.slice(8).replace(/-/g, " ")}`;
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
    <div className="mt-3">
      <button className="mono text-xs text-accent" onClick={toggle} aria-expanded={open}>
        Raíz Merkle {short(root)} {open ? "▴" : "▾"}
      </button>
      {open && data && (
        <div className="mt-2 space-y-2 rounded-lg bg-raised p-3">
          {sensors.map((s) => {
            const values = data.readings.filter((r) => r.sensor === s).map((r) => r.value);
            const r = data.ranges[s];
            const sum = data.summary[s];
            return (
              <div key={s} className="flex flex-wrap items-center gap-3 text-xs">
                <span className="w-24 capitalize text-muted">{s}</span>
                <Sparkline values={values} min={r?.min} max={r?.max} label={`${s}: ${sum.min}–${sum.max} ${sum.unit}`} />
                <span className="mono">{sum.avg} {sum.unit}</span>
                {sum.fuera > 0 && <span className="text-danger">{sum.fuera} fuera de rango</span>}
              </div>
            );
          })}
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className={data.valid ? "text-ok" : "text-danger"}>{data.valid ? `✓ ${data.readings.length} lecturas coinciden con la raíz registrada en la cadena` : "✗ Las lecturas no coinciden"}</span>
            <button className="underline" onClick={check}>Probar una lectura al azar</button>
            {proof && <span className="text-muted">{proof}</span>}
          </div>
        </div>
      )}
    </div>
  );
}

export function Timeline({ events }: { events: LotEvent[] }) {
  if (!events.length) return <p className="text-sm text-muted">Sin eventos registrados todavía.</p>;
  return (
    <ol className="relative space-y-6 border-l border-line pl-6" data-testid="timeline">
      {events.map((e) => {
        const m = meta(e);
        const photos = (m.photos as string[] | undefined) ?? [];
        const alert = e.eventType.startsWith("alerta:");
        return (
          <li key={e.id} className="relative">
            <span className={`absolute -left-[31px] top-1.5 h-3 w-3 rounded-full border-2 border-bg ${alert ? "bg-danger" : "bg-accent"}`} aria-hidden="true" />
            <p className="text-xs text-muted">
              {new Date(e.timestamp * 1000).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" })} · {e.actorName ?? short(e.actor)}
            </p>
            <h4 className={`text-lg ${alert ? "text-danger" : ""}`}>{title(e.eventType)}</h4>
            <p className="text-sm text-muted">{e.location}</p>
            {e.lotName && <Link href={`/trace/${e.batchId}`} className="text-xs text-warm hover:underline">Lote #{e.batchId} · {e.lotName}</Link>}
            {typeof m.notes === "string" && m.notes && <p className="mt-1 text-sm">{m.notes}</p>}
            {photos.length > 0 && (
              <div className="mt-2 flex gap-2">
                {photos.map((cid) => (
                  <a key={cid} href={api.fileUrl(cid)} target="_blank" rel="noreferrer">
                    <img src={api.fileUrl(cid)} alt={`Evidencia de ${title(e.eventType)}`} className="h-24 w-36 rounded-md object-cover" />
                  </a>
                ))}
              </div>
            )}
            {typeof m.merkleRoot === "string" && <Readings root={m.merkleRoot} />}
            {e.txHash && <p className="mono mt-1 text-[10px] text-muted/70">tx {short(e.txHash)}</p>}
          </li>
        );
      })}
    </ol>
  );
}
