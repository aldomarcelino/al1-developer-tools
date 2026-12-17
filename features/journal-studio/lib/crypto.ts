import type { EncryptionMetadata } from "../types/index.ts";

const PBKDF2_ITERATIONS = 310_000;
const SALT_BYTE_LENGTH = 16;
const IV_BYTE_LENGTH = 12;
const VERIFIER_PLAINTEXT = "ramupod-journal-vault-verifier-v1";

export function isWebCryptoAvailable(): boolean {
  return (
    typeof globalThis !== "undefined" &&
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.subtle !== "undefined" &&
    typeof globalThis.crypto.getRandomValues === "function"
  );
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    const slice = bytes.subarray(i, i + chunk);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function randomBytes(length: number): Uint8Array<ArrayBuffer> {
  const buffer = new ArrayBuffer(length);
  const bytes = new Uint8Array(buffer);
  globalThis.crypto.getRandomValues(bytes);
  return bytes;
}

export async function deriveVaultKey(
  passphrase: string,
  saltBase64: string,
  iterations = PBKDF2_ITERATIONS
): Promise<CryptoKey> {
  if (!isWebCryptoAvailable()) {
    throw new Error("Web Crypto API is unavailable in this browser context.");
  }
  const encoder = new TextEncoder();
  const keyMaterial = await globalThis.crypto.subtle.importKey(
    "raw",
    encoder.encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  const salt = base64ToBytes(saltBase64);
  return globalThis.crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt,
      iterations,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function encryptStringWithKey(
  plaintext: string,
  key: CryptoKey
): Promise<{ iv: string; ciphertext: string }> {
  const iv = randomBytes(IV_BYTE_LENGTH);
  const encoded = new TextEncoder().encode(plaintext);
  const encryptedBuffer = await globalThis.crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encoded
  );
  return {
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(encryptedBuffer)),
  };
}

export async function decryptStringWithKey(
  ciphertextBase64: string,
  ivBase64: string,
  key: CryptoKey
): Promise<string> {
  const iv = base64ToBytes(ivBase64);
  const ciphertext = base64ToBytes(ciphertextBase64);
  const decryptedBuffer = await globalThis.crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    key,
    ciphertext
  );
  return new TextDecoder().decode(decryptedBuffer);
}

export async function createVaultCredentials(passphrase: string): Promise<{
  metadata: EncryptionMetadata;
  key: CryptoKey;
}> {
  if (passphrase.length < 6) {
    throw new Error("Passphrase must be at least 6 characters.");
  }
  const salt = bytesToBase64(randomBytes(SALT_BYTE_LENGTH));
  const key = await deriveVaultKey(passphrase, salt, PBKDF2_ITERATIONS);
  const verifier = await encryptStringWithKey(VERIFIER_PLAINTEXT, key);
  return {
    key,
    metadata: {
      enabled: true,
      algorithm: "AES-GCM",
      kdf: "PBKDF2",
      hash: "SHA-256",
      iterations: PBKDF2_ITERATIONS,
      salt,
      verifierIv: verifier.iv,
      verifierCiphertext: verifier.ciphertext,
      updatedAt: new Date().toISOString(),
    },
  };
}

export async function verifyAndUnlockVault(
  passphrase: string,
  metadata: EncryptionMetadata
): Promise<CryptoKey | null> {
  if (
    !metadata.enabled ||
    !metadata.salt ||
    !metadata.verifierIv ||
    !metadata.verifierCiphertext
  ) {
    return null;
  }
  try {
    const key = await deriveVaultKey(passphrase, metadata.salt, metadata.iterations);
    const decrypted = await decryptStringWithKey(
      metadata.verifierCiphertext,
      metadata.verifierIv,
      key
    );
    if (decrypted !== VERIFIER_PLAINTEXT) return null;
    return key;
  } catch {
    return null;
  }
}

export async function encryptJsonPayload<T>(
  payload: T,
  key: CryptoKey
): Promise<{ iv: string; ciphertext: string }> {
  return encryptStringWithKey(JSON.stringify(payload), key);
}

export async function decryptJsonPayload<T>(
  ciphertext: string,
  iv: string,
  key: CryptoKey
): Promise<T> {
  const json = await decryptStringWithKey(ciphertext, iv, key);
  return JSON.parse(json) as T;
}
