"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export function TraceSearch({ initial = "" }: { initial?: string }) {
  const [id, setId] = useState(initial);
  const router = useRouter();
  return (
    <form
      className="flex flex-wrap gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const n = id.replace(/\D/g, "");
        if (n) router.push(`/trace/${n}`);
      }}
    >
      <label htmlFor="lot-id" className="sr-only">Id de lote</label>
      <input id="lot-id" className="input mono max-w-48 text-lg" placeholder="# id de lote" value={id} onChange={(e) => setId(e.target.value)} inputMode="numeric" />
      <Button>Trazar</Button>
    </form>
  );
}
