"use client";
// Portada: el buscador y el bosque. Los hilos salen del buscador, así que la escena se dibuja al medir su sitio real.
import { useEffect, useRef, useState } from "react";
import { forest } from "@/lib/scene";
import { ThreadText } from "./ThreadText";
import { TraceSearch } from "./TraceSearch";

export function Hero() {
  const root = useRef<HTMLElement>(null);
  const search = useRef<HTMLDivElement>(null);
  const land = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState<{ w: number; h: number; html: string } | null>(null);
  useEffect(() => {
    const el = root.current!;
    let last = "";
    const draw = () => {
      if (!search.current || !land.current) return; // aviso tardío tras salir de la página
      const a = el.getBoundingClientRect();
      const b = search.current.getBoundingClientRect();
      const size = { w: Math.round(a.width), h: Math.round(a.height), land: land.current.offsetHeight, box: { left: Math.round(b.left - a.left), right: Math.round(b.right - a.left), y: Math.round(b.top - a.top + b.height / 2) } };
      const key = JSON.stringify(size);
      if (key === last || !size.w) return;
      last = key;
      setScene({ w: size.w, h: size.h, html: forest(size) });
    };
    const ro = new ResizeObserver(draw);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <section ref={root} className="relative left-1/2 -mt-8 w-screen -translate-x-1/2 overflow-hidden pt-[clamp(28px,6vh,64px)] text-center sm:-mt-11">
      {scene && <svg className="art absolute inset-0 h-full w-full" viewBox={`0 0 ${scene.w} ${scene.h}`} aria-hidden="true" dangerouslySetInnerHTML={{ __html: scene.html }} />}
      <div className="relative px-7">
        <h1 className="mx-auto max-w-[15em] text-[clamp(2.45rem,6.6vw,5.6rem)] leading-[1.16]"><ThreadText>Enciende el camino de tu hongo</ThreadText></h1>
        <p className="mx-auto mb-6 mt-3.5 max-w-[52ch] text-lg">Escribe el número de la etiqueta. Verás de dónde vino cada insumo, cómo se cultivó y qué certificados lleva, con registro en Ethereum.</p>
        <div ref={search} className="mx-auto max-w-[620px]"><TraceSearch /></div>
      </div>
      <div ref={land} className="h-[clamp(270px,38vh,470px)]" />
    </section>
  );
}
