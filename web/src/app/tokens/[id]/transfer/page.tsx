"use client";
// Transferir (README): solo al siguiente rol del flujo y con saldo suficiente. La cantidad queda
// retenida hasta que el destinatario acepta o rechaza.
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { NEXT_ROLE, ROLE_LABEL, UserStatus, type Role } from "@/contracts/config";
import { Guard } from "@/components/Guard";
import { PageHead } from "@/components/PageHead";
import { TxStatus } from "@/components/TxStatus";
import { useLive } from "@/hooks/useLive";
import { useTx, useWallet } from "@/hooks/useWallet";
import { api, short } from "@/lib/api";
import { web3 } from "@/lib/web3";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

export default function TransferPage() {
  return (
    <Guard>
      <TransferInner />
    </Guard>
  );
}

function TransferInner() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { account, role } = useWallet();
  const tx = useTx();
  const lot = useLive(() => api.lot(id), [id]);
  const balance = useLive(() => web3.getTokenBalance(BigInt(id), account!), [id, account]);
  const target = NEXT_ROLE[role as Role];
  const users = useLive(() => api.users(), []);
  const actors = useLive(() => api.actors(), []);
  const recipients = (users.data ?? []).filter((u) => u.role === target && Number(u.status) === UserStatus.Approved);
  const nameOf = (a: string) => actors.data?.find((x) => x.actorAddress.toLowerCase() === a.toLowerCase())?.name;
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const bal = balance.data ?? 0n;
  const amt = BigInt(amount || "0");
  const error = !target ? "Tu rol no envía lotes." : lot.data?.recallSource ? "El lote tiene una alerta sanitaria." : amt > bal ? "No tienes saldo suficiente." : null;

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <PageHead title="Transferir" lead={<>{lot.data ? `Lote #${lot.data.id}, ${lot.data.name}` : "…"}. Tu saldo: <b className="text-ink" data-testid="balance">{bal.toString()}</b></>} />
      <Card className="space-y-4">
        <div>
          <Label htmlFor="to">Destinatario ({target ? ROLE_LABEL[target] : "—"})</Label>
          <Select id="to" value={to} onChange={(e) => setTo(e.target.value)}>
            <option value="">Elige…</option>
            {recipients.map((u) => <option key={u.userAddress} value={u.userAddress}>{nameOf(u.userAddress) ?? "Sin nombre"} · {short(u.userAddress)}</option>)}
          </Select>
          <input className="input mono mt-2" placeholder="o pega una dirección 0x…" value={to} onChange={(e) => setTo(e.target.value.trim())} aria-label="Dirección del destinatario" />
        </div>
        <div>
          <Label htmlFor="amount">Cantidad</Label>
          <div className="flex gap-2">
            <input id="amount" className="input mono" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} />
            <Button variant="ghost" onClick={() => setAmount(bal.toString())}>Todo</Button>
          </div>
        </div>
        {error && <p className="font-semibold text-danger">{error}</p>}
        <Button className="w-full"
          disabled={Boolean(error) || !/^0x[0-9a-fA-F]{40}$/.test(to) || amt === 0n || tx.status === "signing" || tx.status === "mining"}
          onClick={async () => { if (await tx.run(() => web3.transfer(to, BigInt(id), amt))) router.push("/transfers"); }}
          data-testid="transfer-submit"
        >
          Enviar solicitud de transferencia
        </Button>
        <TxStatus tx={tx} />
      </Card>
    </div>
  );
}
