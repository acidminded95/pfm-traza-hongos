"use client";
// Inicio (README): conectar, pedir rol, esperar aprobación o pasar al panel. Además, trazado público.
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ROLES, ROLE_LABEL, UserStatus, type Role } from "@/contracts/config";
import { useTx, useWallet } from "@/hooks/useWallet";
import { useLive } from "@/hooks/useLive";
import { api } from "@/lib/api";
import { web3 } from "@/lib/web3";
import { Icon, StateArt, type IconName } from "@/components/Art";
import { Genealogy } from "@/components/Genealogy";
import { Hero } from "@/components/Hero";
import { ThreadText } from "@/components/ThreadText";
import { TxStatus } from "@/components/TxStatus";
import { Button } from "@/components/ui/button";

const ROLE_HELP: Record<Role, string> = {
  Producer: "Esporas, sustratos, bolsas de cultivo y material estéril.",
  Factory: "Cultivo, secado, envasado y productos derivados.",
  Retailer: "Venta a restaurantes, tiendas y clientes.",
  Consumer: "Recibe producto final y consulta su historia.",
  Authority: "Certifica lotes y emite alertas sanitarias.",
  Auditor: "Solo lectura: revisa toda la red.",
};

const ROLE_ICON: Record<Role, IconName> = { Producer: "jeringa", Factory: "inoc", Retailer: "camion", Consumer: "caps", Authority: "escudo", Auditor: "lupa" };

export default function Home() {
  const { account, user, approved, isAdmin, connect, refreshUser } = useWallet();
  const router = useRouter();
  const [role, setRole] = useState<Role>("Producer");
  const tx = useTx();

  useEffect(() => {
    if (account && (approved || isAdmin)) router.push("/dashboard");
  }, [account, approved, isAdmin, router]);

  const status = user ? Number(user.status) : null;
  const busy = tx.status === "signing" || tx.status === "mining";
  const request = async () => {
    if (await tx.run(() => web3.requestUserRole(role))) await refreshUser();
  };
  const cards = (
    <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3" role="radiogroup" aria-label="Rol">
      {ROLES.map((r) => (
        <label key={r} className="flex items-center gap-4 rounded-xl border-[3px] border-[var(--lila-3)] bg-surface p-4 transition hover:border-accent has-checked:border-accent has-checked:bg-raised has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent">
          <input type="radio" name="role" value={r} checked={role === r} onChange={() => setRole(r)} className="sr-only" />
          <Icon name={ROLE_ICON[r]} className="w-16 flex-none" />
          <span className="min-w-0">
            <b className="block font-display text-lg leading-snug">{ROLE_LABEL[r]}</b>
            <span className="text-sm text-muted">{ROLE_HELP[r]}</span>
          </span>
        </label>
      ))}
    </div>
  );
  const rejected = status === UserStatus.Rejected || status === UserStatus.Canceled;
  const onboarding = (
    <section className={account ? "" : "card grid items-center gap-x-10 gap-y-5 md:grid-cols-[280px_minmax(0,1fr)_auto]"} data-testid="onboarding">
      {!account && (
        <>
          <StateArt name="ok" className="w-full" />
          <div>
            <h2 className="text-3xl">Entra en la red</h2>
            <p className="mt-1 max-w-[52ch] text-muted">Conecta tu cartera para trabajar como proveedor, granja, distribuidor, restaurante o autoridad.</p>
          </div>
          <Button onClick={connect}>Conectar MetaMask</Button>
        </>
      )}
      {account && !isAdmin && (!user || rejected) && (
        <>
          <h1><ThreadText>{rejected ? "Pide otro rol" : "Solicita tu rol"}</ThreadText></h1>
          <p className="lead mb-6">{rejected ? `Tu solicitud anterior fue ${status === UserStatus.Rejected ? "rechazada" : "cancelada"}. Puedes pedir otro rol.` : "Dinos qué haces en la cadena. El administrador revisa la solicitud antes de abrirte el panel."}</p>
          {cards}
          <Button className="mt-6" disabled={busy} onClick={request} data-testid="request-role">{rejected ? "Volver a solicitar" : "Solicitar rol"}</Button>
          <TxStatus tx={tx} />
        </>
      )}
      {account && status === UserStatus.Pending && (
        <div data-testid="pending" className="mx-auto max-w-[560px] py-4 text-center">
          <StateArt name="pend" />
          <h1 className="mt-4 text-[clamp(2rem,4vw,2.8rem)]"><ThreadText>Solicitud en revisión</ThreadText></h1>
          <p className="mx-auto mb-5 mt-2 max-w-[46ch]">Pediste el rol <b>{ROLE_LABEL[user!.role as Role]}</b>. El administrador debe aprobarlo; mientras tanto puedes consultar cualquier lote.</p>
          <Button variant="ghost" onClick={() => void refreshUser()}>Comprobar ahora</Button>
        </div>
      )}
    </section>
  );
  return (
    <div className="space-y-14">
      {account && !isAdmin && !approved ? onboarding : (<><Hero />{onboarding}</>)}
      <Featured />
    </div>
  );
}

/** Un producto terminado de la red, con su genealogía real. */
function Featured() {
  const lots = useLive(() => api.lots({ q: "producto" }));
  const lot = lots.data?.filter((l) => !l.recallSource && l.parents.length > 0).sort((a, b) => a.id - b.id)[0];
  const id = lot?.id;
  const trace = useLive(async () => (id ? api.trace(id) : null), [id]);
  if (!lot || !trace.data) return null;
  return (
    <section>
      <h2 className="text-[clamp(1.9rem,4vw,3rem)]"><ThreadText>De la espora al frasco</ThreadText></h2>
      <p className="lead mb-6">{lot.name}: todo lo que hizo falta para llegar a él.</p>
      <Genealogy up={trace.data.up} base="/trace" />
      <Link href={`/trace/${lot.id}`} className="btn-primary mt-6">Ver la historia completa</Link>
    </section>
  );
}
