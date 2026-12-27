"use client";
// Hilo de micelio entre dos cosas. Su grosor es la cantidad y su avance el estado: a medias mientras espera,
// completo y verde al aceptarse, corto y coral si se rechaza. Se adapta a cualquier ancho sin medir nada.
import { useEffect, useRef } from "react";
import { clamp, type Pt } from "@/lib/geometry";

export type Tone = "light" | "ok" | "no" | "off";
const CLASS: Record<Tone, string> = { light: "", ok: "t-ok", no: "t-no", off: "t-off" };

/** Tramo [0, t] de una curva cúbica (De Casteljau). */
function upTo(p: Pt[], t: number): Pt[] {
  const mix = (a: Pt, b: Pt): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const [a, b, c] = [mix(p[0], p[1]), mix(p[1], p[2]), mix(p[2], p[3])];
  const [d, e] = [mix(a, b), mix(b, c)];
  return [p[0], a, d, mix(d, e)];
}
const path = (p: Pt[]) => `M${p[0].join(" ")}C${p.slice(1).flat().map((v) => v.toFixed(2)).join(" ")}`;

export function Thread({ to = 1, width = 7, tone = "light", vertical = false, track = false, pulse = false, flip = false, className = "" }: {
  /** avance de 0 a 1 */ to?: number; width?: number; tone?: Tone; vertical?: boolean; /** enseña el recorrido entero en tenue */ track?: boolean; pulse?: boolean; flip?: boolean; className?: string;
}) {
  const dot = useRef<HTMLSpanElement>(null);
  const k = flip ? -32 : 32;
  const full: Pt[] = vertical ? [[50, 0], [50 + k, 35], [50 - k, 65], [50, 100]] : [[0, 50], [30, 50 + k], [70, 50 - k], [100, 50]];
  const p = clamp(to);
  const d = path(upTo(full, p));

  useEffect(() => {
    const el = dot.current;
    if (!pulse || !el?.animate || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const frames = Array.from({ length: 13 }, (_, i) => {
      const [x, y] = upTo(full, (p * i) / 12)[3];
      return { left: `${x}%`, top: `${y}%`, visibility: "visible" };
    });
    const a = el.animate(frames, { duration: 2200, iterations: Infinity, direction: "alternate", easing: "ease-in-out" });
    return () => a.cancel();
    // la curva solo depende de estos valores
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pulse, p, vertical, flip]);

  return (
    <span className={`thread ${CLASS[tone]} ${className}`} aria-hidden="true">
      {track && <svg viewBox="0 0 100 100" preserveAspectRatio="none"><path className="t-base" d={path(full)} strokeWidth={3} /></svg>}
      {p > 0.004 && (
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className={`t-grow ${vertical ? "t-grow-v" : ""}`}>
          <path className="t-body" d={d} strokeWidth={width} />
          <path className="t-core" d={d} strokeWidth={Math.max(3, width * 0.5)} />
        </svg>
      )}
      {pulse && <span ref={dot} className="t-dot" />}
    </span>
  );
}
