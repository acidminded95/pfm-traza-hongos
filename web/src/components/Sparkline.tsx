// Minigráfica de una serie de lecturas con la banda del rango correcto y los puntos fuera de rango.
export function Sparkline({ values, min, max, width = 220, height = 40, label }: { values: number[]; min?: number; max?: number; width?: number; height?: number; label: string }) {
  if (!values.length) return null;
  const lo = Math.min(...values, min ?? Infinity);
  const hi = Math.max(...values, max ?? -Infinity);
  const span = hi - lo || 1;
  const x = (i: number) => (i / Math.max(1, values.length - 1)) * width;
  const y = (v: number) => height - 3 - ((v - lo) / span) * (height - 6);
  const d = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  const out = values.map((v, i) => ({ v, i })).filter(({ v }) => (min !== undefined && v < min) || (max !== undefined && v > max));
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label={label} className="overflow-visible">
      {min !== undefined && max !== undefined && <rect x="0" width={width} y={y(max)} height={Math.max(1, y(min) - y(max))} fill="var(--color-accent)" opacity="0.08" />}
      <path d={d} fill="none" stroke="var(--color-accent)" strokeWidth="1.5" />
      {out.map(({ v, i }) => <circle key={i} cx={x(i)} cy={y(v)} r="3" fill="var(--color-danger)" />)}
    </svg>
  );
}
