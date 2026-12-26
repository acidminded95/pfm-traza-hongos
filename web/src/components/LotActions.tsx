"use client";
// Acciones sobre un lote según el rol: registrar evidencias de una etapa (TFM 1), cambiar el estado,
// y, para la autoridad sanitaria, certificar y emitir o levantar alertas.
import { useState } from "react";
import { BATCH_STATUS } from "@/contracts/config";
import { useTx } from "@/hooks/useWallet";
import { api, type LotDetail, type Summary } from "@/lib/api";
import { web3 } from "@/lib/web3";
import { FileDrop } from "./FileDrop";
import { TxStatus } from "./TxStatus";

const STAGES = [
  ["inoculacion", "Inoculación"],
  ["incubacion", "Incubación"],
  ["fructificacion", "Fructificación"],
  ["cosecha", "Cosecha"],
  ["secado", "Secado"],
  ["transporte", "Transporte en frío"],
] as const;

export const PLACES = [
  { place: "Granja Micelio, Navafría (Segovia)", lat: 40.986, lng: -3.818 },
  { place: "Laboratorio Esporas del Bierzo, Ponferrada", lat: 42.546, lng: -6.598 },
  { place: "Sustratos del Moncayo, Tarazona", lat: 41.905, lng: -1.725 },
  { place: "Almacén Bosque Vivo, Madrid", lat: 40.39, lng: -3.67 },
  { place: "Laboratorio de Salud Pública, Valladolid", lat: 41.652, lng: -4.724 },
];

