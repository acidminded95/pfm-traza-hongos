"use client";
// QR de la página pública del lote, para la etiqueta del producto.
// Los colores son fijos en ambos temas: la cámara necesita módulos oscuros sobre fondo claro.
import { useEffect, useState } from "react";
import QRCode from "qrcode";

export function QrCode({ id }: { id: number }) {
  const [src, setSrc] = useState<string | null>(null);
  const [url, setUrl] = useState("");
  useEffect(() => {
    const u = `${window.location.origin}/trace/${id}`;
    QRCode.toDataURL(u, { margin: 1, width: 240, color: { dark: "#2d1238", light: "#fff1d6" } }).then((s) => {
      setUrl(u);
      setSrc(s);
    });
  }, [id]);
  if (!src) return null;
  return (
    <figure className="flex flex-col items-center gap-2">
      <img src={src} alt={`Código QR que abre ${url}`} className="h-40 w-40 rounded-lg" data-testid="qr" />
      <figcaption className="text-sm text-muted">{url.replace(/^https?:\/\//, "")}</figcaption>
    </figure>
  );
}
