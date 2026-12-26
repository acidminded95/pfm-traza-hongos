"use client";
// Protege las rutas que piden cartera conectada, rol aprobado o ser admin.
import Link from "next/link";
import type { ReactNode } from "react";
import { useWallet } from "@/hooks/useWallet";

export function Guard({ children, admin = false, approved = true }: { children: ReactNode; admin?: boolean; approved?: boolean }) {
  const w = useWallet();
  if (!w.account)
    return (
      <div className="card mx-auto max-w-md text-center">
        <p className="mb-4 text-muted">Conecta tu cartera para ver esta página.</p>
        <button className="btn-primary" onClick={w.connect}>Conectar MetaMask</button>
      </div>
    );
  if (admin && !w.isAdmin) return <p className="card text-muted">Solo el administrador puede ver esta página.</p>;
  if (approved && !w.approved && !w.isAdmin)
    return (
      <p className="card text-muted">
        Tu rol aún no está aprobado. <Link href="/" className="text-accent underline">Ver mi solicitud</Link>
      </p>
    );
  return <>{children}</>;
}
