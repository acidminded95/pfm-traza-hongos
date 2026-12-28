"use client";
// Rebote al pasar el límite del scroll con la rueda o el panel táctil: el contenido cede y se queda así mientras se siga
// empujando; al parar, vuelve con un muelle. Solo se mueve el contenido, nunca la cabecera ni el asistente, y la
// transformación se quita al terminar. En pantallas táctiles no actúa (el sistema ya tiene su propio efecto), ni con
// «reducir movimiento».
import { useEffect, useRef, type ReactNode } from "react";

const MAX = 90; // px: lo más que llega a ceder
const FOLLOW = 16; // rapidez con que el contenido alcanza a la mano
const STIFFNESS = 170; // muelle de vuelta, con un poco menos que el amortiguamiento crítico (26)
const DAMPING = 21;
// La rueda no avisa cuándo termina: se da por parada tras este silencio. Entre dos muescas de un ratón pasa más tiempo.
const QUIET_WHEEL = 450;
const QUIET_PAD = 200;

/** Cuanto más se empuja, menos cede, sin pasar nunca de MAX. */
export const rubber = (pull: number) => MAX * (1 - 1 / ((pull * 0.4) / MAX + 1));

/** Distingue la inercia del panel táctil (los dedos ya no están): los pasos bajan sin parar hasta una fracción del mayor. */
export function inertia() {
  let peak = 0, last = 0, falls = 0;
  return (d: number) => {
    if (d > last) falls = 0;
    else if (d < last) falls++;
    peak = Math.max(peak, d);
    last = d;
    return falls >= 6 && d < peak * 0.25;
  };
}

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
    let pull = 0, side = 0, quiet: ReturnType<typeof setTimeout> | undefined; // side: 1 arriba, -1 abajo, 0 suelto
    let coasting = inertia(), wheelAt = 0;

    const edge = (dy: number) => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      return dy < 0 ? window.scrollY <= 0 : window.scrollY >= max - 1;
    };
    const step = (now: number) => {
      const el = ref.current;
      if (!el) return;
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      if (side) {
        x += (side * rubber(pull) - x) * (1 - Math.exp(-FOLLOW * dt));
      } else {
        v += (-STIFFNESS * x - DAMPING * v) * dt;
        x += v * dt;
        if (Math.abs(x) < 0.2 && Math.abs(v) < 4) {
          x = v = frame = 0;
          el.style.transform = "";
          return;
        }
      }
      el.style.transform = `translate3d(0,${x.toFixed(2)}px,0)`;
      frame = requestAnimationFrame(step);
    };
    const release = () => {
      clearTimeout(quiet);
      side = pull = v = 0;
    };

    const onWheel = (e: WheelEvent) => {
      if (reduced.matches || e.defaultPrevented || e.ctrlKey || e.shiftKey || !e.deltaY) return;
      const px = Math.abs(e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY);
      const now = performance.now();
      const notch = e.deltaMode === 1 || px >= 90; // muesca de un ratón, no de un panel táctil
      if (now - wheelAt > QUIET_PAD) coasting = inertia();
      wheelAt = now;
      const adrift = coasting(px) && !notch;
      const to = e.deltaY < 0 ? 1 : -1;
      if (side && side !== to) return release();
      if (!edge(e.deltaY) || document.body.style.overflow === "hidden" || innerScroll(e.target, e.deltaY)) return;
      if (adrift) return side ? release() : undefined;
      side = to;
      pull += Math.min(px, 120);
      clearTimeout(quiet);
      quiet = setTimeout(release, notch ? QUIET_WHEEL : QUIET_PAD);
      if (frame) return;
      last = now;
      frame = requestAnimationFrame(step);
    };
    window.addEventListener("wheel", onWheel, { passive: true });
    return () => {
      window.removeEventListener("wheel", onWheel);
      clearTimeout(quiet);
      cancelAnimationFrame(frame);
    };
  }, []);

  // overflow-clip evita que el contenido desplazado alargue la página
  return <div className="overflow-clip"><main ref={ref} className={className}>{children}</main></div>;
}
