"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export function TraceSearch({ initial = "" }: { initial?: string }) {
  const [id, setId] = useState(initial);
  const router = useRouter();
  return (
    <form
      className="flex max-w-[620px] items-center rounded-full border-[3px] border-ink bg-surface p-1.5 focus-within:border-accent"
      onSubmit={(e) => {
        e.preventDefault();
        const n = id.replace(/\D/g, "");
        if (n) router.push(`/trace/${n}`);
      }}
    >
      <label htmlFor="lot-id" className="sr-only">Id de lote</label>
      <input id="lot-id" className="mono h-12 min-w-0 flex-1 bg-transparent px-4 text-[1.15rem] outline-none placeholder:text-muted" placeholder="Número de lote" value={id} onChange={(e) => setId(e.target.value)} inputMode="numeric" autoComplete="off" />
      <Button>Trazar</Button>
    </form>
  );
}
