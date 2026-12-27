"use client";
// Mapa de calles con OpenStreetMap. Se carga aparte porque Leaflet usa window.
import { CircleMarker, MapContainer, Polyline, Popup, TileLayer } from "react-leaflet";
import type { Place } from "./MapView";

export default function StreetMap({ list }: { list: Place[] }) {
  const lats = list.map((p) => p.lat);
  const lngs = list.map((p) => p.lng);
  const bounds: [[number, number], [number, number]] = [
    [Math.min(...lats) - 0.4, Math.min(...lngs) - 0.4],
    [Math.max(...lats) + 0.4, Math.max(...lngs) + 0.4],
  ];
  return (
    <MapContainer bounds={bounds} scrollWheelZoom={false} style={{ height: "100%", width: "100%", background: "var(--lila-1)" }}>
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <Polyline positions={list.map((p) => [p.lat, p.lng])} pathOptions={{ className: "street-route", weight: 6 }} />
      {list.map((p, i) => (
        <CircleMarker key={i} center={[p.lat, p.lng]} radius={9} pathOptions={{ className: "street-stop", fillOpacity: 1, weight: 4 }}>
          <Popup>
            <b>{i + 1}. {p.label}</b>
            <br />
            {p.n} evento{p.n > 1 ? "s" : ""}
          </Popup>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
