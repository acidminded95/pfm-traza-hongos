// Gráfica de una serie de lecturas con la banda del rango correcto y los puntos fuera de rango. Se encoge con su contenedor.
export function Sparkline({ values, min, max, width = 220, height = 40, label }: { values: number[]; min?: number; max?: number; width?: number; height?: number; label: string }) {
  if (!values.length) return null;
  const lo = Math.min(...values, min ?? Infinity);
  const hi = Math.max(...values, max ?? -Infinity);
  const span = hi - lo || 1;
  const x = (i: number) => (i / Math.max(1, values.length - 1)) * width;
  const y = (v: number) => height - 5 - ((v - lo) / span) * (height - 10);
  const d = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  const out = values.map((v, i) => ({ v, i })).filter(({ v }) => (min !== undefined && v < min) || (max !== undefined && v > max));
  return (
    <svg viewBox={`0 0 ${width} ${height}`} style={{ width: "100%", maxWidth: width }} role="img" aria-label={label} className="block overflow-visible">
      {min !== undefined && max !== undefined && <rect x="0" width={width} y={y(max)} height={Math.max(1, y(min) - y(max))} rx="6" fill="var(--lila-3)" opacity="0.6" />}
      <path d={d} fill="none" stroke="var(--hilo)" strokeWidth="2.2" strokeLinejoin="round" />
      {out.map(({ v, i }) => <circle key={i} cx={x(i)} cy={y(v)} r="5" fill="var(--coral-luz)" stroke="var(--tarjeta)" strokeWidth="2" />)}
    </svg>
  );
}
