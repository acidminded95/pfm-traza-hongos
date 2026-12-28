"use client";
// Cultivo: las seis etapas del enunciado con su fecha y las lecturas de sensores de la etapa elegida.
import { useEffect, useState } from "react";
import { api, meta, type LotEvent } from "@/lib/api";
import type { Especie } from "@/lib/art";
import { date } from "@/lib/format";
import { StageArt } from "./Art";
import { Sparkline } from "./Sparkline";
import { Thread } from "./Thread";

export const STAGES = [
  ["inoculacion", "Inoculación"],
  ["incubacion", "Incubación"],
  ["fructificacion", "Fructificación"],
  ["cosecha", "Cosecha"],
  ["secado", "Secado"],
  ["transporte", "Transporte en frío"],
] as const;
export const STAGE: Record<string, string> = Object.fromEntries(STAGES);
export const SENSOR: Record<string, string> = { temperatura: "Temperatura", humedad: "Humedad", co2: "CO₂", ph: "pH", luz: "Luz" };
export const unitLabel = (u: string) => (u === "C" ? "°C" : u);

function Sensors({ root }: { root: string }) {
  const [data, setData] = useState<{ root: string; r: Awaited<ReturnType<typeof api.readings>> } | null>(null);
  useEffect(() => {
    let alive = true;
    api.readings(root).then((r) => alive && setData({ root, r }), () => undefined);
    return () => {
      alive = false;
    };
  }, [root]);
  if (data?.root !== root) return <p className="text-muted">Cargando lecturas…</p>;
  const { readings, summary, ranges } = data.r;
  return (
    <ul className="grid gap-x-8 gap-y-3 lg:grid-cols-2">
      {Object.entries(summary).map(([s, v]) => {
        const range = ranges[s];
        return (
          <li key={s} className="grid items-center gap-x-5 gap-y-1 sm:grid-cols-[150px_minmax(0,1fr)]">
            <div className="leading-snug">
              <b className="block font-semibold">{SENSOR[s] ?? s}</b>
              <span className="text-sm text-muted">{v.min} a {v.max} {unitLabel(v.unit)}{range && `. Rango: ${range.min} a ${range.max}`}</span>
              {v.fuera > 0 && <span className="block text-sm font-semibold text-danger">{v.fuera} fuera de rango</span>}
            </div>
            <div className="rounded-[16px] bg-raised p-3">
              <Sparkline values={readings.filter((r) => r.sensor === s).map((r) => r.value)} min={range?.min} max={range?.max} width={620} height={110} label={`${SENSOR[s] ?? s}: de ${v.min} a ${v.max} ${unitLabel(v.unit)}`} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function Cultivation({ events, species }: { events: LotEvent[]; species: Especie | null }) {
  const by = new Map(events.filter((e) => e.eventType.startsWith("etapa:")).map((e) => [e.eventType.slice(6), e]));
  const last = STAGES.findLastIndex(([k]) => by.has(k));
  const noted = STAGES.findIndex(([k]) => k === "fructificacion" && by.has(k));
  const [picked, setPicked] = useState<number | null>(null);
  const i = picked ?? (noted >= 0 ? noted : last);
  const e = by.get(STAGES[Math.max(0, i)][0]);
  const root = e ? meta(e).merkleRoot : undefined;
  return (
    <div data-testid="cultivation">
      <div className="grid grid-cols-3 gap-y-3 md:grid-cols-6">
        {STAGES.map(([k, label], j) => (
          <button key={k} type="button" disabled={!by.has(k)} aria-pressed={i === j} onClick={() => setPicked(j)}
            className="min-w-0 rounded-[24px] pb-3 transition enabled:hover:bg-raised enabled:aria-pressed:bg-line disabled:cursor-default">
            <StageArt stage={j} species={species ?? "reishi"} className={`mx-auto mt-2 w-[min(140px,90%)] ${by.has(k) ? "" : "opacity-30"}`} />
            <Thread className="h-6" to={j <= last ? 1 : 0} track flip={j % 2 === 1} />
            <span className="block px-1 font-semibold leading-snug">{label}</span>
            <span className="block text-sm text-muted">{by.has(k) ? date(by.get(k)!.timestamp) : "Sin registro"}</span>
          </button>
        ))}
      </div>
      {typeof root === "string" && <div className="mt-6"><Sensors root={root} /></div>}
    </div>
  );
}
