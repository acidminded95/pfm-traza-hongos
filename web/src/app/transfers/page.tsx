"use client";
// Transferencias (README): entrantes y salientes, con filtro por estado.
import { useState } from "react";
import { Guard } from "@/components/Guard";
import { TransferList } from "@/components/TransferList";
import { useLive } from "@/hooks/useLive";
import { useWallet } from "@/hooks/useWallet";
import { api } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";

export default function Transfers() {
  return (
    <Guard>
      <TransfersInner />
    </Guard>
  );
}

function TransfersInner() {
  const { account } = useWallet();
  const list = useLive(() => api.transfers(account!), [account]);
  const [status, setStatus] = useState<number | -1>(-1);
  const me = account!.toLowerCase();
  const filter = (incoming: boolean) => (list.data ?? []).filter((t) => (incoming ? t.to.toLowerCase() === me : t.from.toLowerCase() === me) && (status === -1 || t.status === status));
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="flex-1 text-4xl">Transferencias</h1>
        <Select className="max-w-48" value={status} onChange={(e) => setStatus(Number(e.target.value))} aria-label="Filtrar por estado">
          <option value={-1}>Todas</option>
          <option value={0}>Pendientes</option>
          <option value={1}>Aceptadas</option>
          <option value={2}>Rechazadas</option>
        </Select>
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card as="section" data-testid="incoming">
          <h2 className="mb-2 text-xl">Recibidas</h2>
          <TransferList items={filter(true)} me={account} onDone={list.reload} />
        </Card>
        <Card as="section" data-testid="outgoing">
          <h2 className="mb-2 text-xl">Enviadas</h2>
          <TransferList items={filter(false)} me={account} onDone={list.reload} />
        </Card>
      </div>
    </div>
  );
}
