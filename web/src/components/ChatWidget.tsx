"use client";
// Asistente: responde sobre la red y puede preparar transacciones. Nunca firma: cada acción
// propuesta aparece como un botón y pasa por MetaMask como cualquier otra.
import { useEffect, useRef, useState } from "react";
import { useTx, useWallet } from "@/hooks/useWallet";
import { api } from "@/lib/api";
import { web3 } from "@/lib/web3";
import { TxStatus } from "./TxStatus";
import { Button } from "@/components/ui/button";

type Action = { contract: string; method: string; args: unknown[]; summary: string };
interface Msg { role: "user" | "assistant"; content: string; actions?: Action[]; model?: string }

/** Solo estos métodos, con sus argumentos validados; cualquier otra propuesta se ignora. */
function prepare(a: Action) {
  const x = a.args.map(String);
  const int = (s?: string) => (s && /^\d+$/.test(s) ? BigInt(s) : null);
  switch (a.method) {
    case "transfer": {
      const [id, n] = [int(x[1]), int(x[2])];
      return /^0x[0-9a-fA-F]{40}$/.test(x[0] ?? "") && id && n ? { text: `transfer(${x[0]}, lote ${id}, ${n})`, send: () => web3.transfer(x[0], id, n) } : null;
    }
    case "acceptTransfer":
    case "rejectTransfer": {
      const id = int(x[0]);
      const m = a.method;
      return id ? { text: `${m}(${id})`, send: () => web3[m](id) } : null;
    }
    case "recallToken": {
      const id = int(x[0]);
      return id && x[1] ? { text: `recallToken(lote ${id}, "${x[1]}")`, send: () => web3.recallToken(id, x[1]) } : null;
    }
    case "recordEvent": {
      const id = int(x[0]);
      return id && x[1] ? { text: `recordEvent(lote ${id}, "${x[1]}", "${x[2] ?? ""}")`, send: () => web3.recordEvent(id, x[1], x[2] ?? "", x[3] ?? "{}") } : null;
    }
  }
  return null;
}

function ActionButton({ a }: { a: Action }) {
  const { account } = useWallet();
  const tx = useTx();
  const p = prepare(a);
  if (!p) return null;
  return (
    <div className="mt-2 rounded-lg border border-line p-2">
      <p className="text-xs text-muted">{a.summary}</p>
      {/* lo que se firma de verdad, no solo el resumen del modelo */}
      <p className="mono mt-1 break-all text-[11px]">{p.text}</p>
      <Button className="mt-2 text-xs" disabled={!account || tx.status === "signing" || tx.status === "mining" || tx.status === "done"} onClick={() => void tx.run(p.send)}>
        {account ? "Firmar en MetaMask" : "Conecta tu cartera"}
      </Button>
      <TxStatus tx={tx} />
    </div>
  );
}

export function ChatWidget() {
  const { account } = useWallet();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState("");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" }); // sin devolver nada: en los Chromium nuevos devuelve una promesa
  }, [msgs, busy]);

  const ask = async (q: string) => {
    if (!q.trim() || busy) return;
    const next: Msg[] = [...msgs, { role: "user", content: q.trim() }];
    setMsgs(next);
    setText("");
    setBusy(true);
    try {
      const r = await api.chat(next.map(({ role, content }) => ({ role, content })), account ?? undefined);
      setMsgs([...next, { role: "assistant", content: r.reply, actions: r.actions, model: r.model }]);
    } catch (e) {
      setMsgs([...next, { role: "assistant", content: `No he podido responder: ${(e as Error).message}` }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed bottom-4 right-4 z-[1000]">
      {open && (
        <section aria-label="Asistente" className="mb-3 flex h-[28rem] w-[min(24rem,calc(100vw-2rem))] flex-col rounded-xl border border-line bg-surface shadow-2xl" data-testid="chat">
          <h2 className="border-b border-line px-4 py-3 text-lg">Pregunta al micelio</h2>
          <div className="flex-1 space-y-3 overflow-y-auto p-4 text-sm" aria-live="polite">
            {msgs.length === 0 &&
              ["¿De dónde viene el lote 17?", "¿Hay alertas sanitarias?", "Resume la red"].map((q) => (
                <button key={q} className="block w-full rounded-lg border border-line px-3 py-2 text-left hover:border-accent" onClick={() => void ask(q)}>{q}</button>
              ))}
            {msgs.map((m, i) => (
              <div key={i} className={m.role === "user" ? "ml-8 rounded-lg bg-raised p-3" : "mr-4"}>
                <p className="whitespace-pre-wrap">{m.content}</p>
                {m.actions?.map((a, j) => <ActionButton key={j} a={a} />)}
                {m.model && <p className="mono mt-1 text-[10px] text-muted">{m.model}</p>}
              </div>
            ))}
            {busy && <p className="text-muted">Consultando la red…</p>}
            <div ref={end} />
          </div>
          <form className="flex gap-2 border-t border-line p-3" onSubmit={(e) => { e.preventDefault(); void ask(text); }}>
            <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Escribe tu pregunta" aria-label="Pregunta" />
            <Button disabled={busy || !text.trim()}>Enviar</Button>
          </form>
        </section>
      )}
      <Button className="float-right rounded-full px-5 py-3 shadow-lg" onClick={() => setOpen(!open)} aria-expanded={open} data-testid="chat-toggle">
        {open ? "Cerrar" : "Asistente"}
      </Button>
    </div>
  );
}
