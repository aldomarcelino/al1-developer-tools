// Siglum imports a legacy browser entry whose published files are incomplete.
// Match its 64-bit cache-key API with a bundler-compatible BLAKE3 implementation.
import { createBLAKE3 } from "hash-wasm";

const hasher = await createBLAKE3(64);

export function hash(value: string): string {
  return hasher.init().update(value).digest("hex");
}
