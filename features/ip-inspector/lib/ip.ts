/** Pure IP parsing for both the browser and Cloudflare Workers (no Node APIs). */
export function normalizeIp(input: string): string | null {
  const value = input.trim();
  if (/^(?:\d{1,3}\.){3}\d{1,3}$/.test(value)) {
    const parts = value.split(".");
    return parts.every((part) => String(Number(part)) === part && Number(part) <= 255)
      ? value
      : null;
  }
  if (!value.includes(":") || !/^[a-fA-F0-9:.]+$/.test(value)) return null;
  try {
    return new URL(`http://[${value}]/`).hostname.slice(1, -1);
  } catch {
    return null;
  }
}

export function isPrivateIp(input: string): boolean {
  const ip = normalizeIp(input);
  if (!ip) return false;
  if (ip.includes(":")) {
    // URL normalizes IPv4-mapped IPv6 to hex; classify the underlying address.
    const mapped = ip.match(/^::ffff:([a-f0-9]+):([a-f0-9]+)$/);
    if (mapped) {
      const high = parseInt(mapped[1], 16),
        low = parseInt(mapped[2], 16);
      return isPrivateIp(`${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`);
    }
    return (
      ip === "::" ||
      ip === "::1" ||
      /^(?:f[cd]|fe[89ab]|ff)/i.test(ip) ||
      ip.startsWith("2001:db8:")
    );
  }
  const [a, b, c] = ip.split(".").map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    a >= 224 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 192 && b === 0 && (c === 0 || c === 2)) ||
    (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
    (a === 203 && b === 0 && c === 113)
  );
}

export type IpAnatomy = {
  normalized: string;
  version: "IPv4" | "IPv6";
  scope:
    | "Public"
    | "Private / RFC1918"
    | "Loopback"
    | "CGNAT"
    | "Link-Local"
    | "Multicast"
    | "Reserved / ULA";
  binary: string;
  hex: string;
  integerOrExpanded: string;
  mappedIpv6OrCompressed: string;
};

function expandIpv6Groups(ip: string): string[] {
  const [left, right] = ip.split("::");
  const leftParts = left ? left.split(":").filter(Boolean) : [];
  const rightParts = right ? right.split(":").filter(Boolean) : [];
  const missing = Math.max(0, 8 - (leftParts.length + rightParts.length));
  const full = [...leftParts, ...Array(missing).fill("0"), ...rightParts];
  return full.slice(0, 8).map((g) => g.padStart(4, "0").toLowerCase());
}

export function inspectIpAnatomy(input: string): IpAnatomy | null {
  const ip = normalizeIp(input);
  if (!ip) return null;

  if (!ip.includes(":")) {
    const octets = ip.split(".").map(Number);
    const [a, b] = octets;
    let scope: IpAnatomy["scope"] = "Public";
    if (a === 127) scope = "Loopback";
    else if (a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168))
      scope = "Private / RFC1918";
    else if (a === 100 && b >= 64 && b <= 127) scope = "CGNAT";
    else if (a === 169 && b === 254) scope = "Link-Local";
    else if (a >= 224 && a <= 239) scope = "Multicast";
    else if (isPrivateIp(ip)) scope = "Reserved / ULA";

    const intVal =
      ((octets[0] << 24) | (octets[1] << 16) | (octets[2] << 8) | octets[3]) >>> 0;
    const hexOctets = octets.map((o) => o.toString(16).padStart(2, "0"));

    return {
      normalized: ip,
      version: "IPv4",
      scope,
      binary: octets.map((o) => o.toString(2).padStart(8, "0")).join("."),
      hex: `0x${hexOctets.join("").toUpperCase()}`,
      integerOrExpanded: String(intVal),
      mappedIpv6OrCompressed: `::ffff:${hexOctets[0]}${hexOctets[1]}:${hexOctets[2]}${hexOctets[3]}`,
    };
  }

  const groups = expandIpv6Groups(ip);
  let scope: IpAnatomy["scope"] = "Public";
  if (ip === "::1") scope = "Loopback";
  else if (/^fe[89ab]/i.test(groups[0])) scope = "Link-Local";
  else if (/^ff/i.test(groups[0])) scope = "Multicast";
  else if (isPrivateIp(ip)) scope = "Reserved / ULA";

  return {
    normalized: ip,
    version: "IPv6",
    scope,
    binary:
      groups
        .slice(0, 2)
        .map((g) => parseInt(g, 16).toString(2).padStart(16, "0"))
        .join(":") + ":…",
    hex: `0x${groups.join("").toUpperCase()}`,
    integerOrExpanded: groups.join(":"),
    mappedIpv6OrCompressed: ip,
  };
}

export type IpInfo = {
  ip: string | null;
  source: "cloudflare" | "headers" | "ipapi.co" | "unavailable";
  country: string | null;
  city: string | null;
  region: string | null;
  postalCode: string | null;
  latitude: string | number | null;
  longitude: string | number | null;
  timezone: string | null;
  asn: string | number | null;
  asOrganization: string | null;
  httpProtocol: string | null;
  tlsVersion: string | null;
  notice: string | null;
};
