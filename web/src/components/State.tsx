import type { ComponentProps, ReactNode } from "react";
import { StateArt } from "./Art";
import { ThreadText } from "./ThreadText";

/** Pantalla de estado: algo falta, se espera o no se puede. Dice qué pasa y qué hacer. */
export function State({ art, title, text, children }: { art: ComponentProps<typeof StateArt>["name"]; title: string; text: ReactNode; children?: ReactNode }) {
  return (
    <div className="mx-auto max-w-[560px] py-6 text-center">
      <StateArt name={art} />
      <h1 className="mt-4 text-[clamp(2rem,4vw,2.8rem)]"><ThreadText>{title}</ThreadText></h1>
      <p className="mx-auto mb-5 mt-2 max-w-[44ch]">{text}</p>
      {children && <div className="flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  );
}
