"use client";
// Protege las rutas que piden cartera conectada, rol aprobado o ser admin.
import Link from "next/link";
import type { ReactNode } from "react";
import { useWallet } from "@/hooks/useWallet";
import { Button } from "@/components/ui/button";
import { State } from "./State";

export function Guard({ children, admin = false, approved = true }: { children: ReactNode; admin?: boolean; approved?: boolean }) {
  const w = useWallet();
  if (!w.account)
    return (
      <State art="sin" title="Conecta tu cartera" text="Para mover lotes necesitas MetaMask. Consultar de dónde viene un hongo es libre y no la pide.">
        <Button onClick={w.connect}>Conectar MetaMask</Button>
        <Link href="/trace" className="btn-ghost">Consultar un lote</Link>
      </State>
    );
  if (admin && !w.isAdmin) return <State art="err" title="Sin acceso" text="Solo el administrador puede ver esta página." />;
  if (approved && !w.approved && !w.isAdmin)
    return (
      <State art="pend" title="Falta la aprobación" text="Tu rol aún no está aprobado. Mientras tanto puedes consultar cualquier lote.">
        <Link href="/" className="btn-primary">Ver mi solicitud</Link>
      </State>
    );
  return <>{children}</>;
}
