export type KeyAlgorithmOption =
  "ed25519" | "ecdsa-p256" | "ecdsa-p384" | "rsa-2048" | "rsa-4096";

export interface GeneratedKeyPair {
  algorithm: KeyAlgorithmOption;
  publicPem: string;
  privatePem: string;
  publicJwk: string;
  privateJwk: string;
  openSshPublic: string;
  fingerprintSha256: string;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64UrlToBytes(b64u: string): Uint8Array {
  const pad = b64u.length % 4 === 0 ? "" : "=".repeat(4 - (b64u.length % 4));
  const b64 = b64u.replace(/-/g, "+").replace(/_/g, "/") + pad;
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function formatPem(label: string, derBuffer: ArrayBuffer): string {
  const b64 = bytesToBase64(new Uint8Array(derBuffer));
  const lines = b64.match(/.{1,64}/g) ?? [];
  return `-----BEGIN ${label}-----\n${lines.join("\n")}\n-----END ${label}-----`;
}

function encodeSshString(data: Uint8Array | string): Uint8Array {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
  const out = new Uint8Array(4 + bytes.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, bytes.length, false);
  out.set(bytes, 4);
  return out;
}

function encodeSshMpint(bytes: Uint8Array): Uint8Array {
  let start = 0;
  while (start < bytes.length - 1 && bytes[start] === 0) start++;
  const trimmed = bytes.subarray(start);
  const needsZero = trimmed.length > 0 && (trimmed[0] & 0x80) !== 0;
  const payload = needsZero ? new Uint8Array([0, ...trimmed]) : trimmed;
  return encodeSshString(payload);
}

function concatUint8(arrays: Uint8Array[]): Uint8Array {
  const total = arrays.reduce((sum, a) => sum + a.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const arr of arrays) {
    out.set(arr, offset);
    offset += arr.length;
  }
  return out;
}

function buildOpenSshPublicBlob(
  algorithm: KeyAlgorithmOption,
  jwk: JsonWebKey
): { type: string; blob: Uint8Array } | null {
  if (algorithm === "ed25519" && jwk.x) {
    const keyBytes = base64UrlToBytes(jwk.x);
    return {
      type: "ssh-ed25519",
      blob: concatUint8([encodeSshString("ssh-ed25519"), encodeSshString(keyBytes)]),
    };
  }
  if ((algorithm === "rsa-2048" || algorithm === "rsa-4096") && jwk.e && jwk.n) {
    const e = base64UrlToBytes(jwk.e);
    const n = base64UrlToBytes(jwk.n);
    return {
      type: "ssh-rsa",
      blob: concatUint8([
        encodeSshString("ssh-rsa"),
        encodeSshMpint(e),
        encodeSshMpint(n),
      ]),
    };
  }
  if ((algorithm === "ecdsa-p256" || algorithm === "ecdsa-p384") && jwk.x && jwk.y) {
    const curve = algorithm === "ecdsa-p256" ? "nistp256" : "nistp384";
    const keyType = `ecdsa-sha2-${curve}`;
    const x = base64UrlToBytes(jwk.x);
    const y = base64UrlToBytes(jwk.y);
    const q = new Uint8Array([0x04, ...x, ...y]);
    return {
      type: keyType,
      blob: concatUint8([
        encodeSshString(keyType),
        encodeSshString(curve),
        encodeSshString(q),
      ]),
    };
  }
  return null;
}

export async function generateCryptoKeyPair(
  algorithm: KeyAlgorithmOption,
  comment = "ramupod-key"
): Promise<GeneratedKeyPair> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error("Web Crypto API is unavailable in this environment.");
  }

  let pair: CryptoKeyPair;
  if (algorithm === "ed25519") {
    pair = (await subtle.generateKey("Ed25519", true, [
      "sign",
      "verify",
    ])) as CryptoKeyPair;
  } else if (algorithm === "ecdsa-p256" || algorithm === "ecdsa-p384") {
    pair = await subtle.generateKey(
      { name: "ECDSA", namedCurve: algorithm === "ecdsa-p256" ? "P-256" : "P-384" },
      true,
      ["sign", "verify"]
    );
  } else {
    pair = await subtle.generateKey(
      {
        name: "RSASSA-PKCS1-v1_5",
        modulusLength: algorithm === "rsa-2048" ? 2048 : 4096,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: "SHA-256",
      },
      true,
      ["sign", "verify"]
    );
  }

  const [spki, pkcs8, pubJwk, privJwk] = await Promise.all([
    subtle.exportKey("spki", pair.publicKey),
    subtle.exportKey("pkcs8", pair.privateKey),
    subtle.exportKey("jwk", pair.publicKey),
    subtle.exportKey("jwk", pair.privateKey),
  ]);

  const ssh = buildOpenSshPublicBlob(algorithm, pubJwk);
  const cleanComment = comment.trim().replace(/\s+/g, "-") || "ramupod-key";
  const openSshPublic = ssh
    ? `${ssh.type} ${bytesToBase64(ssh.blob)} ${cleanComment}`
    : "";

  const fpTarget = ssh ? ssh.blob : new Uint8Array(spki);
  const digest = await subtle.digest("SHA-256", fpTarget.slice().buffer);
  const fingerprintSha256 = `SHA256:${bytesToBase64(new Uint8Array(digest)).replace(/=+$/, "")}`;

  return {
    algorithm,
    publicPem: formatPem("PUBLIC KEY", spki),
    privatePem: formatPem("PRIVATE KEY", pkcs8),
    publicJwk: JSON.stringify(pubJwk, null, 2),
    privateJwk: JSON.stringify(privJwk, null, 2),
    openSshPublic,
    fingerprintSha256,
  };
}
