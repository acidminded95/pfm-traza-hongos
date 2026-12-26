// Texto en «letra de hilo». El texto real queda para lectores de pantalla; si falta alguna letra, se usa la tipografía normal.
import { threadWords } from "@/lib/letters";

export function ThreadText({ children }: { children: string }) {
  const words = threadWords(children);
  if (!words) return <>{children}</>;
  return (
    <>
      <span className="sr-only">{children}</span>
      <span aria-hidden="true">
        {words.map((w, i) => (
          <span key={i}>
            {i > 0 && " "}
            <svg className="glyphs" viewBox={`-8 2 ${w.width} 130`} style={{ width: `${(w.width / 100).toFixed(3)}em` }}>
              {w.d.map((g, j) => <path key={j} transform={`translate(${g.x})`} d={g.d} />)}
            </svg>
          </span>
        ))}
      </span>
    </>
  );
}
