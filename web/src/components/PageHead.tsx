import type { ReactNode } from "react";
import { ThreadText } from "./ThreadText";

/** Encabezado de una página: título en letra de hilo, una frase y, a la derecha, las acciones. */
export function PageHead({ title, lead, children }: { title: string; lead?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
      <div className="min-w-0">
        <h1><ThreadText>{title}</ThreadText></h1>
        {lead && <p className="lead">{lead}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}
