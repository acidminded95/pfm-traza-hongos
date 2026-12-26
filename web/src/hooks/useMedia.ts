"use client";
import { useCallback, useSyncExternalStore } from "react";

/** Consulta de medios reactiva. En el servidor (y donde no hay matchMedia) vale false. */
export function useMedia(query: string) {
  const subscribe = useCallback(
    (fn: () => void) => {
      const m = window.matchMedia?.(query);
      m?.addEventListener("change", fn);
      return () => m?.removeEventListener("change", fn);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => window.matchMedia?.(query).matches ?? false, () => false);
}
