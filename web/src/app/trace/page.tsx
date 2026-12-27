"use client";
import { PageHead } from "@/components/PageHead";
import { TraceSearch } from "@/components/TraceSearch";
import { TokenCard } from "@/components/TokenCard";
import { useLive } from "@/hooks/useLive";
import { api } from "@/lib/api";

export default function TraceIndex() {
  const lots = useLive(() => api.lots({ q: "producto" }));
  return (
    <div className="space-y-8">
      <PageHead title="Trazar un lote" lead="Escribe el número de la etiqueta o escanea el código del envase con tu celular. No hace falta cartera." />
      <TraceSearch />
      <h2 className="text-3xl">Productos en la red</h2>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {(lots.data ?? []).map((l) => <TokenCard key={l.id} lot={l} />)}
      </div>
    </div>
  );
}
