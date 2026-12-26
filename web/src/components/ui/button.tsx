import { Slot } from "radix-ui";
import type { ComponentProps } from "react";

const VARIANT = { primary: "btn-primary", ghost: "btn-ghost", danger: "btn-danger" };

/** Botón base. Con `asChild` presta su aspecto a otro elemento, por ejemplo un enlace. */
export function Button({ variant = "primary", asChild, className = "", ...props }: ComponentProps<"button"> & { variant?: keyof typeof VARIANT; asChild?: boolean }) {
  const Tag = asChild ? Slot.Root : "button";
  return <Tag className={`${VARIANT[variant]} ${className}`} {...props} />;
}
