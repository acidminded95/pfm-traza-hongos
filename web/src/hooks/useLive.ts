"use client";
// Carga datos del backend y los vuelve a pedir cuando el indexador avisa por SSE de bloques nuevos.
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";

let source: EventSource | null = null;
const listeners = new Set<() => void>();
function subscribe(fn: () => void) {
  if (typeof window === "undefined") return () => undefined;
  if (!source) {
    source = new EventSource(api.streamUrl);
    source.addEventListener("update", () => listeners.forEach((l) => l()));
  }
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useLive<T>(load: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef(load);
  useEffect(() => {
    ref.current = load;
  });
  const reload = useCallback(() => {
    ref.current().then(
      (d) => {
        setData(d);
        setError(null);
      },
      (e) => setError((e as Error).message),
    );
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(reload, deps);
  useEffect(() => {
    const off = subscribe(reload);
    return () => void off();
  }, [reload]);
  return { data, error, reload, loading: data === null && !error };
}
