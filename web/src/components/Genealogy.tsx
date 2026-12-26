"use client";
// Genealogía del lote: hacia arriba sus insumos (con la cantidad consumida) y hacia abajo sus productos.
import Link from "next/link";
import type { TraceNode } from "@/lib/api";

function Node({ n, dir, depth, base }: { n: TraceNode; dir: "up" | "down"; depth: number; base: string }) {
  const kids = (dir === "up" ? n.parents : n.children) ?? [];
  const alert = (n.recallSource ?? 0) > 0;
  return (
    <li className="relative pl-5">
      <span className="absolute left-0 top-3 h-px w-4 bg-line" aria-hidden="true" />
      <Link href={`${base}/${n.id}`} className={`inline-flex items-baseline gap-2 rounded-md px-2 py-1 hover:bg-raised ${depth === 0 ? "text-lg" : "text-sm"}`}>
        <span className="mono text-xs text-muted">#{n.id}</span>
        <span className={alert ? "text-danger" : ""}>{n.name}</span>
        {n.amount ? <span className="mono text-xs text-warm">{n.amount} {String(n.featuresJson?.unit ?? "")}</span> : null}
        {alert && <span className="text-xs text-danger">⚠</span>}
      </Link>
      {kids.length > 0 && (
        <ul className="ml-2 border-l border-line">
          {kids.map((k, i) => <Node key={`${k.id}-${i}`} n={k} dir={dir} depth={depth + 1} base={base} />)}
        </ul>
      )}
    </li>
  );
}

export function Genealogy({ up, down, base = "/tokens" }: { up: TraceNode; down: TraceNode; base?: string }) {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2" data-testid="genealogy">
      <div>
        <h3 className="label">De dónde viene</h3>
        {up.parents?.length ? <ul className="-ml-5">{up.parents.map((p, i) => <Node key={`${p.id}-${i}`} n={p} dir="up" depth={1} base={base} />)}</ul> : <p className="text-sm text-muted">Insumo de origen.</p>}
      </div>
      <div>
        <h3 className="label">En qué se convirtió</h3>
        {down.children?.length ? <ul className="-ml-5">{down.children.map((c, i) => <Node key={`${c.id}-${i}`} n={c} dir="down" depth={1} base={base} />)}</ul> : <p className="text-sm text-muted">Aún no se ha transformado.</p>}
      </div>
    </div>
  );
}
