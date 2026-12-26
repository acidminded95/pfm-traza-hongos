// Almacén de archivos direccionado por contenido. Cada archivo recibe su CID de IPFS (v1, raw,
// sha2-256) y su SHA-256; en la cadena solo se guarda el CID. Si hay un nodo IPFS (Kubo) en
// IPFS_API, el archivo se sube también allí con los mismos parámetros, así el CID coincide
// (para archivos de hasta 1 MiB, que Kubo no trocea con --raw-leaves).
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CID } from "multiformats/cid";
import * as raw from "multiformats/codecs/raw";
import { sha256 } from "multiformats/hashes/sha2";

export interface StoredFile {
  cid: string;
  sha256: string;
  size: number;
  mime: string;
  name: string;
  pinned: boolean;
}

export const MAX_BYTES = 8 * 1024 * 1024;

export class FileStore {
  readonly dir: string;
  constructor(dataDir: string) {
    this.dir = join(dataDir, "ipfs");
    mkdirSync(this.dir, { recursive: true });
  }

  async put(bytes: Uint8Array, name: string, mime: string): Promise<StoredFile> {
    if (bytes.length === 0 || bytes.length > MAX_BYTES) throw new Error("tamaño no permitido");
    const cid = CID.create(1, raw.code, await sha256.digest(bytes)).toString();
    const hex = createHash("sha256").update(bytes).digest("hex");
    const path = join(this.dir, cid);
    if (!existsSync(path)) writeFileSync(path, bytes);
    writeFileSync(`${path}.json`, JSON.stringify({ name, mime }));
    const pinned = await this.pin(bytes, name);
    return { cid, sha256: `0x${hex}`, size: bytes.length, mime, name, pinned };
  }

  get(cid: string): { bytes: Buffer; mime: string; name: string } | null {
    if (!/^[a-z0-9]{20,100}$/.test(cid)) return null;
    const path = join(this.dir, cid);
    if (!existsSync(path)) return null;
    const meta = existsSync(`${path}.json`) ? JSON.parse(readFileSync(`${path}.json`, "utf8")) : {};
    return { bytes: readFileSync(path), mime: meta.mime ?? "application/octet-stream", name: meta.name ?? cid };
  }

  private async pin(bytes: Uint8Array, name: string): Promise<boolean> {
    const api = process.env.IPFS_API;
    if (!api) return false;
    try {
      const form = new FormData();
      form.append("file", new Blob([bytes]), name);
      const res = await fetch(`${api}/api/v0/add?cid-version=1&raw-leaves=true&pin=true`, { method: "POST", body: form });
      return res.ok;
    } catch {
      return false;
    }
  }
}