export function EvidenceForm({ lot }: { lot: LotDetail }) {
  const tx = useTx();
  const [kind, setKind] = useState<"stage" | "other">("stage");
  const [stage, setStage] = useState<string>("fructificacion");
  const [type, setType] = useState("control de calidad");
  const [place, setPlace] = useState(0);
  const [notes, setNotes] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [anomaly, setAnomaly] = useState(false);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [busy, setBusy] = useState(false);

  const simulate = async () => {
    setBusy(true);
    try {
      setSummary((await api.simulate(lot.id, stage, anomaly)).summary);
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    const p = PLACES[place];
    const base = { geo: { lat: p.lat, lng: p.lng }, notes, photos };
    let metadata: Record<string, unknown> = base;
    let eventType = type;
    if (kind === "stage") {
      // sella las lecturas pendientes de la etapa: en la cadena va solo la raíz de Merkle
      const sealed = summary ? await api.seal(lot.id, stage) : null;
      metadata = { ...base, stage, ...(sealed ? { merkleRoot: sealed.root, readings: sealed.count, summary: sealed.summary } : {}) };
      eventType = `etapa:${stage}`;
    }
    if (await tx.run(() => web3.recordEvent(BigInt(lot.id), eventType, p.place, JSON.stringify(metadata)))) {
      setSummary(null);
      setPhotos([]);
      setNotes("");
    }
  };

  return (
    <div className="space-y-3" data-testid="evidence-form">
      <div className="flex gap-2 text-sm">
        {(["stage", "other"] as const).map((k) => (
          <button key={k} className={`rounded-md px-3 py-1 ${kind === k ? "bg-raised text-ink" : "text-muted"}`} onClick={() => setKind(k)}>
            {k === "stage" ? "Etapa de cultivo" : "Otro evento"}
          </button>
        ))}
      </div>
      {kind === "stage" ? (
        <select className="input" value={stage} onChange={(e) => setStage(e.target.value)} aria-label="Etapa">
          {STAGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      ) : (
        <input className="input" value={type} onChange={(e) => setType(e.target.value)} aria-label="Tipo de evento" />
      )}
      <select className="input" value={place} onChange={(e) => setPlace(Number(e.target.value))} aria-label="Lugar">
        {PLACES.map((p, i) => <option key={p.place} value={i}>{p.place}</option>)}
      </select>
      <textarea className="input" rows={2} placeholder="Notas (humedad corregida, lote de sustrato…)" value={notes} onChange={(e) => setNotes(e.target.value)} aria-label="Notas" />
      <FileDrop onUploaded={(f) => setPhotos((x) => [...x, f.cid])} accept="image/*" />
      {photos.length > 0 && <p className="text-xs text-muted">{photos.length} foto(s) lista(s)</p>}
      {kind === "stage" && (
        <div className="rounded-lg bg-raised p-3 text-sm">
          <div className="flex flex-wrap items-center gap-3">
            <button className="btn-ghost" onClick={simulate} disabled={busy}>Leer sensores (simulados)</button>
            <label className="flex items-center gap-2 text-xs text-muted">
              <input type="checkbox" checked={anomaly} onChange={(e) => setAnomaly(e.target.checked)} /> con una anomalía
            </label>
          </div>
          {summary && (
            <ul className="mt-2 grid grid-cols-2 gap-1 text-xs">
              {Object.entries(summary).map(([s, v]) => (
                <li key={s} className={v.fuera ? "text-danger" : ""}>
                  <span className="capitalize">{s}</span>: {v.min}–{v.max} {v.unit} ({v.n}){v.fuera ? ` · ${v.fuera} fuera` : ""}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <button className="btn-primary" onClick={submit} disabled={tx.status === "signing" || tx.status === "mining"} data-testid="record-event">
        Registrar en la cadena
      </button>
      <TxStatus tx={tx} />
    </div>
  );
}

export function StatusForm({ lot }: { lot: LotDetail }) {
  const tx = useTx();
  const [s, setS] = useState(lot.status);
  return (
    <div className="flex flex-wrap gap-2">
      <select className="input max-w-56" value={s} onChange={(e) => setS(Number(e.target.value))} aria-label="Estado del lote">
        {BATCH_STATUS.map((l, i) => <option key={l} value={i}>{l}</option>)}
      </select>
      <button className="btn-ghost" onClick={() => void tx.run(() => web3.updateBatchStatus(BigInt(lot.id), s))}>Cambiar estado</button>
      <TxStatus tx={tx} />
    </div>
  );
}

export function AuthorityPanel({ lot }: { lot: LotDetail }) {
  const tx = useTx();
  const [type, setType] = useState("Análisis microbiológico");
  const [days, setDays] = useState("365");
  const [doc, setDoc] = useState<string>("");
  const [reason, setReason] = useState("");
  return (
    <div className="space-y-5" data-testid="authority-panel">
      <div className="space-y-2">
        <h4 className="label">Emitir certificado</h4>
        <input className="input" value={type} onChange={(e) => setType(e.target.value)} aria-label="Tipo de certificado" />
        <div className="flex gap-2">
          <input className="input mono w-28" value={days} onChange={(e) => setDays(e.target.value.replace(/\D/g, ""))} aria-label="Días de validez" />
          <span className="self-center text-sm text-muted">días de validez</span>
        </div>
        <FileDrop onUploaded={(f) => setDoc(f.sha256)} accept="application/pdf,image/*" />
        <button
          className="btn-primary"
          disabled={!type || !doc}
          onClick={async () => {
            const now = Math.floor(Date.now() / 1000);
            const chainNow = Number((await web3.read.getBlock("latest"))?.timestamp ?? now);
            await tx.run(() => web3.issueCertificate(BigInt(lot.id), type, "Laboratorio de Salud Pública", doc, BigInt(chainNow + Number(days) * 86400)));
          }}
        >
          Certificar lote
        </button>
      </div>
      <div className="space-y-2">
        <h4 className="label">Alerta sanitaria</h4>
        {lot.recall.active ? (
          <button className="btn-ghost" onClick={() => void tx.run(() => web3.liftRecall(BigInt(lot.id)))}>Levantar alerta</button>
        ) : (
          <>
            <input className="input" placeholder="Motivo (p. ej. contaminación por Trichoderma)" value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Motivo de la alerta" />
            <button className="btn-danger" disabled={!reason} onClick={() => void tx.run(() => web3.recallToken(BigInt(lot.id), reason))} data-testid="recall">
              Emitir alerta (afecta a todos sus derivados)
            </button>
          </>
        )}
      </div>
      <TxStatus tx={tx} />
    </div>
  );
}
