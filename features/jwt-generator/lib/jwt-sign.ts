export type JwtAlgorithm = "HS256" | "HS384" | "HS512" | "RS256" | "ES256";

function base64UrlEncodeBytes(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlEncodeJson(obj: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  return base64UrlEncodeBytes(bytes);
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const cleaned = pem
    .replace(/-----BEGIN [^-]+-----/g, "")
    .replace(/-----END [^-]+-----/g, "")
    .replace(/\s+/g, "");
  const bin = atob(cleaned);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

export async function generateAsymmetricPemPair(
  algorithm: "RS256" | "ES256"
): Promise<{ privatePem: string; publicPem: string }> {
  const subtle = globalThis.crypto.subtle;
  const pair =
    algorithm === "RS256"
      ? await subtle.generateKey(
          {
            name: "RSASSA-PKCS1-v1_5",
            modulusLength: 2048,
            publicExponent: new Uint8Array([1, 0, 1]),
            hash: "SHA-256",
          },
          true,
          ["sign", "verify"]
        )
      : await subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, [
          "sign",
          "verify",
        ]);

  const [spki, pkcs8] = await Promise.all([
    subtle.exportKey("spki", pair.publicKey),
    subtle.exportKey("pkcs8", pair.privateKey),
  ]);

  const toPem = (label: string, buf: ArrayBuffer) => {
    let bin = "";
    const bytes = new Uint8Array(buf);
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    const b64 = btoa(bin).match(/.{1,64}/g) ?? [];
    return `-----BEGIN ${label}-----\n${b64.join("\n")}\n-----END ${label}-----`;
  };

  return {
    publicPem: toPem("PUBLIC KEY", spki),
    privatePem: toPem("PRIVATE KEY", pkcs8),
  };
}

export async function signJwtToken(options: {
  algorithm: JwtAlgorithm;
  headerJson: string;
  payloadJson: string;
  hmacSecret?: string;
  privateKeyPem?: string;
}): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error("Web Crypto API is unavailable.");

  let headerObj: Record<string, unknown>;
  let payloadObj: Record<string, unknown>;
  try {
    headerObj = JSON.parse(options.headerJson);
    payloadObj = JSON.parse(options.payloadJson);
  } catch {
    throw new Error("Header and Payload must be valid JSON objects.");
  }

  const finalHeader = {
    ...headerObj,
    alg: options.algorithm,
    typ: headerObj.typ ?? "JWT",
  };
  const signingInput = `${base64UrlEncodeJson(finalHeader)}.${base64UrlEncodeJson(payloadObj)}`;
  const inputBytes = new TextEncoder().encode(signingInput);

  if (options.algorithm.startsWith("HS")) {
    const secret = options.hmacSecret ?? "";
    if (!secret) throw new Error("HMAC secret is required for HS256/HS384/HS512.");
    const hash =
      options.algorithm === "HS256"
        ? "SHA-256"
        : options.algorithm === "HS384"
          ? "SHA-384"
          : "SHA-512";
    const key = await subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash },
      false,
      ["sign"]
    );
    const sig = new Uint8Array(await subtle.sign("HMAC", key, inputBytes));
    return `${signingInput}.${base64UrlEncodeBytes(sig)}`;
  }

  if (!options.privateKeyPem?.trim()) {
    throw new Error("A PKCS#8 private key PEM is required for RS256/ES256.");
  }

  const keyData = pemToArrayBuffer(options.privateKeyPem);
  if (options.algorithm === "RS256") {
    const key = await subtle.importKey(
      "pkcs8",
      keyData,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const sig = new Uint8Array(await subtle.sign("RSASSA-PKCS1-v1_5", key, inputBytes));
    return `${signingInput}.${base64UrlEncodeBytes(sig)}`;
  }

  const key = await subtle.importKey(
    "pkcs8",
    keyData,
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"]
  );
  const sig = new Uint8Array(
    await subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, inputBytes)
  );
  return `${signingInput}.${base64UrlEncodeBytes(sig)}`;
}
