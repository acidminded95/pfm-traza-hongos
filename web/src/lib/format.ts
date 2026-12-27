/** Unidad de un lote: la de sus características o la que lleve al final del nombre, como «Sustrato (kg)». */
export const unitOf = (l: { name?: string; featuresJson?: Record<string, unknown> | string }) =>
  String((typeof l.featuresJson === "object" && l.featuresJson.unit) || l.name?.match(/\((kg|g|l|ml|pza)\)$/)?.[1] || "pza");
export const num = (v: number | string | bigint) => Number(v).toLocaleString("es-MX");
export const date = (ts: number) => new Date(ts * 1000).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });
export const dateTime = (ts: number) => new Date(ts * 1000).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" });
