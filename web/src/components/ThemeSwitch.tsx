"use client";
// Tema: un icono que abre las tres opciones al pasar el cursor, al tocarlo o con el teclado. Lo elegido se recuerda. El guion de layout.tsx lo aplica antes de pintar.
import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from "react";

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

const Glyph = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" className="h-5 w-5 flex-none" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">{children}</svg>
);

export function ThemeSwitch() {
  const theme = useSyncExternalStore(subscribe, current, () => "system" as Theme);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [, label, icon] = OPTIONS.find(([id]) => id === theme)!;

  const items = () => [...(root.current?.querySelectorAll<HTMLElement>("[role=menuitemradio]") ?? [])];
  const enter = () => {
    setOpen(true);
    requestAnimationFrame(() => items().find((x) => x.ariaChecked === "true" || x.getAttribute("aria-checked") === "true")?.focus());
  };
  // cerrar al tocar fuera
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape" && open) {
      setOpen(false);
      trigger.current?.focus();
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return enter();
      const list = items();
      const at = list.indexOf(document.activeElement as HTMLElement);
      list[(at + (e.key === "ArrowDown" ? 1 : -1) + list.length) % list.length]?.focus();
    }
  };

  return (
    <div ref={root} className="relative flex-none" onKeyDown={onKey}
      onPointerEnter={(e) => { if (e.pointerType === "mouse") { clearTimeout(timer.current); setOpen(true); } }}
      onPointerLeave={(e) => { if (e.pointerType === "mouse") timer.current = setTimeout(() => setOpen(false), 180); }}
      onBlur={(e) => { if (e.relatedTarget && !root.current?.contains(e.relatedTarget)) setOpen(false); }}>
      <button ref={trigger} type="button" aria-haspopup="menu" aria-expanded={open} aria-label={`Tema: ${label.toLowerCase()}`} data-testid="theme"
        onClick={(e) => {
          if (e.detail === 0) return open ? setOpen(false) : enter(); // teclado
          setOpen((e.nativeEvent as PointerEvent).pointerType === "touch" ? !open : true);
        }}
        className="grid h-11 w-11 place-items-center rounded-full text-muted transition hover:bg-raised hover:text-ink aria-expanded:bg-raised aria-expanded:text-ink">
        <Glyph>{icon}</Glyph>
      </button>
      {open && (
        <div className="absolute right-0 top-full z-10 pt-2 max-[719px]:-right-12">
          <div role="menu" aria-label="Tema" className="w-max rounded-lg border-2 border-line bg-surface p-1.5">
            {OPTIONS.map(([id, name, art]) => (
              <button key={id} type="button" role="menuitemradio" aria-checked={theme === id} tabIndex={theme === id ? 0 : -1}
                onClick={() => { choose(id); setOpen(false); trigger.current?.focus({ preventScroll: true }); }}
                className="flex min-h-11 w-full items-center gap-3 rounded-[14px] px-3.5 text-left font-semibold hover:bg-raised aria-checked:bg-line">
                <Glyph>{art}</Glyph>{name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
