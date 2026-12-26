"use client";
// UserTable (README): solicitudes de rol con aprobar, rechazar o cancelar (solo admin).
import { ROLE_LABEL, UserStatus, type Role } from "@/contracts/config";
import { useTx } from "@/hooks/useWallet";
import { web3 } from "@/lib/web3";
import { TxStatus } from "./TxStatus";
import { Button } from "@/components/ui/button";

export interface UserRow { id: number; userAddress: string; role: string; status: number; name?: string }
const LABEL = ["Pendiente", "Aprobado", "Rechazado", "Cancelado"];
const COLOR = ["border-warm/60 text-warm", "border-ok/60 text-ok", "border-danger/60 text-danger", "border-line text-muted"];

function Row({ u, onDone }: { u: UserRow; onDone?: () => void }) {
  const tx = useTx();
  const set = async (s: UserStatus) => {
    if (await tx.run(() => web3.changeStatusUser(u.userAddress, s))) onDone?.();
  };
  return (
    <tr className="border-b border-line align-top last:border-0" data-testid={`user-${u.userAddress.toLowerCase()}`}>
      <td className="py-3 pr-3 mono text-xs text-muted">#{u.id}</td>
      <td className="py-3 pr-3">
        <span className="block">{u.name ?? "—"}</span>
        <span className="mono text-xs text-muted">{u.userAddress}</span>
      </td>
      <td className="py-3 pr-3 text-sm">{ROLE_LABEL[u.role as Role] ?? u.role}</td>
      <td className="py-3 pr-3"><span className={`pill ${COLOR[u.status]}`}>{LABEL[u.status]}</span></td>
      <td className="py-3">
        <div className="flex flex-wrap gap-2">
          {u.status !== UserStatus.Approved && <Button className="text-xs" onClick={() => set(UserStatus.Approved)} data-testid="approve">Aprobar</Button>}
          {u.status === UserStatus.Pending && <Button variant="danger" className="text-xs" onClick={() => set(UserStatus.Rejected)} data-testid="reject-user">Rechazar</Button>}
          {u.status === UserStatus.Approved && <Button variant="ghost" className="text-xs" onClick={() => set(UserStatus.Canceled)}>Cancelar</Button>}
        </div>
        <TxStatus tx={tx} />
      </td>
    </tr>
  );
}

export function UserTable({ users, onDone }: { users: UserRow[]; onDone?: () => void }) {
  if (!users.length) return <p className="text-sm text-muted">No hay usuarios.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left">
        <thead className="text-xs uppercase tracking-wider text-muted">
          <tr><th className="pb-2">Id</th><th className="pb-2">Cuenta</th><th className="pb-2">Rol</th><th className="pb-2">Estado</th><th className="pb-2">Acciones</th></tr>
        </thead>
        <tbody>{users.map((u) => <Row key={u.userAddress} u={u} onDone={onDone} />)}</tbody>
      </table>
    </div>
  );
}
