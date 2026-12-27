// Ilustraciones de Micelio en SVG, generadas por código: hongos, iconos de lote, etapas, certificados y paisaje.
// Vienen del diseño «Pulso de luz». Todas devuelven el interior de un <svg>; los colores son variables del tema
// (clases de `.art` en globals.css). Ninguna función recibe texto del usuario.
import { clamp, rng, type Pt, type Rng } from "./geometry";

export type Especie = "reishi" | "shiitake" | "melena";
export const f1 = (v: number) => v.toFixed(1),
  poly = (a: Pt[]) => a.map((p) => f1(p[0]) + " " + f1(p[1])).join("L");
export const smooth = (a: Pt[]) => {
  const m = (p: Pt, q: Pt) => f1((p[0] + q[0]) / 2) + " " + f1((p[1] + q[1]) / 2),
    n = a.length;
  let d = "M" + m(a[n - 1], a[0]);
  for (let i = 0; i < n; i++) d += `Q${f1(a[i][0])} ${f1(a[i][1])} ${m(a[i], a[(i + 1) % n])}`;
  return d + "z";
};
// reishi: el sombrero crece en bandas desde la muesca donde lo toma el pie; la laca va del vino al borde crema
export function reishi({ cap = 1, h = 1, seed = 1 }: { cap?: number; h?: number; seed?: number } = {}) {
  const X = 7 * h,
    Y = -60 * h,
    rx = 52 * cap,
    ry = 29 * cap,
    cy = Y - ry * 0.42,
    ax = X,
    ay = cy + ry * 0.5;
  const pt = (t: number, k: number, dy = 0): Pt => {
    const R = 1 - 0.5 * Math.exp(-(((t - Math.PI / 2) / 0.34) ** 2)) + 0.035 * Math.sin(t * 3 + seed) + 0.02 * Math.sin(t * 7 + seed * 2);
    return [ax + Math.cos(t) * rx * R * k, ay + (cy + Math.sin(t) * ry * R - ay) * k + dy];
  };
  const ring = (k: number, dy = 0) => {
      const a: Pt[] = [];
      for (let i = 0; i < 36; i++) a.push(pt((i / 36) * Math.PI * 2, k, dy));
      return smooth(a);
    },
    arc = (k: number, a: number, b: number) => {
      const p: Pt[] = [];
      for (let i = 0; i <= 8; i++) p.push(pt(a + ((b - a) * i) / 8, k));
      return "M" + poly(p);
    };
  let s = `<path class="l1" d="M-7 1C-10 ${f1(Y * 0.3)} -15 ${f1(Y * 0.5)} -7 ${f1(Y * 0.7)}C-3 ${f1(Y * 0.85)} ${f1(X - 6)} ${f1(Y * 0.9)} ${f1(X - 5)} ${f1(Y)}H${f1(X + 5)}C${f1(X + 6)} ${f1(Y * 0.85)} 6 ${f1(Y * 0.7)} 1 ${f1(Y * 0.55)}C-4 ${f1(Y * 0.35)} 6 ${f1(Y * 0.2)} 9 1z"/><path fill="none" stroke="var(--laca-3)" stroke-width="2.200" stroke-linecap="round" d="M-3 ${f1(Y * 0.18)}C-5 ${f1(Y * 0.36)} -9 ${f1(Y * 0.5)} -3 ${f1(Y * 0.68)}"/>`;
  if (cap < 0.12)
    return (
      s +
      `<path fill="none" stroke="var(--laca-4)" stroke-width="10" stroke-linecap="round" d="M${X} ${f1(Y)}l1 -5"/><path class="sc" stroke-width="9" d="M${X + 1} ${f1(Y - 7)}v-1"/>`
    );
  s += `<path class="c2" d="${ring(1, 5 * cap)}"/><path class="c" d="${ring(1)}"/><path class="l4" d="${ring(0.955)}"/><path class="l3" d="${ring(0.86)}"/><path class="l2" d="${ring(0.72)}"/><path class="l1" d="${ring(0.42)}"/>`;
  s += `<g fill="none" stroke-linecap="round"><path stroke="var(--laca-2)" stroke-width="${f1(1.6 * cap)}" opacity=".7" d="${ring(0.915)}"/><path stroke="var(--laca-1)" stroke-width="${f1(1.7 * cap)}" opacity=".55" d="${ring(0.79)}${ring(0.6)}"/>`;
  let w = "";
  for (let i = 0; i < 13; i++) {
    const t = Math.PI * (1.03 + (i * 0.94) / 12);
    w += "M" + poly([pt(t, 0.5 + 0.1 * (i % 2)), pt(t + 0.02, 0.83)]);
  }
  return (
    s +
    `<path stroke="var(--laca-1)" stroke-width="${f1(1.1 * cap)}" opacity=".4" d="${w}"/><path stroke="var(--carne)" stroke-width="${f1(3.6 * cap)}" opacity=".85" d="${arc(0.79, Math.PI * 1.16, Math.PI * 1.42)}"/><path stroke="var(--carne)" stroke-width="${f1(2.2 * cap)}" opacity=".6" d="${arc(0.55, Math.PI * 1.2, Math.PI * 1.4)}M${pt(
      Math.PI * 1.5,
      0.79,
    )
      .map(f1)
      .join(" ")}v.1"/></g>`
  );
}
// shiitake: sombrero café ancho y agrietado, borde enrollado, laminillas y pie claro
export function shiitake(seed = 3) {
  const r = rng(seed),
    dome = (u: number, h: number): Pt => [u * 51 * Math.sqrt(1 - h * h * 0.9), -41 - h * 42 + Math.abs(u) * 5 * (1 - h)];
  let s = `<path class="c2" d="M-10 -40C-8 -24 -13 -12 -11 0Q0 6 12 0C14 -14 8 -24 11 -40z"/><path class="c" d="M-10 -40C-8 -24 -13 -12 -11 0Q-4 4 3 2C3 -14 1 -24 3 -40z"/><path class="s2" stroke-width="1.500" d="M-6 -8l-3 -3M-4 -16l-4 -3M5 -10l4 -3M4 -20l4 -2"/>`;
  s += `<path class="c" d="M-47 -36Q0 -52 47 -36Q28 -22 0 -22Q-28 -22 -47 -36z"/><path class="s2" stroke-width="1.300" d="${[-36, -28, -20, -13, -6, 6, 13, 20, 28, 36].map((x) => `M${x} ${f1(-36 + Math.abs(x) * 0.02)}L${f1(x * 0.55)} -24`).join("")}"/>`;
  s +=
    '<path class="k1" d="M-53 -40C-55 -74 -28 -88 1 -88C30 -88 55 -72 53 -40C52 -31 44 -31 38 -33Q0 -44 -38 -33C-45 -31 -52 -32 -53 -40z"/><path class="k2" d="M-49 -44C-49 -72 -24 -85 1 -85C27 -85 50 -70 49 -44Q0 -60 -49 -44z"/>';
  let a = "",
    b = "";
  for (let i = 0; i < 9; i++) {
    let u = (i - 4) * 0.21 + (r() - 0.5) * 0.08,
      h = 0.86 - r() * 0.12;
    const p: Pt[] = [dome(u * 0.7, h)];
    for (let j = 0; j < 5; j++) {
      h -= 0.11 + r() * 0.05;
      u += (r() - 0.5) * 0.1 + u * 0.05;
      if (h < 0.1) break;
      p.push(dome(clamp(u, -0.9, 0.9), h));
      if (j % 2 && i < 8) b += "M" + poly([p.at(-1)!, dome(clamp(u + 0.09, -0.9, 0.9), h + 0.07), dome(clamp(u + 0.17, -0.9, 0.9), h - 0.03)]);
    }
    a += "M" + poly(p);
  }
  return s + `<path class="sk" stroke-width="2.400" d="${a}"/><path class="sk" stroke-width="1.500" d="${b}"/>`;
}
// melena de león: hileras de espinas que cuelgan; las de abajo son las más largas
export function melena(seed = 5) {
  const r = rng(seed),
    b: Pt[] = [];
  for (let i = 0; i < 22; i++) {
    const t = (i / 22) * Math.PI * 2;
    b.push([Math.cos(t) * (43 + r() * 5), -58 + Math.sin(t) * (36 + r() * 3)]);
  }
  let s = `<path class="c2" d="${smooth(b)}"/>`;
  for (let j = 8; j >= 0; j--) {
    const y = -90 + j * 8.2,
      half = 45 * Math.sqrt(clamp(1 - ((y + 58) / 40) ** 2, 0.08)),
      n = Math.max(4, Math.round(half / 3.1));
    let p = "",
      q = "";
    for (let i = 0; i < n; i++) {
      const x = -half + (2 * half * (i + 0.5)) / n + (r() - 0.5) * 2,
        L = 11 + j * 3 + r() * 7,
        w = 2.5 + r() * 0.9,
        yy = y + Math.abs(x) * 0.12,
        d = x * 0.03 + (r() - 0.5) * 2;
      const e = `M${f1(x - w)} ${f1(yy)}Q${f1(x - w * 0.8 + d * 0.4)} ${f1(yy + L * 0.7)} ${f1(x + d)} ${f1(yy + L)}Q${f1(x + w * 0.9 + d * 0.4)} ${f1(yy + L * 0.6)} ${f1(x + w)} ${f1(yy)}z`;
      if ((i + j) % 3) p += e;
      else q += e;
    }
    s += `<path class="c2" d="${q}"/><path class="c" d="${p}"/>`;
  }
  return s;
}
export const at = (s: string, x: number, y: number, k: number, rot = 0) => `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${rot}) scale(${k.toFixed(3)})">${s}</g>`;
const reb = (x: number, y: number, rot: number, k = 1) =>
  at(
    '<path class="c" d="M-24 6C-27 -18 27 -18 24 6Q0 14 -24 6z"/><path class="l4" d="M-22 5C-24 -15 24 -15 22 5Q0 12 -22 5z"/><path class="l2" d="M-18 3C-19 -10 19 -10 18 3Q0 8 -18 3z"/><path class="sc" stroke-width="1.800" opacity=".7" d="M-12 1Q0 -8 12 1M-7 3Q0 -2 7 3"/>',
    x,
    y,
    k,
    rot,
  );
