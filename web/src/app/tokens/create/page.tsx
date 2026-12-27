"use client";
// Crear lote (README). Proveedor: insumo de origen (parentId 0). Granja y distribuidor: lote derivado,
// ya sea a la manera del README (un padre, sin consumir) o con balance de masas (varios padres, consume).
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Guard } from "@/components/Guard";
import { PageHead } from "@/components/PageHead";
import { FileDrop } from "@/components/FileDrop";
import { TxStatus } from "@/components/TxStatus";
import { useLive } from "@/hooks/useLive";
import { useTx, useWallet } from "@/hooks/useWallet";
import { api } from "@/lib/api";
import { web3 } from "@/lib/web3";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

export default function CreateToken() {
  return (
    <Guard>
      <CreateInner />
    </Guard>
  );
}

const UNITS = ["pza", "kg", "g", "jeringas", "bolsas", "kits", "frascos", "charolas"];

function CreateInner() {
  const { account, role } = useWallet();
  const router = useRouter();
  const tx = useTx();
  const isProducer = role === "Producer";
  const [name, setName] = useState("");
  const [supply, setSupply] = useState("");
  const [unit, setUnit] = useState("pza");
  const [species, setSpecies] = useState("");
  const [extra, setExtra] = useState<{ k: string; v: string }[]>([{ k: "", v: "" }]);
  const [photo, setPhoto] = useState<string | null>(null);
  const [mode, setMode] = useState<"derived" | "simple">("derived");
  const [picked, setPicked] = useState<Record<number, string>>({});
  const mine = useLive(() => api.lots({ holder: account! }), [account]);
  const balances = useLive(async () => {
    const lots = await api.lots({ holder: account! });
    const out: Record<number, bigint> = {};
    await Promise.all(lots.map(async (l) => (out[l.id] = await web3.getTokenBalance(BigInt(l.id), account!))));
    return out;
  }, [account]);

  const featuresJson = useMemo(() => {
    const f: Record<string, unknown> = { unit, kind: isProducer ? "insumo" : "derivado" };
    if (species) f.species = species;
    if (photo) f.photo = photo;
    for (const { k, v } of extra) if (k.trim()) f[k.trim()] = v;
    return JSON.stringify(f);
  }, [unit, species, photo, extra, isProducer]);

  const parents = Object.entries(picked).filter(([, v]) => Number(v) > 0).map(([id, v]) => [BigInt(id), BigInt(v)] as const);
  const valid = name.trim() && Number(supply) > 0 && (isProducer || parents.length > 0);

  if (role !== "Producer" && role !== "Factory" && role !== "Retailer") return <Card as="p" className="text-muted">Tu rol no crea lotes.</Card>;

  const submit = async () => {
    const ok = await tx.run(() =>
      isProducer
        ? web3.createToken(name, BigInt(supply), featuresJson, 0n)
        : mode === "simple"
          ? web3.createToken(name, BigInt(supply), featuresJson, parents[0][0])
          : web3.createDerivedToken(name, BigInt(supply), featuresJson, parents.map((p) => p[0]), parents.map((p) => p[1])),
    );
    if (ok) router.push("/tokens");
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHead title={isProducer ? "Nuevo insumo" : "Nuevo lote derivado"} />
      <Card className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="md:col-span-2">
          <Label htmlFor="name">Nombre</Label>
          <input id="name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={isProducer ? "Jeringas de esporas de Reishi" : "Cápsulas de Melena de león 500 mg"} />
        </div>
        <div>
          <Label htmlFor="supply">Cantidad</Label>
          <input id="supply" className="input mono" inputMode="numeric" value={supply} onChange={(e) => setSupply(e.target.value.replace(/\D/g, ""))} />
        </div>
        <div>
          <Label htmlFor="unit">Unidad</Label>
          <Select id="unit" value={unit} onChange={(e) => setUnit(e.target.value)}>
            {UNITS.map((u) => <option key={u}>{u}</option>)}
          </Select>
        </div>
        <div className="md:col-span-2">
          <Label htmlFor="species">Especie (opcional)</Label>
          <input id="species" className="input italic" value={species} onChange={(e) => setSpecies(e.target.value)} placeholder="Ganoderma lucidum" />
        </div>
        <div className="md:col-span-2">
          <span className="label">Características (se guardan como JSON)</span>
          {extra.map((row, i) => (
            <div key={i} className="mb-2 flex gap-2">
              <input className="input" placeholder="clave" value={row.k} onChange={(e) => setExtra(extra.map((r, j) => (j === i ? { ...r, k: e.target.value } : r)))} aria-label={`Clave ${i + 1}`} />
              <input className="input" placeholder="valor" value={row.v} onChange={(e) => setExtra(extra.map((r, j) => (j === i ? { ...r, v: e.target.value } : r)))} aria-label={`Valor ${i + 1}`} />
            </div>
          ))}
          <button type="button" className="min-h-11 font-semibold text-accent underline underline-offset-4" onClick={() => setExtra([...extra, { k: "", v: "" }])}>+ Añadir característica</button>
        </div>
        <div className="md:col-span-2">
          <span className="label">Foto del lote</span>
          <FileDrop onUploaded={(f) => setPhoto(f.cid)} accept="image/*" />
        </div>
      </Card>

      {!isProducer && (
        <Card className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="flex-1">Lotes de origen</h2>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={mode === "derived"} onChange={(e) => setMode(e.target.checked ? "derived" : "simple")} />
              Consumir cantidades (balance de masas)
            </label>
          </div>
          <p className="text-muted">
            {mode === "derived" ? "Indica cuánto de cada lote se usa: se descuenta de tu saldo y queda enlazado en la genealogía." : "Modo del README: un solo lote padre, sin descontar saldo."}
          </p>
          <ul className="rows">
            {(mine.data ?? []).map((l) => {
              const bal = balances.data?.[l.id];
              const blocked = l.recallSource > 0;
              return (
                <li key={l.id} className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <span className="mono w-10 text-muted">#{l.id}</span>
                  <span className="min-w-[10rem] flex-1 font-semibold">{l.name} {blocked && <span className="text-danger">(con alerta)</span>}</span>
                  <span className="text-muted">saldo {bal?.toString() ?? "…"}</span>
                  {mode === "derived" ? (
                    <input className="input mono w-28" inputMode="numeric" disabled={blocked} placeholder="0" value={picked[l.id] ?? ""} onChange={(e) => setPicked({ ...picked, [l.id]: e.target.value.replace(/\D/g, "") })} aria-label={`Cantidad del lote ${l.id}`} />
                  ) : (
                    <input type="radio" name="parent" disabled={blocked} checked={Boolean(picked[l.id])} onChange={() => setPicked({ [l.id]: "1" })} aria-label={`Usar lote ${l.id}`} />
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <details className="text-muted">
        <summary>JSON de características</summary>
        <pre className="mono mt-2 overflow-auto rounded-lg bg-raised p-4">{featuresJson}</pre>
      </details>
      <Button disabled={!valid || tx.status === "signing" || tx.status === "mining"} onClick={submit} data-testid="create-submit">
        Crear lote
      </Button>
      <TxStatus tx={tx} />
    </div>
  );
}
