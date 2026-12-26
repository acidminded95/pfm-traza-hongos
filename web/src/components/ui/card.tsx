import type { ComponentPropsWithRef, ElementType } from "react";

/** Panel base. `as` elige la etiqueta con el significado correcto (section, form, li…). */
export function Card<T extends ElementType = "div">({ as, className = "", ...props }: { as?: T; className?: string } & Omit<ComponentPropsWithRef<T>, "as" | "className">) {
  const Tag: ElementType = as ?? "div";
  return <Tag className={`card ${className}`} {...props} />;
}
