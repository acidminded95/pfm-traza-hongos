"use client";
// Perfil (README): datos de la cuenta, y registro como actor de la cadena alimentaria (TFM 1).
import Link from "next/link";
import { useState } from "react";
import { ACTOR_ROLE, ROLE_LABEL, type Role } from "@/contracts/config";
import { Guard } from "@/components/Guard";
import { PageHead } from "@/components/PageHead";
import { TxStatus } from "@/components/TxStatus";
import { useLive } from "@/hooks/useLive";
import { useTx, useWallet } from "@/hooks/useWallet";
import { api } from "@/lib/api";
import { web3 } from "@/lib/web3";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const STATUS = ["Pendiente", "Aprobado", "Rechazado", "Cancelado"];

export default function Profile() {
  return (
    <Guard approved={false}>
      <ProfileInner />
    </Guard>
  );
}

function ProfileInner() {
  const { account, user, role, approved, isAdmin, chainId } = useWallet();
  const tx = useTx();
  const actors = useLive(() => api.actors(), [account]);
  const lots = useLive(() => api.lots({ holder: account! }), [account]);
  const transfers = useLive(() => api.transfers(account!), [account]);
  const actor = actors.data?.find((a) => a.actorAddress.toLowerCase() === account!.toLowerCase());
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const actorRole = ACTOR_ROLE[role as Role];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHead title={actor?.name ?? "Mi perfil"} />
      <dl className="card grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><dt className="label">Cuenta</dt><dd className="mono break-all">{account}</dd></div>
        <div><dt className="label">Rol</dt><dd>{isAdmin ? "Administrador" : role ? ROLE_LABEL[role] : "Sin solicitar"}</dd></div>
        <div><dt className="label">Estado</dt><dd>{isAdmin ? "Activo" : user ? STATUS[Number(user.status)] : <Link href="/" className="text-accent underline">Solicitar un rol</Link>}</dd></div>
        <div><dt className="label">Lotes con saldo</dt><dd>{lots.data?.length ?? "…"}</dd></div>
        <div><dt className="label">Transferencias</dt><dd>{transfers.data?.length ?? "…"}</dd></div>
        <div><dt className="label">Red</dt><dd className="mono">{chainId}</dd></div>
        {actor && <div><dt className="label">Ubicación</dt><dd>{actor.location}</dd></div>}
      </dl>
      {approved && actorRole && !actor?.isActive && (
        <Card className="space-y-3">
          <h2>Regístrate como actor</h2>
          <p className="text-muted">Con tu nombre y ubicación podrás registrar evidencias, cambiar el estado de los lotes{role === "Authority" ? " y emitir certificados" : ""}.</p>
          <input className="input" placeholder="Nombre de la empresa" value={name} onChange={(e) => setName(e.target.value)} aria-label="Nombre" />
          <input className="input" placeholder="Ubicación" value={location} onChange={(e) => setLocation(e.target.value)} aria-label="Ubicación" />
          <Button disabled={!name.trim()} onClick={async () => { if (await tx.run(() => web3.registerActor(name.trim(), actorRole, location.trim()))) actors.reload(); }} data-testid="register-actor">
            Registrarme
          </Button>
          <TxStatus tx={tx} />
        </Card>
      )}
    </div>
  );
}
