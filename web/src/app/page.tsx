"use client";
// Inicio (README): conectar, pedir rol, esperar aprobación o pasar al panel. Además, trazado público.
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ROLES, ROLE_LABEL, UserStatus, type Role } from "@/contracts/config";
import { useTx, useWallet } from "@/hooks/useWallet";
import { web3 } from "@/lib/web3";
import { TraceSearch } from "@/components/TraceSearch";
import { TxStatus } from "@/components/TxStatus";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";

const ROLE_HELP: Record<Role, string> = {
  Producer: "Esporas, sustratos, bolsas de cultivo y material estéril.",
  Factory: "Cultivo, secado, envasado y productos derivados.",
  Retailer: "Venta a restaurantes, tiendas y clientes.",
  Consumer: "Recibe producto final y consulta su historia.",
  Authority: "Certifica lotes y emite alertas sanitarias.",
  Auditor: "Solo lectura: revisa toda la red.",
};

export default function Home() {
  const { account, user, approved, isAdmin, connect, refreshUser } = useWallet();
  const router = useRouter();
  const [role, setRole] = useState<Role>("Producer");
  const tx = useTx();

  useEffect(() => {
    if (account && (approved || isAdmin)) router.push("/dashboard");
  }, [account, approved, isAdmin, router]);

  const status = user ? Number(user.status) : null;
  return (
    <div className="space-y-12">
      <section className="grid grid-cols-1 gap-10 md:grid-cols-[1.2fr_1fr] md:items-center">
        <div>
          <h1 className="text-5xl leading-tight md:text-6xl">Del frasco a la espora.</h1>
          <p className="mt-4 max-w-xl text-lg text-muted">
            Micelio registra en Ethereum cada lote de hongos gourmet y medicinales: los insumos que lo forman, las condiciones de cada etapa del cultivo, quién lo tuvo y qué certificados lleva.
          </p>
          <div className="mt-8">
            <TraceSearch />
          </div>
        </div>

        <Card className="space-y-4" data-testid="onboarding">
          {!account && (
            <>
              <h2 className="text-2xl">Entra en la red</h2>
              <p className="text-sm text-muted">Conecta tu cartera para operar como proveedor, granja, distribuidor, restaurante o autoridad.</p>
              <Button className="w-full" onClick={connect}>Conectar MetaMask</Button>
            </>
          )}
          {account && !user && !isAdmin && (
            <>
              <h2 className="text-2xl">Solicita tu rol</h2>
              <div className="grid grid-cols-1 gap-2" role="radiogroup" aria-label="Rol">
                {ROLES.map((r) => (
                  <label key={r} className={`flex cursor-pointer gap-3 rounded-lg border p-3 ${role === r ? "border-accent bg-raised" : "border-line"}`}>
                    <input type="radio" name="role" value={r} checked={role === r} onChange={() => setRole(r)} className="mt-1 accent-[var(--color-accent)]" />
                    <span>
                      <span className="block text-sm font-medium">{ROLE_LABEL[r]} <span className="mono text-xs text-muted">({r})</span></span>
                      <span className="text-xs text-muted">{ROLE_HELP[r]}</span>
                    </span>
                  </label>
                ))}
              </div>
              <Button className="w-full" disabled={tx.status === "signing" || tx.status === "mining"} onClick={async () => { if (await tx.run(() => web3.requestUserRole(role))) await refreshUser(); }} data-testid="request-role">
                Solicitar rol
              </Button>
              <TxStatus tx={tx} />
            </>
          )}
          {account && status === UserStatus.Pending && (
            <div data-testid="pending">
              <h2 className="text-2xl">Solicitud enviada</h2>
              <p className="mt-2 text-sm text-muted">Has pedido el rol <b>{ROLE_LABEL[user!.role as Role]}</b>. El administrador debe aprobarlo; esta página se actualizará sola.</p>
              <Button variant="ghost" className="mt-4" onClick={() => void refreshUser()}>Comprobar ahora</Button>
            </div>
          )}
          {account && (status === UserStatus.Rejected || status === UserStatus.Canceled) && (
            <div>
              <h2 className="text-2xl">Solicitud {status === UserStatus.Rejected ? "rechazada" : "cancelada"}</h2>
              <p className="mt-2 text-sm text-muted">Puedes pedir otro rol.</p>
              <Select className="mt-3" value={role} onChange={(e) => setRole(e.target.value as Role)} aria-label="Nuevo rol">
                {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
              </Select>
              <Button className="mt-3 w-full" onClick={async () => { if (await tx.run(() => web3.requestUserRole(role))) await refreshUser(); }}>Volver a solicitar</Button>
              <TxStatus tx={tx} />
            </div>
          )}
        </Card>
      </section>
    </div>
  );
}
