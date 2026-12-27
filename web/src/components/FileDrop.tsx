"use client";
// Sube un archivo al backend y devuelve su CID (IPFS v1) y su SHA-256. En la cadena solo va el CID.
import { useState } from "react";
import { api } from "@/lib/api";

export function FileDrop({ onUploaded, accept = "image/*,application/pdf" }: { onUploaded: (f: { cid: string; sha256: string; name: string; mime: string }) => void; accept?: string }) {
  const [state, setState] = useState<{ busy?: boolean; cid?: string; error?: string; preview?: string }>({});
  const handle = async (file?: File) => {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) return setState({ error: "Máximo 8 MB." });
    setState({ busy: true });
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      let bin = "";
      for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      const r = await api.upload(file.name, file.type || "application/octet-stream", btoa(bin));
      setState({ cid: r.cid, preview: file.type.startsWith("image/") ? api.fileUrl(r.cid) : undefined });
      onUploaded({ cid: r.cid, sha256: r.sha256, name: file.name, mime: file.type });
    } catch (e) {
      setState({ error: (e as Error).message });
    }
  };
  return (
    <label className="flex cursor-pointer items-center gap-4 rounded-lg border-2 border-dashed border-muted p-4 focus-within:border-accent hover:bg-raised">
      <input type="file" accept={accept} className="sr-only" onChange={(e) => void handle(e.target.files?.[0])} />
      {state.preview && <img src={state.preview} alt="" className="h-14 w-14 rounded object-cover" />}
      <span className="text-muted">
        {state.busy ? "Subiendo…" : state.cid ? <>CID <span className="mono text-ink">{state.cid.slice(0, 16)}…</span></> : "Elige o arrastra una imagen o PDF"}
        {state.error && <span className="block text-danger">{state.error}</span>}
      </span>
    </label>
  );
}
