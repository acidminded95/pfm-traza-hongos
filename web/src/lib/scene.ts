// Bosque de la portada: sierra, oyameles y encinos, y dos hilos que salen del buscador, bajan a tierra y llegan al frasco.
// Devuelve el interior de un <svg> del tamaño exacto del hueco. Paisaje de la Sierra Norte de Oaxaca, dibujado por código.
import { ART, at, encino, helecho, IC, oyamel } from "./art";
import { mycelium, rng, samplePath } from "./geometry";

export interface SceneSize { w: number; h: number; /** alto de la zona de paisaje */ land: number; /** buscador */ box: { left: number; right: number; y: number } }

const put = (k: keyof typeof ART | "caps", x: number, y: number, s: number, rot = 0) =>
  k === "caps" ? `<g transform="translate(${x - s / 2} ${y - s * 0.9}) scale(${s / 80})">${IC.caps}</g>` : at(ART[k], x, y, s / 100, rot);

export function forest({ w, h, land: sc, box }: SceneSize): string {
  const r = rng(7);
  const mid = w / 2;
  const wide = w > 900;
  const gy = h - Math.min(100, sc * 0.31);
  const by = gy + 16;
  const far = "color-mix(in srgb,var(--lila-1) 45%,var(--lila-2))";
  const close = "color-mix(in srgb,var(--lila-3) 55%,var(--lila-4))";
  const hill = (y: number, a: number, f: number, p: number, c: string) => {
    let d = `M0 ${h}`;
    for (let i = 0; i <= 30; i++) d += `L${((w * i) / 30).toFixed(1)} ${(y + Math.sin(i * f + p) * a + Math.sin(i * f * 2.3) * a * 0.3).toFixed(1)}`;
    return `<path fill="${c}" d="${d}L${w} ${h}z"/>`;
  };
  // los árboles altos quedan a los lados: el centro es del texto
  const top = (x: number, k: number, max: number) => Math.min(sc * (wide && Math.abs(x - mid) > Math.max(w * 0.37, 540) ? k : Math.min(k, 0.58)), max);
  const each = (max: number, every: number, gap: number, fn: (x: number, i: number) => string) => {
    const n = Math.min(max, Math.round(w / every));
    let s = "";
    for (let i = 0; i < n; i++) {
      const x = (w * (i + 0.12 + r() * 0.76)) / n;
      if (Math.abs(x - mid) >= gap) s += fn(x, i);
    }
    return s;
  };
  let s = hill(gy - sc * 0.34, sc * 0.07, 0.42, 1, "var(--lila-1)");
  s += each(60, 26, 0, (x) => oyamel(x, gy - sc * 0.2 + r() * 8, sc * (0.16 + r() * 0.14), r, far));
  s += hill(gy - sc * 0.17, sc * 0.03, 0.6, 2, far);
  s += each(36, 50, 70, (x) => {
    const k = top(x, 0.8, 320) * (0.55 + r() * 0.4);
    return r() < 0.68 ? oyamel(x, gy - sc * 0.05, k, r, "var(--lila-2)") : encino(x, gy - sc * 0.05, k * 0.8, r, "var(--lila-2)");
  });
  s += hill(gy - sc * 0.04, sc * 0.016, 0.9, 0, "var(--lila-2)");
  s += each(16, 105, 150, (x, i) => {
    const k = top(x, 1.25, 500) * (0.66 + r() * 0.34);
    return i % 3 ? oyamel(x, gy + 4, k, r, "var(--lila-3)", "var(--lila-2)") : encino(x, gy + 4, k * 0.85, r, "var(--lila-3)", "var(--lila-2)");
  });
  s += each(44, 38, 80, (x, i) =>
    i % 3 === 0
      ? helecho(x, gy + 8, sc * (0.15 + r() * 0.13), r, close)
      : `<path fill="none" stroke="${close}" stroke-width="3" stroke-linecap="round" d="M${x.toFixed(1)} ${gy + 8}q-4 -14 -11 -20m15 20q0 -16 3 -28m1 28q4 -12 11 -17"/>`,
  );
  s += `<path fill="var(--lila-4)" d="M0 ${gy}Q${w * 0.25} ${gy - 14} ${mid} ${gy}T${w} ${gy}V${h}H0z"/>`;

  // hilos: del buscador al frasco, por fuera del texto
  const left = wide ? box.left - Math.min(110, box.left * 0.35) : 9;
  const jar = Math.min(sc * 0.5, 150);
  const side = (x: number, m: number, d: number) => `M${x} ${box.y}Q${m} ${box.y} ${m} ${box.y + 54}V${by - 46}Q${m} ${by} ${m + 46 * d} ${by}H${mid - d * jar * 0.3}`;
  const ds = [side(box.left, left, 1), side(box.right, w - left, -1)];
  const strands = ds.map((d) => ({ ...samplePath(d), w: 8 }));
  s += mycelium(strands, [], [], (x, y) => y > by - 3 && y < h - 8 && x > 0 && x < w, 17)
    .flat()
    .map((p) => `<path class="hypha" style="--lila-4:var(--hilo);--delay:1s" stroke-width="${p.w.toFixed(1)}" d="${p.d}"/>`)
    .join("");
  s += ds
    .map((d) => `<g class="strand"><path pathLength="1" stroke="var(--hilo)" stroke-width="8" d="${d}"/><path pathLength="1" stroke="var(--luz)" stroke-width="4" d="${d}"/></g>`)
    .join("");

  const group: [keyof typeof ART, number, number][] = wide
    ? [["reishi2", 0.16, 0.62], ["shiitake2", 0.335, 0.4], ["shiitake", 0.4, 0.22], ["shiitake2", 0.66, 0.44], ["reishi2", 0.845, 0.56], ["reishi", 0.6, 0.24]]
    : [["reishi2", 0.2, 0.42], ["shiitake2", 0.77, 0.36]];
  if (wide) {
    // melena de león sobre un tronco caído
    const L = Math.min(240, w * 0.15);
    const x = w * 0.245;
    s += `<g transform="translate(${x} ${by + 3})"><rect fill="var(--laca-1)" x="${-L / 2}" y="-34" width="${L}" height="34" rx="15"/><path fill="none" stroke="var(--lila-4)" stroke-width="3" stroke-linecap="round" d="M${-L * 0.36} -24H${-L * 0.05}M${L * 0.02} -14H${L * 0.28}"/><ellipse class="c2" cx="${L / 2 - 5}" cy="-17" rx="9" ry="16"/></g>`;
    s += put("melena", w * 0.235, by - 16, Math.min(sc * 0.26, 105));
  }
  s += group.map(([k, x, z]) => put(k, w * x, by + 2, Math.min(sc * z, 250) * (wide ? 1 : 0.8))).join("");
  return s + put("caps", mid, by + 10, jar);
}
