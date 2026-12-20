const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function decodeBase32(input: string): Uint8Array {
  const cleaned = input.toUpperCase().replace(/[^A-Z2-7]/g, "");
  if (!cleaned) throw new Error("Secret cannot be empty.");

  let bits = 0;
  let value = 0;
  const out: number[] = [];

  for (let i = 0; i < cleaned.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(cleaned[i]);
    if (idx === -1) throw new Error("Invalid Base32 character.");
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

export function generateRandomBase32Secret(byteLength = 20): string {
  const bytes = new Uint8Array(byteLength);
  globalThis.crypto.getRandomValues(bytes);
  let bits = 0;
  let value = 0;
  let output = "";
  for (let i = 0; i < bytes.length; i++) {
    value = (value << 8) | bytes[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

export interface TotpParams {
  secret: string;
  issuer: string;
  account: string;
  algorithm: "SHA-1" | "SHA-256" | "SHA-512";
  digits: 6 | 8;
  period: number;
}

export function parseOtpAuthUri(uri: string): Partial<TotpParams> | null {
  try {
    const url = new URL(uri.trim());
    if (url.protocol !== "otpauth:" || url.host !== "totp") return null;
    const label = decodeURIComponent(url.pathname.replace(/^\//, ""));
    const [issuerFromLabel, accountFromLabel] = label.includes(":")
      ? label.split(":", 2)
      : ["", label];

    const secret = url.searchParams.get("secret") ?? "";
    const issuer = url.searchParams.get("issuer") ?? issuerFromLabel ?? "";
    const algoRaw = (url.searchParams.get("algorithm") ?? "SHA1").toUpperCase();
    const algorithm: TotpParams["algorithm"] =
      algoRaw === "SHA256" ? "SHA-256" : algoRaw === "SHA512" ? "SHA-512" : "SHA-1";
    const digits = url.searchParams.get("digits") === "8" ? 8 : 6;
    const period = Math.max(
      10,
      Math.min(120, Number(url.searchParams.get("period")) || 30)
    );

    return {
      secret,
      issuer: issuer.trim(),
      account: (accountFromLabel ?? "").trim(),
      algorithm,
      digits,
      period,
    };
  } catch {
    return null;
  }
}

export function buildOtpAuthUri(params: TotpParams): string {
  const cleanLabel = params.issuer
    ? `${encodeURIComponent(params.issuer)}:${encodeURIComponent(params.account || "user")}`
    : encodeURIComponent(params.account || "user");
  const algo = params.algorithm.replace("-", "");
  const query = new URLSearchParams({
    secret: params.secret.toUpperCase().replace(/[^A-Z2-7]/g, ""),
    issuer: params.issuer || "Ramupod",
    algorithm: algo,
    digits: String(params.digits),
    period: String(params.period),
  });
  return `otpauth://totp/${cleanLabel}?${query.toString()}`;
}

export interface TotpSnapshot {
  code: string;
  nextCode: string;
  remainingSeconds: number;
  period: number;
  counter: number;
  keyBits: number;
}

async function computeHotp(
  cryptoKey: CryptoKey,
  counter: number,
  digits: 6 | 8
): Promise<string> {
  const counterBuf = new ArrayBuffer(8);
  const view = new DataView(counterBuf);
  view.setUint32(0, Math.floor(counter / 0x100000000), false);
  view.setUint32(4, counter >>> 0, false);

  const sig = new Uint8Array(
    await globalThis.crypto.subtle.sign("HMAC", cryptoKey, counterBuf)
  );
  const offset = sig[sig.length - 1] & 0x0f;
  const binary =
    ((sig[offset] & 0x7f) << 24) |
    ((sig[offset + 1] & 0xff) << 16) |
    ((sig[offset + 2] & 0xff) << 8) |
    (sig[offset + 3] & 0xff);

  const mod = Math.pow(10, digits);
  return String(binary % mod).padStart(digits, "0");
}

export async function generateTotpSnapshot(
  params: Pick<TotpParams, "secret" | "algorithm" | "digits" | "period">,
  timestampMs = Date.now()
): Promise<TotpSnapshot> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error("Web Crypto API is unavailable.");

  const keyBytes = decodeBase32(params.secret);
  const period = Math.max(10, Math.min(120, Math.round(params.period || 30)));
  const epochSeconds = Math.floor(timestampMs / 1000);
  const counter = Math.floor(epochSeconds / period);
  const remainingSeconds = period - (epochSeconds % period);

  const cryptoKey = await subtle.importKey(
    "raw",
    keyBytes.slice().buffer,
    { name: "HMAC", hash: params.algorithm },
    false,
    ["sign"]
  );

  const [code, nextCode] = await Promise.all([
    computeHotp(cryptoKey, counter, params.digits),
    computeHotp(cryptoKey, counter + 1, params.digits),
  ]);

  return {
    code,
    nextCode,
    remainingSeconds,
    period,
    counter,
    keyBits: keyBytes.length * 8,
  };
}

export async function generateTotpCode(
  params: Pick<TotpParams, "secret" | "algorithm" | "digits" | "period">,
  timestampMs = Date.now()
): Promise<{ code: string; remainingSeconds: number; period: number }> {
  const snapshot = await generateTotpSnapshot(params, timestampMs);
  return {
    code: snapshot.code,
    remainingSeconds: snapshot.remainingSeconds,
    period: snapshot.period,
  };
}
