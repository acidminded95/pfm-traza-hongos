"use client";
// Página pública del QR: cualquiera (sin cartera) ve la historia del lote.
import { useParams } from "next/navigation";
import { LotView } from "@/components/LotView";
import { TraceSearch } from "@/components/TraceSearch";

export default function PublicTrace() {
  const { id } = useParams<{ id: string }>();
  return (
    <div className="space-y-8">
      <TraceSearch initial={id} />
      <LotView id={id} actions={false} />
    </div>
  );
}