export const ART = {
  reishi: reishi(),
  reishi2: at(reishi({ cap: 0.72, h: 0.7, seed: 4 }), -30, 0, 0.8, -8) + reishi({ seed: 2 }),
  shiitake: shiitake(),
  shiitake2: at(shiitake(9), 44, 0, 0.62, 8) + shiitake(3),
  melena: melena(),
};
const bolsa = '<path class="b" d="M22 18H58L62 66Q40 74 18 66z"/><rect class="a" x="20" y="10" width="40" height="10" rx="4"/>';
const frasco = (d: string) =>
  `<rect class="a" x="22" y="8" width="36" height="13" rx="5"/><path class="sa" stroke="var(--lila-3)" style="stroke:var(--lila-3)" stroke-width="1.600" d="M28 11v7M34 11v7M40 11v7M46 11v7M52 11v7"/><path class="e" d="M24 20H56Q64 24 64 34V64Q64 72 56 72H24Q16 72 16 64V34Q16 24 24 20z"/><rect class="c" x="16" y="33" width="48" height="29"/>${d}`;
export const IC = {
  caps: frasco(at(ART.reishi, 40, 60, 0.25)),
  capsMelena: frasco(at(ART.melena, 40, 60, 0.25)),
  secoMelena: at(ART.melena, 25, 40, 0.4, -14) + at(ART.melena, 56, 44, 0.36, 12) + at(ART.melena, 38, 74, 0.42, 4),
  umami: frasco(at(ART.melena, 40, 60, 0.25)),
  reishi: at(ART.reishi, 38, 74, 0.68),
  shiitake: at(ART.shiitake, 40, 72, 0.7),
  melena: at(ART.melena, 40, 72, 0.72),
  seco: reb(27, 24, -14, 0.72) + reb(55, 34, 12, 0.72) + reb(28, 48, 8, 0.72) + reb(54, 60, -10, 0.72),
  bolsa: bolsa + '<rect class="c" x="31" y="28" width="18" height="18" rx="5"/><path class="s2" stroke-width="1.500" d="M34 32h12M34 37h12M34 42h12"/>',
  inoc:
    bolsa +
    '<g class="c"><circle cx="33" cy="54" r="11"/><circle cx="48" cy="56" r="9"/><circle cx="44" cy="42" r="8"/><circle cx="31" cy="37" r="5"/></g><path class="sc" stroke-width="2.500" d="M31 37L44 42L50 30M33 54L44 42M48 56L55 40"/>',
  jeringa:
    '<g transform="rotate(45 40 40)"><path class="sa" stroke-width="3" d="M40 60V78"/><rect class="a" x="37" y="2" width="6" height="20"/><rect class="a" x="29" y="-1" width="22" height="6" rx="3"/><rect class="b" x="31" y="16" width="18" height="44" rx="5"/><rect class="e" x="34" y="32" width="12" height="25" rx="3"/><path class="sc" stroke-width="1.600" d="M44 22h4M44 28h4M44 36h4M44 43h4M44 50h4"/></g>',
  sustrato:
    '<path class="b" d="M4 64C12 40 26 20 41 20C56 20 68 42 76 64Q40 72 4 64z"/>' +
    [
      [24, 52, 20],
      [40, 34, -30],
      [52, 50, 60],
      [36, 56, -10],
      [62, 58, 15],
      [45, 44, 80],
      [30, 42, 50],
      [52, 38, -15],
    ]
      .map(([x, y, r], i) => `<rect class="${i % 2 ? "c" : "k2"}" x="${x - 7}" y="${y - 3}" width="14" height="6" rx="2" transform="rotate(${r} ${x} ${y})"/>`)
      .join(""),
  camion: '<path class="a" d="M4 24H46V56H4z"/><path class="b" d="M49 32H62L75 45V56H49z"/><path class="c" d="M54 37H60L67 45H54z"/><g class="e"><circle cx="20" cy="58" r="8"/><circle cx="61" cy="58" r="8"/></g><g class="c"><circle cx="20" cy="58" r="3"/><circle cx="61" cy="58" r="3"/></g>',
  kit: '<path class="sa" stroke-width="6" d="M30 26V18H50V26"/><rect class="a" x="10" y="25" width="60" height="42" rx="11"/><path class="sc" stroke-width="8" d="M40 36V56M30 46H50"/>',
  paja: '<path class="sd" stroke-width="5" d="M22 68L32 16M32 69L38 14M42 69L43 14M52 68L50 14M60 66L56 20"/><path class="sd" stroke-width="3" d="M32 16l-6 -4M32 22l-6 -4M38 14l-4 -6M43 14l3 -7M50 14l5 -5M50 20l6 -4M56 20l6 -4"/><path class="se" stroke-width="7" d="M26 44H58"/>',
  cand: '<path fill="none" stroke="var(--coral-luz)" stroke-width="9" stroke-linecap="round" d="M26 40V28a14 14 0 0 1 28 0V40"/><rect x="16" y="38" width="48" height="34" rx="11" fill="var(--coral-luz)"/>',
  lupa: '<circle class="c" cx="34" cy="34" r="20"/><circle class="sa" stroke-width="7" cx="34" cy="34" r="20"/><path class="sa" stroke-width="10" d="M50 50L68 68"/>',
  escudo: '<path class="a" d="M40 6L70 18C70 46 60 64 40 74C20 64 10 46 10 18z"/><path class="sc" stroke-width="8" d="M26 40L36 50L55 29"/>',
  abre: '<path fill="none" stroke="var(--musgo-luz)" stroke-width="9" stroke-linecap="round" d="M26 40V26a14 14 0 0 1 27 -5"/><rect x="16" y="38" width="48" height="34" rx="11" fill="var(--musgo-luz)"/>',
};
export function etapa(i: number, sp: Especie = "reishi") {
  const P = '<path class="b" d="M42 66H108L114 146Q75 158 36 146z"/><path class="m" d="M48 72H60L56 142L44 140z"/>',
    tapa = '<rect class="a" x="39" y="56" width="72" height="13" rx="5"/>',
    r = rng(77);
  const cos = (n: number) => {
    let s = "",
      l = "";
    for (let k = 0; k < n; k++) {
      const x = 52 + r() * 46,
        y = 88 + r() * 50,
        q = 6 + r() * (n > 8 ? 11 : 4);
      s += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(q)}"/>`;
      l += `M${f1(x)} ${f1(y)}l${f1((75 - x) * 0.7)} ${f1((112 - y) * 0.7)}`;
    }
    return `<g class="c">${s}</g><path class="sc" stroke-width="2.600" d="${l}"/>`;
  };
  const viruta = '<path class="sk" stroke-width="3.500" d="M52 100l9 3M70 92l8 -4M88 104l9 2M60 124l9 -4M82 130l9 3M94 120l6 -5"/>';
  const S = [
    () =>
      P +
      viruta +
      cos(3) +
      tapa +
      '<g transform="translate(75 66) scale(.95)"><path class="sa" stroke-width="3" d="M0 -22V14"/><rect class="b" x="-9" y="-58" width="18" height="38" rx="4"/><rect class="e" x="-6" y="-46" width="12" height="23" rx="3"/><rect class="a" x="-3" y="-66" width="6" height="20"/><rect class="a" x="-12" y="-69" width="24" height="6" rx="3"/></g>',
    () => P + cos(17) + tapa,
    () =>
      sp !== "reishi"
        ? at(ART[sp], 58, 76, 0.3, -6) + at(ART[sp], 92, 78, 0.42, 6) + P + cos(17)
        : at(reishi({ cap: 0, h: 0.62, seed: 5 }), 50, 76, 1, -14) +
          at(reishi({ cap: 0, h: 0.5, seed: 5 }), 101, 76, 1, 12) +
          at(reishi({ cap: 0.45, h: 0.72, seed: 2 }), 75, 78, 1) +
          P +
          cos(17),
    () =>
      sp !== "reishi"
        ? at(ART[sp], 75, 78, 0.78) + P + cos(17) + '<path class="sd" stroke-width="4" stroke-dasharray="1 9" d="M34 76H118"/>'
        : at(reishi({ cap: 1, h: 0.98, seed: 2 }), 73, 72, 1, -5) +
          '<path class="l1" d="M63 82Q75 72 88 82z"/><path class="l4" d="M65 80Q75 74 86 80z"/>' +
          P +
          cos(17) +
          '<path class="sd" stroke-width="4" stroke-dasharray="1 9" d="M34 76H118"/>',
    () =>
      [52, 92, 132]
        .map(
          (y, k) =>
            `<path class="sa" stroke-width="4" d="M14 ${y + 12}H136"/>` +
            (sp === "reishi" ? reb(42, y, k % 2 ? 6 : -5) + reb(104, y, k % 2 ? -7 : 5) : at(ART[sp], 44, y + 11, 0.3) + at(ART[sp], 104, y + 11, 0.3)),
        )
        .join("") + '<path class="sa" stroke-width="5" d="M14 40V152M136 40V152"/>',
    () =>
      `<g transform="translate(20 42) scale(1.4)">${frasco(at(ART[sp], 40, 60, 0.25))}</g><g transform="translate(118 146) rotate(-24)"><rect class="c" x="-15" y="-6" width="30" height="12" rx="6"/><path class="l2" d="M0 -6H9a6 6 0 0 1 0 12H0z"/></g>`,
  ];
  return S[i]();
}
export function esporada(seed: number, ok: boolean) {
  const r = rng(seed),
    c = ok ? "var(--musgo-luz)" : "var(--coral-luz)";
  let d = "",
    e = "";
  const n = 54 + ((r() * 14) | 0),
    h = r() * 6;
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2,
      a = 9 + (i % 3) * 5 + r() * 3,
      b = 40 + Math.sin(t * 3 + h) * 2.5 + r() * 3;
    const del = !ok && Math.cos(t - 0.5) > 0.1;
    const q = (k: number) => f1(50 + Math.cos(t) * k) + " " + f1(50 + Math.sin(t) * k);
    if (!del) d += `M${q(a)}L${q(b)}`;
    else if (i % 2) e += `M${q(a + r() * 12)}L${q(a + 10 + r() * 10)}`;
  }
  return `<circle cx="50" cy="50" r="49" fill="var(--${ok ? "musgo" : "coral"}-f)"/><path fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" d="${d}"/><path fill="none" stroke="${c}" stroke-width="1.200" opacity=".6" stroke-linecap="round" d="${e || "M50 50"}"/>${ok ? '<circle cx="50" cy="50" r="25" fill="var(--musgo-f)"/><path fill="none" stroke="var(--musgo)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" d="M36 51L46 61L65 40"/>' : '<circle cx="50" cy="50" r="25" fill="var(--coral-f)"/><path fill="none" stroke="var(--coral)" stroke-width="7" stroke-linecap="round" d="M39 39L61 61M61 39L39 61"/>'}`;
}
export function oyamel(x: number, y: number, h: number, r: Rng, c: string, c2?: string) {
  const n = Math.max(6, Math.min(13, Math.round(h / 20)));
  let s = "",
    l = "";
  const lean = (r() - 0.5) * h * 0.03;
  for (let i = 0; i < n; i++) {
    const u = i / n,
      t = y - h * 0.13 - h * 0.84 * u,
      w = h * 0.19 * (1 - u) ** 0.85 + h * 0.012,
      X = x + lean * u,
      k = h * 0.13,
      j = () => 0.85 + r() * 0.3;
    s += `M${f1(X)} ${f1(t - k)}Q${f1(X - w * 0.4)} ${f1(t - k * 0.15)} ${f1(X - w * j())} ${f1(t + k * 0.3)}L${f1(X - w * 0.55)} ${f1(t + k * 0.1)}L${f1(X - w * 0.35)} ${f1(t + k * 0.42)}L${f1(X)} ${f1(t + k * 0.16)}L${f1(X + w * 0.38)} ${f1(t + k * 0.42)}L${f1(X + w * 0.58)} ${f1(t + k * 0.1)}L${f1(X + w * j())} ${f1(t + k * 0.3)}Q${f1(X + w * 0.4)} ${f1(t - k * 0.15)} ${f1(X)} ${f1(t - k)}z`;
    if (c2) l += `M${f1(X + w * 0.08)} ${f1(t - k * 0.5)}Q${f1(X + w * 0.35)} ${f1(t)} ${f1(X + w * 0.75)} ${f1(t + k * 0.16)}`;
  }
  return `<path fill="${c}" d="M${f1(x - h * 0.02)} ${y + 3}L${f1(x + lean - 1)} ${f1(y - h)}H${f1(x + lean + 1)}L${f1(x + h * 0.02)} ${y + 3}z${s}"/>${c2 ? `<path fill="none" stroke="${c2}" stroke-width="${f1(Math.max(1.2, h * 0.01))}" stroke-linecap="round" d="${l}"/>` : ""}`;
}
export function encino(x: number, y: number, h: number, r: Rng, c: string, c2?: string) {
  let s = `<path fill="none" stroke="${c}" stroke-linecap="round" stroke-width="${f1(h * 0.055)}" d="M${x} ${y}C${f1(x - h * 0.03)} ${f1(y - h * 0.2)} ${f1(x + h * 0.03)} ${f1(y - h * 0.3)} ${x} ${f1(y - h * 0.5)}M${x} ${f1(y - h * 0.32)}Q${f1(x - h * 0.12)} ${f1(y - h * 0.42)} ${f1(x - h * 0.2)} ${f1(y - h * 0.55)}M${x} ${f1(y - h * 0.36)}Q${f1(x + h * 0.12)} ${f1(y - h * 0.44)} ${f1(x + h * 0.21)} ${f1(y - h * 0.58)}"/>`,
    l = "";
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2,
      R = h * (0.13 + r() * 0.035),
      X = x + Math.cos(a) * h * 0.2,
      Y = y - h * 0.7 + Math.sin(a) * h * 0.14,
      b: Pt[] = [];
    for (let j = 0; j < 14; j++) {
      const q = (j / 14) * Math.PI * 2,
        k = R * (j % 2 ? 0.86 : 1.1);
      b.push([X + Math.cos(q) * k, Y + Math.sin(q) * k]);
    }
    s += `<path fill="${c}" d="${smooth(b)}"/>`;
    if (c2) l += `M${f1(X - R * 0.5)} ${f1(Y - R * 0.2)}Q${f1(X)} ${f1(Y - R * 0.8)} ${f1(X + R * 0.5)} ${f1(Y - R * 0.2)}`;
  }
  return (
    s +
    `<circle fill="${c}" cx="${x}" cy="${f1(y - h * 0.7)}" r="${f1(h * 0.2)}"/>` +
    (c2 ? `<path fill="none" stroke="${c2}" stroke-width="${f1(h * 0.014)}" stroke-linecap="round" d="${l}"/>` : "")
  );
}
export function helecho(x: number, y: number, h: number, r: Rng, c: string) {
  let d = "",
    e = "";
  const n = 5;
  for (let k = 0; k < n; k++) {
    const a = -Math.PI / 2 + (k - (n - 1) / 2) * 0.48 + (r() - 0.5) * 0.2,
      L = h * (0.75 + r() * 0.35);
    let px = x,
      py = y,
      q = a;
    const m = 12;
    e += `M${f1(x)} ${f1(y)}`;
    for (let i = 1; i <= m; i++) {
      q += (a + Math.PI / 2) * 0.085 + (k == 2 ? 0.03 : 0);
      px += (Math.cos(q) * L) / m;
      py += (Math.sin(q) * L) / m;
      e += `L${f1(px)} ${f1(py)}`;
      const w = L * 0.2 * (1 - i / m) + 1.5;
      if (i > 2)
        for (const s of [-1, 1]) {
          const b = q + s * 1.05;
          d += `M${f1(px)} ${f1(py)}Q${f1(px + Math.cos(b - 0.5 * s) * w * 0.6)} ${f1(py + Math.sin(b - 0.5 * s) * w * 0.6)} ${f1(px + Math.cos(b) * w)} ${f1(py + Math.sin(b) * w)}`;
        }
    }
  }
  return `<path fill="none" stroke="${c}" stroke-width="${f1(h * 0.032)}" stroke-linecap="round" stroke-linejoin="round" d="${e}"/><path fill="none" stroke="${c}" stroke-width="${f1(h * 0.048)}" stroke-linecap="round" d="${d}"/>`;
}
export function pico([x, y]: Pt, R: number, r: Rng) {
  let a = "",
    b = "";
  for (let k = 0; k < 3; k++) {
    const n = 9 + k * 7;
    for (let i = 0; i < n; i++) {
      const t = ((i + r() * 0.5 + k * 0.3) / n) * Math.PI * 2,
        r0 = R * (0.2 + k * 0.27),
        r1 = r0 + R * (0.2 + r() * 0.07),
        q = (v: number) => f1(x + Math.cos(t) * v) + " " + f1(y + Math.sin(t) * v * 0.88),
        m = `M${q(r0)}L${q(r1)}`;
      if (Math.cos(t - 0.75) > 0.1) a += m;
      else b += m;
    }
  }
  return `<ellipse class="som" cx="${f1(x)}" cy="${f1(y)}" rx="${R * 1.06}" ry="${R * 0.94}"/><path class="hach" stroke-width="3.200" d="${a}"/><path class="hach" stroke-width="1.700" d="${b}"/>`;
}
export function sierra(P: Pt[], R: number, r: Rng) {
  let a = "",
    b = "";
  const up: Pt[] = [],
    dn: Pt[] = [];
  for (let i = 0; i < P.length - 1; i++) {
    const [x, y] = P[i],
      [X, Y] = P[i + 1],
      L = Math.hypot(X - x, Y - y),
      nx = -(Y - y) / L,
      ny = (X - x) / L,
      n = Math.min(40, Math.round(L / 6));
    for (let j = 0; j < n; j++) {
      const f = j / n,
        k = 0.75 + 0.25 * Math.sin((i + f) * 4) + r() * 0.12,
        cx = x + (X - x) * f,
        cy = y + (Y - y) * f;
      for (const s of [1, -1])
        for (const [g0, g1] of [
          [0.14, 0.5],
          [0.58, 0.94],
        ]) {
          if (g0 > 0.5 && j % 2) continue;
          const m = `M${f1(cx + nx * s * R * g0 * k)} ${f1(cy + ny * s * R * g0 * k)}L${f1(cx + nx * s * R * g1 * k + 2)} ${f1(cy + ny * s * R * g1 * k)}`;
          if (s < 0) a += m;
          else b += m;
        }
      if (j % 3 == 0) {
        up.push([cx + nx * R * k, cy + ny * R * k]);
        dn.unshift([cx - nx * R * k, cy - ny * R * k]);
      }
    }
  }
  return `<path class="som" d="${smooth(up.concat(dn))}"/><path class="hach" stroke-width="3" d="${a}"/><path class="hach" stroke-width="1.600" d="${b}"/>`;
}
export function estIl(k: keyof typeof ESTADOS) {
  return ESTADOS[k]();
}
const d = "M34 74C90 24 160 100 246 52",
  n = (x: number, y: number, c = "var(--hilo)") => `<circle cx="${x}" cy="${y}" r="15" fill="var(--lila-1)" stroke="${c}" stroke-width="5"/>`,
  h = (q: string, c: string, w = 8, x = "") => `<path d="${q}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" ${x}/>`,
  L = "var(--luz)",
  H = "var(--hilo)",
  C = "var(--coral-luz)",
  M = "var(--musgo-luz)";
