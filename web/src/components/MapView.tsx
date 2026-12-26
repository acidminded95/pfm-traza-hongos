"use client";
// Mapa del recorrido (TFM 1): un punto por lugar con eventos y una línea en orden cronológico.
// Se carga solo en el navegador (Leaflet usa window), con next/dynamic desde LotView.
import { CircleMarker, MapContainer, Polyline, Popup, TileLayer } from "react-leaflet";

export interface Stop { lat: number; lng: number; label: string; when: number }

export default function MapView({ stops }: { stops: Stop[] }) {
  if (!stops.length) return <p className="text-sm text-muted">Sin ubicaciones registradas.</p>;
  // un punto por lugar (se agrupan los eventos del mismo sitio)
  const places = new Map<string, Stop & { n: number }>();
  for (const s of [...stops].sort((a, b) => a.when - b.when)) {
    const k = `${s.lat.toFixed(3)},${s.lng.toFixed(3)}`;
    const p = places.get(k);
    if (p) p.n++;
    else places.set(k, { ...s, n: 1 });
  }
  const list = [...places.values()];
  const lats = list.map((p) => p.lat);
  const lngs = list.map((p) => p.lng);
  const bounds: [[number, number], [number, number]] = [
    [Math.min(...lats) - 0.4, Math.min(...lngs) - 0.4],
    [Math.max(...lats) + 0.4, Math.max(...lngs) + 0.4],
  ];
  return (
    <div className="h-80 overflow-hidden rounded-xl border border-line" data-testid="map">
      <MapContainer bounds={bounds} scrollWheelZoom={false} style={{ height: "100%", width: "100%", background: "var(--color-raised)" }}>
        <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <Polyline positions={list.map((p) => [p.lat, p.lng])} pathOptions={{ color: "#c8e39a", weight: 2, dashArray: "4 6" }} />
        {list.map((p) => (
          <CircleMarker key={p.label} center={[p.lat, p.lng]} radius={7} pathOptions={{ color: "#101a0c", fillColor: "#d9a35c", fillOpacity: 1, weight: 2 }}>
            <Popup>
              <b>{p.label}</b>
              <br />
              {p.n} evento{p.n > 1 ? "s" : ""}
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  );
}
