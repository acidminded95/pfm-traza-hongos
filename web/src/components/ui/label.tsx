"use client";
import { Label as Radix } from "radix-ui";
import type { ComponentProps } from "react";

export function Label({ className = "", ...props }: ComponentProps<typeof Radix.Root>) {
  return <Radix.Root className={`label ${className}`} {...props} />;
}
