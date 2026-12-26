// Simulador de sensores para la demo: lecturas realistas por etapa y especie.
// Rangos orientativos de cultivo de hongos gourmet y medicinales (sustrato lignícola).
import type { Reading } from "./merkle.ts";

export type Stage = "inoculacion" | "incubacion" | "fructificacion" | "cosecha" | "secado" | "transporte";

interface Range { min: number; max: number; unit: string }

const BASE: Record<Stage, Record<string, Range>> = {
  inoculacion: { temperatura: { min: 21, max: 24, unit: "C" }, humedad: { min: 55, max: 65, unit: "%" }, ph: { min: 5.8, max: 6.4, unit: "pH" } },
  incubacion: { temperatura: { min: 22, max: 26, unit: "C" }, humedad: { min: 60, max: 70, unit: "%" }, co2: { min: 5000, max: 15000, unit: "ppm" } },
  fructificacion: { temperatura: { min: 16, max: 21, unit: "C" }, humedad: { min: 85, max: 95, unit: "%" }, co2: { min: 500, max: 1000, unit: "ppm" }, luz: { min: 200, max: 800, unit: "lux" } },
  cosecha: { temperatura: { min: 15, max: 19, unit: "C" }, humedad: { min: 85, max: 92, unit: "%" } },
  secado: { temperatura: { min: 40, max: 50, unit: "C" }, humedad: { min: 8, max: 20, unit: "%" } },
  transporte: { temperatura: { min: 2, max: 6, unit: "C" }, humedad: { min: 85, max: 95, unit: "%" } },
};

// Generador determinista (mulberry32): la misma semilla da las mismas lecturas.
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Lecturas cada `everyMin` minutos durante `hours` horas, terminando en `endTs`.
 * Con `anomaly` una lectura de humedad sale del rango (para enseñar alertas).
 */
export function simulate(batchId: number, stage: Stage, endTs: number, hours = 6, everyMin = 30, anomaly = false): Reading[] {
  const r = rng(batchId * 97 + stage.length * 13 + Math.floor(endTs / 3600));
  const out: Reading[] = [];
  const n = Math.max(1, Math.floor((hours * 60) / everyMin));
  for (let i = 0; i < n; i++) {
    const ts = endTs - (n - 1 - i) * everyMin * 60;
    for (const [sensor, g] of Object.entries(BASE[stage])) {
      const mid = (g.min + g.max) / 2;
      const amp = (g.max - g.min) / 2;
      let value = mid + amp * 0.7 * Math.sin(i / 3) + amp * 0.3 * (r() * 2 - 1);
      if (anomaly && sensor === "humedad" && i === Math.floor(n / 2)) value = g.min - (g.max - g.min) * 0.6;
      const digits = g.unit === "ppm" || g.unit === "lux" ? 0 : 1;
      out.push({ batchId, stage, sensor, value: Number(value.toFixed(digits)), unit: g.unit, timestamp: ts });
    }
  }
  return out;
}

export function ranges(stage: Stage) {
  return BASE[stage];
}

/** Resumen por sensor: mínimo, máximo, media y lecturas fuera de rango. */
export function summarize(readings: Reading[]) {
  const by: Record<string, { min: number; max: number; avg: number; n: number; unit: string; fuera: number }> = {};
  for (const x of readings) {
    const s = (by[x.sensor] ??= { min: Infinity, max: -Infinity, avg: 0, n: 0, unit: x.unit, fuera: 0 });
    s.min = Math.min(s.min, x.value);
    s.max = Math.max(s.max, x.value);
    s.avg += x.value;
    s.n++;
    const g = (BASE as Record<string, Record<string, Range>>)[x.stage]?.[x.sensor];
    if (g && (x.value < g.min || x.value > g.max)) s.fuera++;
  }
  for (const s of Object.values(by)) s.avg = Number((s.avg / s.n).toFixed(2));
  return by;
}
