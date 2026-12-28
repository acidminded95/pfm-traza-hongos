"use client";
// Tema: un solo botón que recorre sistema, claro y oscuro. Lo elegido se recuerda. El guion de layout.tsx lo aplica antes de pintar.
import { useSyncExternalStore } from "react";

export const THEME_KEY = "micelio:theme";
const OPTIONS = [
  ["system", "Tema del sistema", <g key="s"><rect x="3" y="4" width="18" height="12" rx="3" /><path d="M8 20h8" /></g>],
  ["light", "Tema claro", <g key="l"><circle fill="currentColor" cx="12" cy="12" r="3.6" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4" /></g>],
  ["dark", "Tema oscuro", <path key="d" fill="currentColor" strokeLinejoin="round" d="M20 14.5A8.5 8.5 0 1 1 9.5 4 7 7 0 0 0 20 14.5z" />],
] as const;
type Theme = (typeof OPTIONS)[number][0];

const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};
const current = (): Theme => (document.documentElement.dataset.theme as Theme) ?? "system";

function choose(t: Theme) {
  const root = document.documentElement;
  if (t === "system") {
    delete root.dataset.theme;
    localStorage.removeItem(THEME_KEY);
  } else {
    root.dataset.theme = t;
    localStorage.setItem(THEME_KEY, t);
  }
  root.toggleAttribute("data-dark", t === "dark" || (t === "system" && matchMedia("(prefers-color-scheme: dark)").matches));
  listeners.forEach((l) => l());
}

export function ThemeSwitch() {
  const theme = useSyncExternalStore(subscribe, current, () => "system" as Theme);
  const i = OPTIONS.findIndex(([id]) => id === theme);
  const [, label, icon] = OPTIONS[i];
  const [next, nextLabel] = OPTIONS[(i + 1) % OPTIONS.length];
  const hint = `${label}. Cambiar a ${nextLabel.toLowerCase()}`;
  return (
    <button type="button" aria-label={hint} title={hint} onClick={() => choose(next)} data-testid="theme"
      className="grid h-11 w-11 flex-none place-items-center rounded-full text-muted transition hover:bg-raised hover:text-ink">
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">{icon}</svg>
    </button>
  );
}
