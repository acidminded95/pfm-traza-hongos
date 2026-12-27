"use client";
// Recorrido (TFM 1): un punto por lugar con eventos y un hilo en orden cronológico. En el centro de México se dibuja un mapa
// ilustrado; el de calles (Leaflet, solo en el navegador) está a un clic y se usa siempre si algún punto queda fuera.
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { pico, poly, sierra } from "@/lib/art";
import { date } from "@/lib/format";
import { rng, samplePath, type Pt } from "@/lib/geometry";
import { inBounds, LAND, LIM, MAP_H, MAP_W, project } from "@/lib/mexico";
import { useMedia } from "@/hooks/useMedia";

const StreetMap = dynamic(() => import("./StreetMap"), { ssr: false, loading: () => <div className="h-full animate-pulse bg-raised" /> });

export interface Stop { lat: number; lng: number; label: string; when: number }
export interface Place extends Stop { n: number }

/** Un punto por lugar, en orden de llegada. */
export function places(stops: Stop[]): Place[] {
  const map = new Map<string, Place>();
  for (const s of [...stops].sort((a, b) => a.when - b.when)) {
    const k = `${s.lat.toFixed(3)},${s.lng.toFixed(3)}`;
    const p = map.get(k);
    if (p) p.n++;
    else map.set(k, { ...s, n: 1 });
  }
  return [...map.values()];
}

const STATES: [string, number, number][] = [["PUEBLA", 447, 99], ["HIDALGO", 303, 56], ["VERACRUZ", 762, 326], ["OAXACA", 450, 604], ["GUERRERO", 312, 600], ["MORELOS", 223, 304], ["EDO. MÉX.", 92, 196], ["GOLFO DE MÉXICO", 772, 96]];
const PEAKS: [string, number, number][] = [["Cofre de Perote", 612, 140], ["La Malinche", 512, 222], ["Citlaltépetl", 543, 302], ["Sierra Norte", 778, 470]];
let relief: string | null = null;
/** El fondo no cambia: se dibuja una vez. */
function background() {
  if (relief) return relief;
  const r = rng(11);
  const p = (lng: number, lat: number) => project(lng, lat);
  relief =
    `<path class="land" d="M${poly(LAND.map(([x, y]) => p(x, y)))}z"/>` +
    sierra([[-97.12, 17.92], [-96.85, 17.62], [-96.6, 17.42], [-96.35, 17.2], [-96.05, 17.08], [-95.8, 16.98]].map(([x, y]) => p(x, y)), 36, r) +
    pico(p(-97.15, 19.49), 44, r) + pico(p(-97.27, 19.03), 30, r) + pico(p(-98.03, 19.23), 37, r) + pico(p(-98.62, 19.02), 20, r) + pico(p(-98.64, 19.18), 19, r) +
    `<path class="border" d="${LIM.map((l) => `M${poly(l.map(([x, y]) => p(x, y)))}`).join("")}"/>`;
  return relief;
}

/** Un hilo curvo entre cada parada y la siguiente, alternando el lado de la curva. */
function curves(pts: Pt[]) {
  return pts.slice(1).map((b, i) => {
    const a = pts[i];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const bend = Math.min(60, len * 0.2) * (i % 2 ? -1 : 1);
    const c: Pt = [(a[0] + b[0]) / 2 - ((b[1] - a[1]) / len) * bend, (a[1] + b[1]) / 2 + ((b[0] - a[0]) / len) * bend];
    const d = `M${a.join(" ")}Q${c.map((v) => v.toFixed(1)).join(" ")} ${b.join(" ")}`;
    return { d, pts: samplePath(d).pts };
  });
}

function Drawn({ list, picked, pick }: { list: Place[]; picked: number; pick: (i: number) => void }) {
  const phone = !useMedia("(min-width: 720px)");
  const pts = list.map((s) => project(s.lng, s.lat));
  const routes = curves(pts);
  // un rótulo se omite si un hilo o un punto le pasa por encima
  const clear = ([t, x, y]: [string, number, number]) => {
    const w = t.length * 5.8 + 14;
    const hit = ([a, b]: Pt, m: number) => a > x - w - m && a < x + w + m && b > y - 20 - m && b < y + 8 + m;
    return !routes.some((r) => r.pts.some((q) => hit(q, 4))) && !pts.some((q) => hit(q, 18));
  };
  return (
    <svg viewBox={phone ? "180 88 560 540" : `0 0 ${MAP_W} ${MAP_H}`} className="map-art art block w-full rounded-xl bg-[var(--lila-3)]" style={{ overflow: "hidden" }} role="group" aria-label="Mapa del recorrido en el centro de México">
      <g dangerouslySetInnerHTML={{ __html: background() }} />
      {STATES.filter(clear).map(([t, x, y]) => <text key={t} className="state" x={x} y={y}>{t}</text>)}
      {PEAKS.filter(clear).map(([t, x, y]) => <text key={t} className="relief" x={x} y={y}>{t}</text>)}
      {routes.map((r, i) => (
        <g key={i} className={`strand ${picked === i || picked === i + 1 ? "" : "t-off"}`} style={{ "--delay": `${i * 0.5}s` } as React.CSSProperties}>
          <path pathLength={1} className="t-body" d={r.d} strokeWidth={9} />
          <path pathLength={1} className="t-core" d={r.d} strokeWidth={4.5} />
        </g>
      ))}
      {pts.map(([x, y], i) => (
        <g key={i} className="map-stop" role="button" tabIndex={0} aria-pressed={picked === i} aria-label={list[i].label} onClick={() => pick(i)}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(i); } }}>
          <circle cx={x} cy={y} r={17} />
          <text x={x} y={y + (phone ? 10 : 7)}>{i + 1}</text>
        </g>
      ))}
    </svg>
  );
}

export function MapView({ stops }: { stops: Stop[] }) {
  const list = useMemo(() => places(stops), [stops]);
  const [picked, setPicked] = useState(0);
  const [streets, setStreets] = useState(false);
  if (!list.length) return <p className="text-muted">Sin ubicaciones registradas.</p>;
  const drawable = list.every((s) => inBounds(s.lng, s.lat));
  return (
    <div className="grid items-center gap-x-9 gap-y-5 min-[1000px]:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)]" data-testid="map">
      {drawable && !streets ? <Drawn list={list} picked={picked} pick={setPicked} /> : <div className="relative z-0 h-[26rem] overflow-hidden rounded-xl"><StreetMap list={list} /></div>}
      <div>
        <ol>
          {list.map((s, i) => {
            const [place, ...where] = s.label.split(", ");
            return (
              <li key={i}>
                <button type="button" aria-pressed={picked === i} onClick={() => setPicked(i)} className="grid w-full grid-cols-[28px_1fr] rounded-[20px] px-4 py-2.5 text-left transition hover:bg-raised aria-pressed:bg-line">
                  <span className="font-display text-lg font-bold">{i + 1}</span>
                  <span>
                    <b className="block leading-snug">{place}</b>
                    <span className="text-sm text-muted">{where.join(", ")}{where.length > 0 && ". "}{s.n === 1 ? "1 evento" : `${s.n} eventos`} desde el {date(s.when)}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        {drawable && <button type="button" className="chip mt-3" aria-pressed={streets} onClick={() => setStreets(!streets)}>Ver mapa de calles</button>}
      </div>
    </div>
  );
}
