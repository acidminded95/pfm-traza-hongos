// Árbol de Merkle de lecturas de sensores. Cada etapa del cultivo publica una sola raíz en la
// cadena (en el metadata de recordEvent) y cualquiera puede comprobar una lectura con su prueba.
// Hojas: keccak256(abi.encode(batchId, stage, sensor, valueMilli, unit, timestamp)).
// Pares ordenados (como MerkleProof de OpenZeppelin), así la prueba no necesita posiciones.
import { AbiCoder, keccak256, concat } from "ethers";

export interface Reading {
  batchId: number;
  stage: string;
  sensor: string; // humedad, temperatura, co2, ph, luz
  value: number; // en la unidad indicada
  unit: string;
  timestamp: number; // segundos
}

const coder = AbiCoder.defaultAbiCoder();

export function leafOf(r: Reading): string {
  return keccak256(
    coder.encode(
      ["uint256", "string", "string", "int256", "string", "uint256"],
      [r.batchId, r.stage, r.sensor, Math.round(r.value * 1000), r.unit, r.timestamp],
    ),
  );
}

function hashPair(a: string, b: string): string {
  return a.toLowerCase() < b.toLowerCase() ? keccak256(concat([a, b])) : keccak256(concat([b, a]));
}

/** Niveles del árbol, de las hojas a la raíz. Un nodo sin pareja sube tal cual. */
export function levels(leaves: string[]): string[][] {
  if (leaves.length === 0) throw new Error("sin lecturas");
  const out = [leaves];
  while (out[out.length - 1].length > 1) {
    const cur = out[out.length - 1];
    const next: string[] = [];
    for (let i = 0; i < cur.length; i += 2) next.push(i + 1 < cur.length ? hashPair(cur[i], cur[i + 1]) : cur[i]);
    out.push(next);
  }
  return out;
}

export function rootOf(leaves: string[]): string {
  const l = levels(leaves);
  return l[l.length - 1][0];
}

export function proofOf(leaves: string[], index: number): string[] {
  const proof: string[] = [];
  let i = index;
  for (const level of levels(leaves).slice(0, -1)) {
    const sibling = i % 2 === 0 ? i + 1 : i - 1;
    if (sibling < level.length) proof.push(level[sibling]);
    i = Math.floor(i / 2);
  }
  return proof;
}

export function verify(leaf: string, proof: string[], root: string): boolean {
  return proof.reduce((acc, p) => hashPair(acc, p), leaf).toLowerCase() === root.toLowerCase();
}
