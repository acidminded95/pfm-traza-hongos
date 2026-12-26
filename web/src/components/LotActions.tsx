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
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";

const STAGES = [
  ["inoculacion", "Inoculación"],
  ["incubacion", "Incubación"],
  ["fructificacion", "Fructificación"],
  ["cosecha", "Cosecha"],
  ["secado", "Secado"],
  ["transporte", "Transporte en frío"],
] as const;

export const PLACES = [
  { place: "Granja Micelio, Cuajimoloyas, Oaxaca", lat: 17.117, lng: -96.449 },
  { place: "Laboratorio Esporas del Cofre, Perote, Veracruz", lat: 19.562, lng: -97.247 },
  { place: "Sustratos La Malinche, Huamantla, Tlaxcala", lat: 19.313, lng: -97.923 },
  { place: "Almacén Bosque Vivo, Iztapalapa, CDMX", lat: 19.374, lng: -99.09 },
  { place: "Laboratorio de Salud Pública, Puebla", lat: 19.043, lng: -98.198 },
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
        <Select value={stage} onChange={(e) => setStage(e.target.value)} aria-label="Etapa">
          {STAGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Select>
      ) : (
        <input className="input" value={type} onChange={(e) => setType(e.target.value)} aria-label="Tipo de evento" />
      )}
      <Select value={place} onChange={(e) => setPlace(Number(e.target.value))} aria-label="Lugar">
        {PLACES.map((p, i) => <option key={p.place} value={i}>{p.place}</option>)}
      </Select>
      <textarea className="input" rows={2} placeholder="Notas (humedad corregida, lote de sustrato…)" value={notes} onChange={(e) => setNotes(e.target.value)} aria-label="Notas" />
      <FileDrop onUploaded={(f) => setPhotos((x) => [...x, f.cid])} accept="image/*" />
      {photos.length > 0 && <p className="text-xs text-muted">{photos.length} foto(s) lista(s)</p>}
      {kind === "stage" && (
        <div className="rounded-lg bg-raised p-3 text-sm">
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="ghost" onClick={simulate} disabled={busy}>Leer sensores (simulados)</Button>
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
      <Button onClick={submit} disabled={tx.status === "signing" || tx.status === "mining"} data-testid="record-event">
        Registrar en la cadena
      </Button>
      <TxStatus tx={tx} />
    </div>
  );
}

export function StatusForm({ lot }: { lot: LotDetail }) {
  const tx = useTx();
  const [s, setS] = useState(lot.status);
  return (
    <div className="flex flex-wrap gap-2">
      <Select className="max-w-56" value={s} onChange={(e) => setS(Number(e.target.value))} aria-label="Estado del lote">
        {BATCH_STATUS.map((l, i) => <option key={l} value={i}>{l}</option>)}
      </Select>
      <Button variant="ghost" onClick={() => void tx.run(() => web3.updateBatchStatus(BigInt(lot.id), s))}>Cambiar estado</Button>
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
        <Button
          disabled={!type || !doc}
          onClick={async () => {
            const now = Math.floor(Date.now() / 1000);
            const chainNow = Number((await web3.read.getBlock("latest"))?.timestamp ?? now);
            await tx.run(() => web3.issueCertificate(BigInt(lot.id), type, "Laboratorio de Salud Pública", doc, BigInt(chainNow + Number(days) * 86400)));
          }}
        >
          Certificar lote
        </Button>
      </div>
      <div className="space-y-2">
        <h4 className="label">Alerta sanitaria</h4>
        {lot.recall.active ? (
          <Button variant="ghost" onClick={() => void tx.run(() => web3.liftRecall(BigInt(lot.id)))}>Levantar alerta</Button>
        ) : (
          <>
            <input className="input" placeholder="Motivo (p. ej. contaminación por Trichoderma)" value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Motivo de la alerta" />
            <Button variant="danger" disabled={!reason} onClick={() => void tx.run(() => web3.recallToken(BigInt(lot.id), reason))} data-testid="recall">
              Emitir alerta (afecta a todos sus derivados)
            </Button>
          </>
        )}
      </div>
      <TxStatus tx={tx} />
    </div>
  );
}
