"use client";
// Genealogía del lote. En pantallas anchas, el producto está en el centro y cada paso anterior en un anillo más afuera,
// con hilos tan gruesos como la cantidad consumida. En el celular, o si hay demasiados lotes, es una lista.
import Link from "next/link";
import { useMemo, useState } from "react";
import type { TraceNode } from "@/lib/api";
import { layoutRings, mycelium, RINGS_H, RINGS_W, rng, threadWidth, type Rings } from "@/lib/geometry";
import { num, unitOf } from "@/lib/format";
import { useMedia } from "@/hooks/useMedia";
import { IC } from "@/lib/art";
import { Icon, lotIcon } from "./Art";
import { Thread } from "./Thread";

const recalled = (n: TraceNode) => (n.recallSource ?? 0) > 0;

function Row({ n, dir, base, first = false }: { n: TraceNode; dir: "up" | "down"; base: string; /** sin hilo encima: arriba solo hay un título */ first?: boolean }) {
  const kids = (dir === "up" ? n.parents : n.children) ?? [];
  const alert = recalled(n);
  return (
    <li>
      {!first && <div className="grid grid-cols-[52px_minmax(0,1fr)] gap-x-3">
        <Thread vertical className="mx-auto h-7 w-10" width={threadWidth(n.amount ?? 1, unitOf(n))} tone={alert ? "no" : "light"} />
      </div>}
      <Link href={`${base}/${n.id}`} className="grid grid-cols-[52px_minmax(0,1fr)] items-center gap-x-3 rounded-[26px] hover:bg-raised">
        <span className={`rounded-full border-[3px] bg-surface p-1.5 ${alert ? "border-[var(--coral-luz)]" : "border-accent"}`}><Icon name={lotIcon(n)} /></span>
        <span className="min-w-0 pr-2">
          <b className="block leading-snug">{n.name}</b>
          <span className="flex flex-wrap items-baseline gap-x-2 text-sm text-muted">
            <span className="mono">#{n.id}</span>
            {n.amount ? <span>{`${num(n.amount)} ${unitOf(n)}`}</span> : null}
            {alert && <span className="font-semibold text-danger">con alerta</span>}
          </span>
        </span>
      </Link>
      {kids.length > 0 && <ul className={kids.length > 1 ? "ml-4 sm:ml-6" : ""}>{kids.map((k, i) => <Row key={`${k.id}-${i}`} n={k} dir={dir} base={base} />)}</ul>}
    </li>
  );
}

/** Lotes que hay entre uno dado y el centro, incluidos ambos. */
function pathTo(rings: Rings, id: number, root: number) {
  const on = new Set([id, root]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const l of rings.links)
      if (on.has(l.to) && !on.has(l.from)) {
        on.add(l.from);
        grew = true;
      }
  }
  return on;
}

function disc(radius: number, seed: number) {
  const a = rng(seed)() * 6;
  const pts = Array.from({ length: 72 }, (_, i) => {
    const t = (i / 72) * Math.PI * 2;
    const q = radius + Math.sin(t * 3 + a) * 4 + Math.sin(t * 5 + a) * 3;
    return `${(450 + Math.cos(t) * q).toFixed(1)} ${(425 + Math.sin(t) * q).toFixed(1)}`;
  });
  return `M${pts.join("L")}z`;
}

