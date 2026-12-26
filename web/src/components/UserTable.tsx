"use client";
// UserTable (README): solicitudes de rol con aprobar, rechazar o cancelar (solo admin).
import { ROLE_LABEL, UserStatus, type Role } from "@/contracts/config";
import { useTx } from "@/hooks/useWallet";
import { web3 } from "@/lib/web3";
import { short } from "@/lib/api";
import { Thread } from "./Thread";
import { TxStatus } from "./TxStatus";
import { Button } from "@/components/ui/button";

export interface UserRow { id: number; userAddress: string; role: string; status: number; name?: string }
const LABEL = ["Pendiente", "Aprobado", "Rechazado", "Cancelado"];
const COLOR = ["", "pill-ok", "pill-no", ""];
const REACH = [0.45, 1, 0.12, 0.12];
const TONE = ["light", "ok", "no", "off"] as const;

function Row({ u, onDone }: { u: UserRow; onDone?: () => void }) {
  const tx = useTx();
  const set = async (s: UserStatus) => {
    if (await tx.run(() => web3.changeStatusUser(u.userAddress, s))) onDone?.();
  };
  return (
    <li data-testid={`user-${u.userAddress.toLowerCase()}`}>
      <div className="grid items-center gap-x-6 gap-y-2 min-[900px]:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-w-0">
          <div className="grid grid-cols-[minmax(0,auto)_minmax(44px,1fr)_minmax(0,auto)] items-center gap-3 font-semibold leading-snug">
            <span>{u.name ?? `Solicitud #${u.id}`}</span>
            <Thread className="h-8" track to={REACH[u.status]} tone={TONE[u.status]} width={8} pulse={u.status === UserStatus.Pending} />
            <span>{ROLE_LABEL[u.role as Role] ?? u.role}</span>
          </div>
          <span className="mono text-muted" title={u.userAddress}>{short(u.userAddress)}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 min-[900px]:w-[340px] min-[900px]:justify-end">
          <span className={`pill mr-auto min-[900px]:mr-0 ${COLOR[u.status]}`}>{LABEL[u.status]}</span>
          {u.status !== UserStatus.Approved && <Button onClick={() => set(UserStatus.Approved)} data-testid="approve">Aprobar</Button>}
          {u.status === UserStatus.Pending && <Button variant="ghost" onClick={() => set(UserStatus.Rejected)} data-testid="reject-user">Rechazar</Button>}
          {u.status === UserStatus.Approved && <Button variant="ghost" onClick={() => set(UserStatus.Canceled)}>Cancelar rol</Button>}
        </div>
      </div>
      <TxStatus tx={tx} />
    </li>
  );
}

export function UserTable({ users, onDone }: { users: UserRow[]; onDone?: () => void }) {
  if (!users.length) return <p className="text-muted">No hay usuarios con ese estado.</p>;
  return <ul className="rows">{users.map((u) => <Row key={u.userAddress} u={u} onDone={onDone} />)}</ul>;
}
