import { NETWORK_CONFIG } from "@/contracts/config";
import { short } from "@/lib/api";

/** Hash de una transacción; en una red pública abre el explorador de bloques. */
export function TxLink({ hash }: { hash: string }) {
  if (!NETWORK_CONFIG.explorer) return <span className="mono">{short(hash)}</span>;
  return <a className="mono underline" href={`${NETWORK_CONFIG.explorer}/tx/${hash}`} target="_blank" rel="noreferrer">{short(hash)}</a>;
}
