"use client";
// Detalle de lote (README) con la trazabilidad completa del TFM 1 y las acciones del rol.
import { useParams } from "next/navigation";
import { LotView } from "@/components/LotView";

export default function TokenDetail() {
  const { id } = useParams<{ id: string }>();
  return <LotView id={id} />;
}
