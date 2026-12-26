"use client";
// Gestión de usuarios (README): aprobar, rechazar y cancelar roles.
import { useState } from "react";
import { Guard } from "@/components/Guard";
import { UserTable } from "@/components/UserTable";
import { useLive } from "@/hooks/useLive";
import { api } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";

export default function AdminUsers() {
  return (
    <Guard admin>
      <UsersInner />
    </Guard>
  );
}

function UsersInner() {
  const [filter, setFilter] = useState(-1);
  const users = useLive(async () => {
    const [list, actors] = await Promise.all([api.users(), api.actors()]);
    const names = new Map(actors.map((a) => [a.actorAddress.toLowerCase(), a.name]));
    // los pendientes primero
    return list.map((u) => ({ ...u, name: names.get(u.userAddress.toLowerCase()) })).sort((a, b) => a.status - b.status || a.id - b.id);
  });
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="flex-1 text-4xl">Usuarios</h1>
        <Select className="max-w-48" value={filter} onChange={(e) => setFilter(Number(e.target.value))} aria-label="Filtrar por estado">
          <option value={-1}>Todos</option>
          <option value={0}>Pendientes</option>
          <option value={1}>Aprobados</option>
          <option value={2}>Rechazados</option>
          <option value={3}>Cancelados</option>
        </Select>
      </div>
      <Card>
        <UserTable users={(users.data ?? []).filter((u) => filter === -1 || u.status === filter)} onDone={users.reload} />
      </Card>
    </div>
  );
}
