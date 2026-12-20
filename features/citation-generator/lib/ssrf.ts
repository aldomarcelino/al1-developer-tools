export function isPrivateOrReservedIp(ip: string): boolean {
  const clean = ip.trim().toLowerCase();

  // Strip IPv6-mapped IPv4 prefix ::ffff:
  const v4 = clean.startsWith("::ffff:") ? clean.slice(7) : clean;

  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(v4)) {
    const [a, b] = v4.split(".").map(Number);
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true; // Link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true; // Multicast / reserved
    return false;
  }

  // IPv6 checks
  if (clean === "::" || clean === "::1") return true;
  if (clean.startsWith("fe80:") || clean.startsWith("fc") || clean.startsWith("fd"))
    return true;
  return false;
}

export function validateExternalHttpUrl(rawUrl: string): {
  valid: boolean;
  url?: URL;
  error?: string;
} {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, error: "Invalid URL format." };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { valid: false, error: "Only http and https URLs are supported." };
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".localhost")
  ) {
    return { valid: false, error: "Private or local hostnames are not permitted." };
  }

  // Strip brackets on IPv6 literal
  const bareHost = host.startsWith("[") && host.endsWith("]") ? host.slice(1, -1) : host;
  if (isPrivateOrReservedIp(bareHost)) {
    return { valid: false, error: "Private or reserved IP addresses are not permitted." };
  }

  return { valid: true, url: parsed };
}
