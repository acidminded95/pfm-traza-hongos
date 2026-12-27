// Geometría de los hilos: muestreo de trazos, micelio secundario y colocación de la genealogía en anillos.
// Es código puro (sin DOM) y determinista: la misma genealogía se dibuja siempre igual.
import type { TraceNode } from "./api";
import { unitOf } from "./format";

export type Pt = [number, number];
export type Rng = () => number;
/** Rectángulo [x0, y0, x1, y1]. */
export type Box = [number, number, number, number];

export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const f1 = (v: number) => v.toFixed(1);

/** Azar con semilla (mulberry32). */
export function rng(seed: number): Rng {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Puntos equidistantes de un trazo con órdenes absolutas M, L, H, V, Q y C. */
export function samplePath(d: string, n = 60): { pts: Pt[]; length: number } {
  const raw: Pt[] = [];
  let x = 0;
  let y = 0;
  for (const [, cmd, body] of d.matchAll(/([MLHVQC])([^MLHVQC]*)/g)) {
    const v = (body.match(/-?\d*\.?\d+/g) ?? []).map(Number);
    if (cmd === "H" || cmd === "V") {
      for (const k of v) raw.push(cmd === "H" ? [(x = k), y] : [x, (y = k)]);
      continue;
    }
    const step = cmd === "C" ? 6 : cmd === "Q" ? 4 : 2;
    for (let i = 0; i + step <= v.length; i += step) {
      const p = v.slice(i, i + step);
      const [ex, ey] = p.slice(-2);
      if (step === 2) raw.push([ex, ey]);
      else
        for (let k = 1; k <= 24; k++) {
          const t = k / 24;
          const u = 1 - t;
          raw.push(
            step === 4
              ? [u * u * x + 2 * u * t * p[0] + t * t * ex, u * u * y + 2 * u * t * p[1] + t * t * ey]
              : [u ** 3 * x + 3 * u * u * t * p[0] + 3 * u * t * t * p[2] + t ** 3 * ex, u ** 3 * y + 3 * u * u * t * p[1] + 3 * u * t * t * p[3] + t ** 3 * ey],
          );
        }
      x = ex;
      y = ey;
    }
  }
  const at = [0];
  for (let i = 1; i < raw.length; i++) at.push(at[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
  const length = at[at.length - 1] ?? 0;
  const pts: Pt[] = [];
  let i = 1;
  for (let k = 0; k <= n; k++) {
    const s = (length * k) / n;
    while (i < raw.length - 1 && at[i] < s) i++;
    const f = clamp((s - at[i - 1]) / (at[i] - at[i - 1] || 1));
    pts.push([raw[i - 1][0] + (raw[i][0] - raw[i - 1][0]) * f, raw[i - 1][1] + (raw[i][1] - raw[i - 1][1]) * f]);
  }
  return { pts, length };
}

export interface Strand { pts: Pt[]; length: number; w: number }
export interface Hypha { d: string; w: number }

/**
 * Micelio secundario: cada hilo ramifica según su grosor y una punta que encuentra otra hifa se funde con ella.
 * Ninguna rama entra en una etiqueta (`boxes`) ni en un nodo ([x, y, radio]).
 */
export function mycelium(strands: Strand[], boxes: Box[], nodes: [number, number, number][], inside: (x: number, y: number) => boolean, seed: number): Hypha[][] {
  const r = rng(seed);
  const CELL = 14;
  const grid = new Map<string, [number, number, string][]>();
  const cell = (x: number, y: number) => `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`;
  const add = (x: number, y: number, id: string) => {
    const k = cell(x, y);
    const list = grid.get(k);
    if (list) list.push([x, y, id]);
    else grid.set(k, [[x, y, id]]);
  };
  const near = (x: number, y: number, own: string[]) => {
    for (let i = -1; i < 2; i++)
      for (let j = -1; j < 2; j++)
        for (const p of grid.get(cell(x + i * CELL, y + j * CELL)) ?? []) if (!own.includes(p[2]) && (p[0] - x) ** 2 + (p[1] - y) ** 2 < 81) return p;
    return null;
  };
  const free = (x: number, y: number) =>
    inside(x, y) && !boxes.some((b) => x > b[0] - 12 && x < b[2] + 12 && y > b[1] - 12 && y < b[3] + 12) && !nodes.some((n) => (x - n[0]) ** 2 + (y - n[1]) ** 2 < (n[2] + 7) ** 2);

  type Tip = { s: number; x: number; y: number; a: number; len: number; gen: number; from: string };
  const out: string[][] = strands.map(() => ["", "", "", ""]);
  const queue: Tip[] = [];
  strands.forEach((s, i) => s.pts.forEach((p) => add(p[0], p[1], `T${i}`)));
  strands.forEach((s, si) => {
    const n = Math.min(40, Math.round((s.length * s.w) / 270));
    const last = s.pts.length - 2;
    for (let k = 0; k < n; k++) {
      const i = clamp(Math.round(2 + ((k + r()) * (last - 2)) / n), 0, last);
      const [x, y] = s.pts[i];
      const a = Math.atan2(s.pts[i + 1][1] - y, s.pts[i + 1][0] - x) + (k % 2 ? -1 : 1) * (0.6 + r() * 0.55);
      queue.push({ s: si, x, y, a, len: 26 + s.w * 7.5, gen: 0, from: `T${si}` });
    }
  });
  let steps = 0;
  for (let q = 0; q < queue.length && q < 1200 && steps < 9000; q++) {
    const { s, len, gen, from } = queue[q];
    let { x, y, a } = queue[q];
    if (!free(x, y)) continue;
    const me = `b${q}`;
    const bend = (r() - 0.5) * 0.12;
    const pts: Pt[] = [];
    let d = `M${f1(x)} ${f1(y)}`;
    let fork = 0;
    for (let k = 0; k < len / 6; k++, steps++) {
      a += bend + (r() - 0.5) * 0.42;
      let nx = x + Math.cos(a) * 6;
      let ny = y + Math.sin(a) * 6;
      if (!free(nx, ny)) {
        a += (r() < 0.5 ? -1 : 1) * 1.1;
        nx = x + Math.cos(a) * 6;
        ny = y + Math.sin(a) * 6;
        if (!free(nx, ny)) break;
      }
      x = nx;
      y = ny;
      d += `L${f1(x)} ${f1(y)}`;
      pts.push([x, y]);
      const hit = k > 3 ? near(x, y, [me, from]) : null;
      if (hit && free(hit[0], hit[1])) {
        d += `L${f1(hit[0])} ${f1(hit[1])}`;
        if (hit[2][0] === "b") out[s][3] += `M${f1(hit[0])} ${f1(hit[1])}v.1`;
        break;
      }
      if (gen < 2 && k > 2 && k - fork > 3 && r() < 0.2) {
        fork = k;
        queue.push({ s, x, y, a: a + (r() < 0.5 ? -1 : 1) * (0.55 + r() * 0.5), len: len * 0.6, gen: gen + 1, from: me });
      }
    }
    pts.forEach((p) => add(p[0], p[1], me));
    if (pts.length) out[s][gen] += d;
  }
  return strands.map((s, i) => [1.1 + s.w * 0.16, 1.6, 1.2, 4.5].map((w, k) => ({ d: out[i][k], w })).filter((h) => h.d));
}

/** Grosor del hilo según lo consumido, en escala logarítmica para que quepan jeringas y toneladas. */
export function threadWidth(amount: number, unit = "") {
  const grams = unit === "kg" ? amount * 1000 : unit === "g" ? amount : 0;
  return grams > 1 ? 3 + 2 * Math.log10(grams) : 3 + 2.6 * Math.log10(Math.max(1, amount));
}

// --- Genealogía en anillos ---

export const RINGS_W = 900;
export const RINGS_H = 872;
const CENTER: Pt = [450, 425];
/** Por debajo de este coste no hay ningún choque: solo cuenta el largo de los hilos. */
const CLEAN = 400;

export interface RingNode { id: number; node: TraceNode; depth: number; x: number; y: number; r: number; lines: string[]; head: string; box: Box }
export interface RingLink { from: number; to: number; d: string; strand: Strand }
export interface Rings {
  /** alto que ocupa de verdad: [y inicial, alto] */
  view: [number, number]; nodes: RingNode[]; links: RingLink[]; discs: number[] }

/** Parte un nombre en renglones cortos. */
export function wrap(name: string, max = 19, rows = 3): string[] {
  const out: string[] = [];
  for (const w of name.split(" ")) {
    const last = out[out.length - 1];
    if (last !== undefined && (last + " " + w).length <= max) out[out.length - 1] = `${last} ${w}`;
    else out.push(w);
  }
  if (out.length <= rows) return out;
  return [...out.slice(0, rows - 1), `${out[rows - 1].slice(0, max - 1)}…`];
}

const overlap = (a: Box, b: Box, m = 0) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0]) + m) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]) + m);

