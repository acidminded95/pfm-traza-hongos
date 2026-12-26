export const num = (v: number | string | bigint) => Number(v).toLocaleString("es-MX");
export const date = (ts: number) => new Date(ts * 1000).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });
export const dateTime = (ts: number) => new Date(ts * 1000).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" });