const ESTADOS = {
  sin: () =>
    h("M34 74C60 50 84 52 104 60", H) +
    h("M104 60l12 -8M104 60l13 3M104 60l6 13", H, 3) +
    h("M176 72C200 74 224 66 246 52", "var(--lila-3)", 8) +
    n(34, 74) +
    n(246, 52, "var(--lila-3)"),
  rol: () =>
    [18, 44, 70, 96]
      .map(
        (y, i) =>
          h(`M34 57C100 57 110 ${y + 4} 238 ${y + 4}`, H, 6) +
          (i == 1 ? h(`M34 57C100 57 110 ${y + 4} 238 ${y + 4}`, L, 3) : "") +
          n(238, y + 4).replace('r="15"', 'r="10"'),
      )
      .join("") + n(34, 57),
  pend: () =>
    h("M34 74C70 42 100 50 132 61", H) +
    h("M34 74C70 42 100 50 132 61", L, 4) +
    h("M146 66C180 78 212 72 246 52", "var(--lila-4)", 7, 'stroke-dasharray="1 15"') +
    n(34, 74) +
    n(246, 52, "var(--lila-4)"),
  vacia: () =>
    `<ellipse cx="140" cy="92" rx="104" ry="14" fill="var(--lila-2)"/>` +
    [
      [92, 66],
      [120, 44],
      [150, 58],
      [178, 36],
      [196, 68],
      [134, 76],
      [108, 24],
    ]
      .map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${4 + (i % 3) * 2}" fill="var(--lila-4)"/>`)
      .join(""),
  firma: () =>
    h(d, "var(--lila-3)") +
    h("M34 74C78 35 128 73 180 72", H) +
    h("M34 74C78 35 128 73 180 72", L, 4) +
    `<circle class="hp" cx="180" cy="72" r="9"/>` +
    n(34, 74) +
    n(246, 52, "var(--lila-3)"),
  ok: () => h(d, H) + h(d, M, 5) + n(34, 74, M) + at(ART.reishi, 246, 60, 0.58) + at(ART.shiitake, 136, 66, 0.32),
  err: () =>
    h("M34 74C70 42 96 50 122 60", H) +
    h("M34 74C70 42 96 50 122 60", C, 4) +
    h("M122 60l10 -9M122 60l13 3M122 60l6 12", C, 3) +
    h("M176 74C200 74 224 66 246 52", "var(--lila-3)") +
    n(34, 74, C) +
    n(246, 52, "var(--lila-3)"),
};
