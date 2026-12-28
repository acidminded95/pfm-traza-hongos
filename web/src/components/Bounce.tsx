"use client";
// Rebote al pasar el límite del scroll con la rueda o el panel táctil: el contenido cede unos píxeles y vuelve con un muelle.
// Solo se mueve el contenido, nunca la cabecera ni el asistente, y la transformación se quita al terminar.
// En pantallas táctiles no actúa (el sistema ya tiene su propio efecto), ni con «reducir movimiento».
import { useEffect, useRef, type ReactNode } from "react";
import { clamp } from "@/lib/geometry";

const MAX = 72; // desplazamiento máximo, en px
const STIFFNESS = 210;
const DAMPING = 16; // algo menos que el amortiguamiento crítico (29): se pasa un poco y se asienta

/** ¿Hay un panel con scroll propio bajo el puntero que todavía pueda moverse en esa dirección? */
function innerScroll(target: EventTarget | null, dy: number) {
  for (let el = target as Element | null; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    if (el.scrollHeight <= el.clientHeight + 1 || !/auto|scroll/.test(getComputedStyle(el).overflowY)) continue;
    if (dy < 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1) return true;
  }
  return false;
}

export function Bounce({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let x = 0, v = 0, frame = 0, last = 0;
    let wheelAt = -1e9, wheelOver = false, y0 = window.scrollY, t0 = 0, speed = 0;

    const edge = (dy: number) => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      return dy < 0 ? window.scrollY <= 0 : window.scrollY >= max - 1;
    };
    const step = (now: number) => {
      const el = ref.current;
      if (!el) return;
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      v += (-STIFFNESS * x - DAMPING * v) * dt;
      x = clamp(x + v * dt, -MAX, MAX);
      if (Math.abs(x) < 0.3 && Math.abs(v) < 6) {
        x = v = frame = 0;
        el.style.transform = "";
        return;
      }
      el.style.transform = `translate3d(0,${x.toFixed(2)}px,0)`;
      frame = requestAnimationFrame(step);
    };
    /** Empuja el muelle; cuanto más estirado está, menos cede. */
    const push = (impulse: number) => {
      v += impulse * Math.max(0, 1 - Math.abs(x) / MAX);
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(step);
    };

    const onWheel = (e: WheelEvent) => {
      if (reduced.matches || e.defaultPrevented || e.ctrlKey || e.shiftKey || !e.deltaY) return;
      wheelOver = innerScroll(e.target, e.deltaY);
      if (wheelOver || document.body.style.overflow === "hidden") return;
      wheelAt = performance.now();
      if (!edge(e.deltaY)) return;
      const px = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY;
      push(-clamp(px, -120, 120) * 7);
    };
    // al llegar al límite con impulso, el rebote recoge la velocidad que traía
    const onScroll = () => {
      const now = performance.now(), y = window.scrollY;
      if (now > t0) speed = now - t0 < 120 ? (y - y0) / (now - t0) : 0;
      y0 = y;
      t0 = now;
      if (reduced.matches || now - wheelAt > 400 || Math.abs(speed) < 0.4 || !edge(speed)) return;
      push(-clamp(speed, -4, 4) * 150);
      speed = 0;
    };
    window.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  // overflow-clip evita que el contenido desplazado alargue la página
  return <div className="overflow-clip"><main ref={ref} className={className}>{children}</main></div>;
}