function RingChart({ rings, root, base }: { rings: Rings; root: TraceNode; base: string }) {
  const [picked, setPicked] = useState(root.id);
  const hyphae = useMemo(
    () => mycelium(rings.links.map((l) => l.strand), rings.nodes.map((n) => n.box), rings.nodes.map((n) => [n.x, n.y, n.r] as [number, number, number]), (x, y) => (x - 450) ** 2 + (y - 425) ** 2 < 424 ** 2 && x > 4 && x < RINGS_W - 4 && y > 4 && y < RINGS_H - 4, 41),
    [rings],
  );
  const sel = rings.nodes.find((n) => n.id === picked) ?? rings.nodes[0];
  const on = pathTo(rings, sel.id, root.id);
  const all = sel.id === root.id;
  const depth = new Map(rings.nodes.map((n) => [n.id, n.depth]));
  const fills = ["var(--lila-3)", "var(--lila-2)", "var(--lila-1)", "var(--fondo)"].slice(-rings.discs.length);
  const f = sel.node.featuresJson ?? {};
  const uses = rings.links.filter((l) => l.to === sel.id).map((l) => l.from);
  return (
    <div className="grid items-center gap-9 min-[1100px]:grid-cols-[minmax(0,1fr)_330px]">
      <svg viewBox={`0 ${rings.view[0]} ${RINGS_W} ${rings.view[1]}`} className="block w-full overflow-visible" role="group" aria-label={`Genealogía de ${root.name ?? `lote ${root.id}`}`}>
        {rings.discs.map((r, i) => <path key={i} d={disc(r, i + 3)} fill={fills[i] ?? "var(--lila-3)"} />)}
        {hyphae.map((list, i) => {
          const l = rings.links[i];
          return (
            <g key={i} className={all || on.has(l.to) ? "lit" : ""} style={{ "--delay": `${(depth.get(l.to)! - 1) * 0.5}s` } as React.CSSProperties}>
              {list.map((h, j) => <path key={j} className="hypha" d={h.d} strokeWidth={h.w.toFixed(1)} />)}
            </g>
          );
        })}
        {rings.links.map((l) => (
          <g key={`${l.from}-${l.to}`} className={`strand ${all || (on.has(l.to) && on.has(l.from)) ? "" : "t-off"} ${recalled(rings.nodes.find((n) => n.id === l.to)!.node) ? "t-no" : ""}`} style={{ "--delay": `${(depth.get(l.to)! - 1) * 0.5}s` } as React.CSSProperties}>
            <path pathLength={1} className="t-body" d={l.d} strokeWidth={l.strand.w} />
            <path pathLength={1} className="t-core" d={l.d} strokeWidth={Math.max(3, l.strand.w * 0.5)} />
          </g>
        ))}
        {rings.nodes.map((n) => (
          <g key={n.id} role="button" tabIndex={0} aria-pressed={n.id === sel.id} aria-label={`Lote ${n.id}, ${n.node.name}`}
            className={`ring-node ${!all && on.has(n.id) ? "on-path" : ""} ${recalled(n.node) ? "recalled" : ""}`}
            onClick={() => setPicked(n.id)}
            onKeyDown={(e) => {
              if (e.key !== "Enter" && e.key !== " ") return;
              e.preventDefault();
              setPicked(n.id);
            }}>
            <title>{n.node.name}</title>
            <circle cx={n.x} cy={n.y} r={n.r} />
            <svg className="art" x={n.x - n.r * 0.72} y={n.y - n.r * 0.72} width={n.r * 1.44} height={n.r * 1.44} viewBox="0 0 80 80" dangerouslySetInnerHTML={{ __html: IC[lotIcon(n.node)] }} />
            <rect x={n.box[0]} y={n.box[1]} width={n.box[2] - n.box[0]} height={n.box[3] - n.box[1]} rx={16} />
            <text className="n" x={n.box[0] + 12} y={n.box[1] + 25}>{n.head}</text>
            {n.lines.map((s, i) => <text key={i} x={n.box[0] + 12} y={n.box[1] + 50 + i * 25}>{s}</text>)}
          </g>
        ))}
      </svg>
      <div className="rounded-xl bg-raised p-6" aria-live="polite">
        <Icon name={lotIcon(sel.node)} className="mb-3 h-24 w-24 rounded-full bg-surface p-3" />
        <p className="mono">Lote #{sel.id}</p>
        <h3 className="text-2xl">{sel.node.name}</h3>
        <dl className="mt-3 grid gap-2.5 [&_dd]:font-semibold [&_dt]:text-muted">
          <div><dt>{sel.id === root.id ? "Producidos" : "Consumidos"}</dt><dd>{sel.head.split(" · ")[1] ?? "sin cantidad"}</dd></div>
          {typeof f.species === "string" && <div><dt>Especie</dt><dd><i>{f.species}</i></dd></div>}
          {uses.length > 0 && <div><dt>Se usó en</dt><dd className="mono">{uses.map((i) => `#${i}`).join(", ")}</dd></div>}
          {recalled(sel.node) && <div><dt>Estado sanitario</dt><dd className="text-danger">Con alerta desde el lote #{sel.node.recallSource}</dd></div>}
        </dl>
        {sel.id !== root.id && <Link className="btn-ghost mt-4 bg-surface" href={`${base}/${sel.id}`}>Abrir el lote #{sel.id}</Link>}
      </div>
    </div>
  );
}

export function Genealogy({ up, down, base = "/tokens" }: { up: TraceNode; down?: TraceNode; base?: string }) {
  const wide = useMedia("(min-width: 720px)");
  const [list, setList] = useState(false);
  const rings = useMemo(() => (wide && up.parents?.length ? layoutRings(up) : null), [wide, up]);
  return (
    <div data-testid="genealogy">
      {!up.parents?.length ? (
        <p className="text-muted">Es un insumo de origen: aquí empieza el hilo.</p>
      ) : (
        <>
          {rings && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-muted">{list ? "Del lote hacia sus insumos." : "En el centro, el lote; cada anillo es un paso atrás. Un hilo más grueso significa más cantidad."}</p>
              <button type="button" className="chip" aria-pressed={list} onClick={() => setList(!list)}>Ver como lista</button>
            </div>
          )}
          {rings && !list ? <RingChart key={up.id} rings={rings} root={up} base={base} /> : <ul className="mt-4 max-w-2xl">{up.parents.map((p, i) => <Row key={`${p.id}-${i}`} n={p} dir="up" base={base} first={i === 0} />)}</ul>}
        </>
      )}
      {down && (
        <div className="mt-8 border-t-2 border-raised pt-5">
          <h3>En qué se convirtió</h3>
          {down.children?.length ? <ul className="mt-4 max-w-2xl">{down.children.map((c, i) => <Row key={`${c.id}-${i}`} n={{ ...c, amount: undefined }} dir="down" base={base} first={i === 0} />)}</ul> : <p className="text-muted">Aún no se ha transformado.</p>}
        </div>
      )}
    </div>
  );
}