/** Curva en espiral entre dos posiciones polares alrededor del centro. */
function spiral([a0, r0]: Pt, [a1, r1]: Pt): Pt[] {
  let da = (a1 - a0) % (Math.PI * 2);
  if (da > Math.PI) da -= Math.PI * 2;
  if (da < -Math.PI) da += Math.PI * 2;
  const from = r0 === 0 ? a1 - 0.5 : a0;
  if (r0 === 0) da = 0.5;
  return Array.from({ length: 25 }, (_, i) => {
    const t = i / 24;
    const a = from + da * t;
    const q = r0 + (r1 - r0) * (t * t * (3 - 2 * t) * 0.5 + t * 0.5);
    return [CENTER[0] + Math.cos(a) * q, CENTER[1] + Math.sin(a) * q];
  });
}

/**
 * Coloca el producto en el centro y cada paso anterior en un anillo más afuera. Busca, con azar sembrado, ángulos y
 * lados de etiqueta en los que nada se encima: ni etiquetas entre sí, ni un hilo sobre un texto o un nodo ajeno.
 * Devuelve null si hay demasiados lotes para dibujarlos con claridad (queda la lista).
 */
export function layoutRings(root: TraceNode, max = 16): Rings | null {
  const key = JSON.stringify([max, root]);
  const known = cache.get(key);
  if (known !== undefined) return known;
  const rings = solveRings(root, max);
  cache.set(key, rings);
  return rings;
}
const cache = new Map<string, Rings | null>();

