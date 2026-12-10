export interface SubnetInfo {
  cidr: string;
  ip: string;
  prefix: number;
  netmask: string;
  wildcardMask: string;
  networkAddress: string;
  broadcastAddress: string;
  firstHost: string;
  lastHost: string;
  totalAddresses: number;
  usableHosts: number;
  ipClass: string;
  isPrivate: boolean;
  binaryIp: string;
  binaryMask: string;
}

export function parseIpv4(ip: string): number | null {
  const parts = ip.trim().split(".");
  if (parts.length !== 4) return null;
  let num = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const oct = Number(part);
    if (oct < 0 || oct > 255) return null;
    num = (num << 8) | oct;
  }
  return num >>> 0;
}

export function formatIpv4(num: number): string {
  const u = num >>> 0;
  return [(u >>> 24) & 255, (u >>> 16) & 255, (u >>> 8) & 255, u & 255].join(".");
}

export function toBinaryIpv4(num: number): string {
  const u = num >>> 0;
  return [
    ((u >>> 24) & 255).toString(2).padStart(8, "0"),
    ((u >>> 16) & 255).toString(2).padStart(8, "0"),
    ((u >>> 8) & 255).toString(2).padStart(8, "0"),
    (u & 255).toString(2).padStart(8, "0"),
  ].join(".");
}

export function analyzeIpv4Cidr(input: string): SubnetInfo {
  const [ipPart, prefixPart] = input.trim().split("/");
  const ipNum = parseIpv4(ipPart ?? "");
  if (ipNum === null) {
    throw new Error("Invalid IPv4 address.");
  }
  const prefix = prefixPart === undefined ? 24 : Number(prefixPart);
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) {
    throw new Error("CIDR prefix must be an integer between 0 and 32.");
  }

  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  const wildcard = (~mask) >>> 0;
  const network = (ipNum & mask) >>> 0;
  const broadcast = (network | wildcard) >>> 0;
  const totalAddresses = Math.pow(2, 32 - prefix);

  let usableHosts = Math.max(0, totalAddresses - 2);
  let firstHost = formatIpv4((network + 1) >>> 0);
  let lastHost = formatIpv4((broadcast - 1) >>> 0);

  if (prefix === 32) {
    usableHosts = 1;
    firstHost = formatIpv4(network);
    lastHost = formatIpv4(network);
  } else if (prefix === 31) {
    usableHosts = 2;
    firstHost = formatIpv4(network);
    lastHost = formatIpv4(broadcast);
  }

  const firstOctet = (ipNum >>> 24) & 255;
  const secondOctet = (ipNum >>> 16) & 255;
  const ipClass =
    firstOctet < 128
      ? "A"
      : firstOctet < 192
        ? "B"
        : firstOctet < 224
          ? "C"
          : firstOctet < 240
            ? "D (Multicast)"
            : "E (Reserved)";

  const isPrivate =
    firstOctet === 10 ||
    (firstOctet === 172 && secondOctet >= 16 && secondOctet <= 31) ||
    (firstOctet === 192 && secondOctet === 168) ||
    (firstOctet === 100 && secondOctet >= 64 && secondOctet <= 127);

  return {
    cidr: `${formatIpv4(network)}/${prefix}`,
    ip: formatIpv4(ipNum),
    prefix,
    netmask: formatIpv4(mask),
    wildcardMask: formatIpv4(wildcard),
    networkAddress: formatIpv4(network),
    broadcastAddress: formatIpv4(broadcast),
    firstHost,
    lastHost,
    totalAddresses,
    usableHosts,
    ipClass,
    isPrivate,
    binaryIp: toBinaryIpv4(ipNum),
    binaryMask: toBinaryIpv4(mask),
  };
}

export function splitCidr(cidr: string, newPrefix: number): SubnetInfo[] {
  const base = analyzeIpv4Cidr(cidr);
  if (newPrefix < base.prefix || newPrefix > 32) {
    throw new Error(`New prefix must be between /${base.prefix} and /32.`);
  }
  const count = Math.pow(2, newPrefix - base.prefix);
  if (count > 256) {
    throw new Error("Split limit is 256 subnets at a time.");
  }
  const baseNet = parseIpv4(base.networkAddress)!;
  const step = Math.pow(2, 32 - newPrefix);
  const results: SubnetInfo[] = [];
  for (let i = 0; i < count; i++) {
    const net = (baseNet + i * step) >>> 0;
    results.push(analyzeIpv4Cidr(`${formatIpv4(net)}/${newPrefix}`));
  }
  return results;
}

export function expandIpv6(address: string): string {
  const clean = address.trim().split("/")[0].toLowerCase();
  if (!clean || !clean.includes(":")) throw new Error("Invalid IPv6 address.");
  const halves = clean.split("::");
  if (halves.length > 2) throw new Error("IPv6 address can only contain one '::'.");

  const left = halves[0] ? halves[0].split(":") : [];
  const right = halves[1] ? halves[1].split(":") : [];
  const missing = 8 - (left.length + right.length);
  if (missing < 0 || (halves.length === 1 && missing !== 0)) {
    throw new Error("Invalid IPv6 group count.");
  }
  const groups = [...left, ...Array(missing).fill("0"), ...right];
  if (groups.length !== 8 || groups.some((g) => !/^[0-9a-f]{1,4}$/.test(g))) {
    throw new Error("Invalid IPv6 hex group.");
  }
  return groups.map((g) => g.padStart(4, "0")).join(":");
}

export function compressIpv6(address: string): string {
  const expanded = expandIpv6(address);
  const groups = expanded.split(":").map((g) => g.replace(/^0+/, "") || "0");

  let bestStart = -1;
  let bestLen = 0;
  let curStart = -1;
  let curLen = 0;

  for (let i = 0; i < 8; i++) {
    if (groups[i] === "0") {
      if (curStart === -1) curStart = i;
      curLen++;
      if (curLen > bestLen) {
        bestStart = curStart;
        bestLen = curLen;
      }
    } else {
      curStart = -1;
      curLen = 0;
    }
  }

  if (bestLen < 2) return groups.join(":");
  const before = groups.slice(0, bestStart).join(":");
  const after = groups.slice(bestStart + bestLen).join(":");
  return `${before}::${after}`;
}
