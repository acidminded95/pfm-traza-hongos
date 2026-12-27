// Ilustraciones: envuelven en un <svg> los dibujos de lib/art.ts, que son constantes nuestras (nunca texto del usuario).
import { esporada, estIl, etapa, IC, type Especie } from "@/lib/art";

export function Art({ html, box, className = "" }: { html: string; box: string; className?: string }) {
  return <svg className={`art ${className}`} viewBox={box} aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />;
}

export type IconName = keyof typeof IC;
export const Icon = ({ name, className }: { name: IconName; className?: string }) => <Art html={IC[name]} box="0 0 80 80" className={className} />;
export const StageArt = ({ stage, species, className }: { stage: number; species: Especie; className?: string }) => <Art html={etapa(stage, species)} box="0 0 150 158" className={className} />;
/** Esporada: la huella de laminillas de un certificado; si está revocado, se borra por un lado. */
export const SporePrint = ({ seed, ok, className }: { seed: number; ok: boolean; className?: string }) => <Art html={esporada(seed, ok)} box="0 0 100 100" className={className} />;
export const StateArt = ({ name, className = "mx-auto w-[min(300px,100%)]" }: { name: Parameters<typeof estIl>[0]; className?: string }) => <Art html={estIl(name)} box="0 0 280 114" className={className} />;

type LotLike = { name?: string; featuresJson?: Record<string, unknown> | string };
const feature = (l: LotLike, k: string) => (typeof l.featuresJson === "object" ? String(l.featuresJson?.[k] ?? "") : "").toLowerCase();

export function speciesOf(l: LotLike): Especie | null {
  const s = `${feature(l, "species")} ${l.name ?? ""}`.toLowerCase();
  if (/ganoderma|reishi/.test(s)) return "reishi";
  if (/lentinula|shiitake/.test(s)) return "shiitake";
  if (/hericium|melena/.test(s)) return "melena";
  return null;
}

/** Icono de un lote según su nombre, tipo y especie. */
export function lotIcon(l: LotLike): IconName {
  const name = (l.name ?? "").toLowerCase();
  const kind = feature(l, "kind");
  if (/c[áa]psula/.test(name)) return speciesOf(l) === "melena" ? "capsMelena" : "caps";
  if (/sazonador|polvo/.test(name)) return "umami";
  if (/jeringa|espora/.test(name)) return "jeringa";
  if (kind === "cultivo" || /inoculad/.test(name)) return "inoc";
  if (kind === "procesado" || /deshidratad|\bsec[oa]s?\b/.test(name)) return speciesOf(l) === "melena" ? "secoMelena" : "seco";
  if (/paja/.test(name)) return "paja";
  if (/sustrato/.test(name)) return "sustrato";
  if (/kit|petri|bistur/.test(name)) return "kit";
  if (/bolsa/.test(name)) return "bolsa";
  return speciesOf(l) ?? "bolsa";
}
