"use client";
// Protege las rutas que piden cartera conectada, rol aprobado o ser admin.
import Link from "next/link";
import type { ReactNode } from "react";
import { useWallet } from "@/hooks/useWallet";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export function Guard({ children, admin = false, approved = true }: { children: ReactNode; admin?: boolean; approved?: boolean }) {
  const w = useWallet();
  if (!w.account)
    return (
      <Card className="mx-auto max-w-md text-center">
        <p className="mb-4 text-muted">Conecta tu cartera para ver esta página.</p>
        <Button onClick={w.connect}>Conectar MetaMask</Button>
      </Card>
    );
  if (admin && !w.isAdmin) return <Card as="p" className="text-muted">Solo el administrador puede ver esta página.</Card>;
  if (approved && !w.approved && !w.isAdmin)
    return (
      <Card as="p" className="text-muted">
        Tu rol aún no está aprobado. <Link href="/" className="text-accent underline">Ver mi solicitud</Link>
      </Card>
    );
  return <>{children}</>;
}