function solveRings(root: TraceNode, max: number): Rings | null {
  const depth = new Map<number, number>();
  const byId = new Map<number, TraceNode>();
  const edges = new Map<string, { from: number; to: number; amount: number }>();
  const visit = (n: TraceNode, d: number) => {
    if (!byId.has(n.id)) byId.set(n.id, n);
    depth.set(n.id, Math.max(depth.get(n.id) ?? 0, d));
    for (const p of n.parents ?? []) {
      edges.set(`${n.id}-${p.id}`, { from: n.id, to: p.id, amount: p.amount ?? 0 });
      visit(p, d + 1);
    }
  };
  visit(root, 0);
  const ids = [...byId.keys()].sort((a, b) => depth.get(a)! - depth.get(b)! || a - b);
  if (ids.length > max) return null;
  const D = Math.max(1, ...depth.values());
  const radius = (d: number) => (d === 0 ? 0 : D === 1 ? 270 : 165 + (225 * (d - 1)) / (D - 1));
  const total = (id: number) => {
    const n = byId.get(id)!;
    const unit = unitOf(n);
    // cuánto se usó, tomado del primer lote que lo consume
    const used = id === root.id ? root.totalSupply : [...edges.values()].find((e) => e.to === id)?.amount;
    return used ? `${used.toLocaleString("es-MX")} ${unit}`.trim() : "";
  };
  const base = ids.map((id) => {
    const lines = wrap((byId.get(id)!.name ?? `Lote ${id}`).replace(/ \(.*\)$/, ""));
    const head = [`#${id}`, total(id)].filter(Boolean).join(" · ");
    const w = Math.max(...lines.map((s) => s.length * 10.6), head.length * 11.2) + 24;
    return { id, depth: depth.get(id)!, r: id === root.id ? 58 : 40, lines, head, w, h: lines.length * 25 + 36 };
  });
  const links = [...edges.values()];
  const index = new Map(ids.map((id, i) => [id, i]));

  type State = { a: number[]; side: number[] };
  const place = (s: State) => {
    const nodes = base.map((b, i) => {
      const q = radius(b.depth);
      const x = CENTER[0] + Math.cos(s.a[i]) * q;
      const y = CENTER[1] + Math.sin(s.a[i]) * q;
      const g = b.r + 6;
      const at: Pt = [
        [x + g, y - b.h / 2],
        [x - b.w / 2, y + g],
        [x - g - b.w, y - b.h / 2],
        [x - b.w / 2, y - g - b.h],
      ][s.side[i]] as Pt;
      return { x, y, box: [at[0], at[1], at[0] + b.w, at[1] + b.h] as Box };
    });
    const paths = links.map((l) => {
      const [i, j] = [index.get(l.from)!, index.get(l.to)!];
      return spiral([s.a[i], radius(base[i].depth)], [s.a[j], radius(base[j].depth)]);
    });
    return { nodes, paths };
  };
  const cost = (s: State) => {
    const { nodes, paths } = place(s);
    let c = 0;
    nodes.forEach((n, i) => {
      const ri = base[i].r;
      const disc: Box = [n.x - ri, n.y - ri, n.x + ri, n.y + ri];
      for (const b of [disc, n.box]) c += (Math.max(0, 6 - b[0]) + Math.max(0, 6 - b[1]) + Math.max(0, b[2] - RINGS_W + 6) + Math.max(0, b[3] - RINGS_H + 6)) * 60;
      nodes.forEach((m, j) => {
        if (i === j) return;
        const rj = base[j].r;
        c += overlap(n.box, m.box, 10) * (i < j ? 1 : 0) + overlap(n.box, [m.x - rj, m.y - rj, m.x + rj, m.y + rj], 8);
        if (i < j) c += Math.max(0, ri + rj + 26 - Math.hypot(n.x - m.x, n.y - m.y)) * 80;
      });
      paths.forEach((p, k) => {
        const own = links[k].from === base[i].id || links[k].to === base[i].id;
        for (const [x, y] of p) {
          if (x > n.box[0] - 12 && x < n.box[2] + 12 && y > n.box[1] - 12 && y < n.box[3] + 12) c += 700;
          if (!own && Math.hypot(x - n.x, y - n.y) < ri + 16) c += 700;
        }
      });
    });
    // sin choques, se prefieren hilos cortos
    paths.forEach((p) => {
      for (let i = 1; i < p.length; i++) c += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) * 0.06;
    });
    return c;
  };

  // descenso por coordenadas: se mueve un lote cada vez a su mejor ángulo y lado, desde varios comienzos
  let best: State | null = null;
  let bestCost = Infinity;
  const TURN = Math.PI * 2;
  for (let seed = 1; seed <= 8 && bestCost > CLEAN; seed++) {
    const r = rng(seed * 97);
    const s: State = { a: base.map((b, i) => (b.depth === 0 ? 0 : b.depth * 1.7 + (i * TURN) / base.length + r() * TURN)), side: base.map((b) => (b.depth === 0 ? 1 : Math.floor(r() * 4))) };
    let c = cost(s);
    for (let sweep = 0; sweep < 5; sweep++) {
      const before = c;
      for (let i = 0; i < base.length; i++) {
        let keep = [s.a[i], s.side[i]];
        const step = TURN / 20;
        const from = s.a[i] + (r() - 0.5) * step;
        for (let k = 0; k < (i ? 20 : 1); k++)
          for (let side = 0; side < 4; side++) {
            [s.a[i], s.side[i]] = [from + k * step, side];
            const next = cost(s);
            if (next < c) [c, keep] = [next, [s.a[i], side]];
          }
        [s.a[i], s.side[i]] = keep;
      }
      if (before - c < 1) break;
    }
    if (c < bestCost) [bestCost, best] = [c, { a: [...s.a], side: [...s.side] }];
  }
  const { nodes, paths } = place(best!);
  const discs = Array.from({ length: D }, (_, d) => (d === 0 ? 100 : (radius(d) + radius(d + 1)) / 2)).reverse();
  const ys = [...nodes.flatMap((n, i) => [n.box[1], n.box[3], n.y - base[i].r, n.y + base[i].r]), ...paths.flat().map((p) => p[1]), CENTER[1] - discs[0], CENTER[1] + discs[0]];
  const top = Math.min(...ys) - 14;
  return {
    view: [top, Math.max(...ys) + 14 - top],
    nodes: base.map((b, i) => ({ id: b.id, node: byId.get(b.id)!, depth: b.depth, r: b.r, lines: b.lines, head: b.head, ...nodes[i] })),
    links: links.map((l, k) => {
      const d = `M${paths[k].map((p) => `${f1(p[0])} ${f1(p[1])}`).join("L")}`;
      return { from: l.from, to: l.to, d, strand: { ...samplePath(d), w: threadWidth(l.amount, unitOf(byId.get(l.to)!)) } };
    }),
    discs,
  };
}
