"use client";
import { TraceSearch } from "@/components/TraceSearch";
import { TokenCard } from "@/components/TokenCard";
import { useLive } from "@/hooks/useLive";
import { api } from "@/lib/api";

export default function TraceIndex() {
  const lots = useLive(() => api.lots({ q: "producto" }));
  return (
    <div className="space-y-8">
      <h1 className="text-5xl">Trazar un lote</h1>
      <p className="max-w-xl text-muted">Escribe el número de la etiqueta o escanea el QR del envase. No hace falta cartera.</p>
      <TraceSearch />
      <h2 className="text-2xl">Productos en la red</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {(lots.data ?? []).map((l) => <TokenCard key={l.id} lot={l} />)}
      </div>
    </div>
  );
}
