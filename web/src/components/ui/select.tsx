import type { ComponentProps } from "react";

/** Desplegable nativo: en el celular abre el selector del sistema y funciona con teclado sin código extra. */
export function Select({ className = "", ...props }: ComponentProps<"select">) {
  return <select className={`input ${className}`} {...props} />;
}
