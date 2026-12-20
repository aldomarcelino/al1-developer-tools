export interface PermissionSet {
  read: boolean;
  write: boolean;
  execute: boolean;
}

export interface ChmodState {
  owner: PermissionSet;
  group: PermissionSet;
  others: PermissionSet;
  setuid: boolean;
  setgid: boolean;
  sticky: boolean;
}

function tripletToDigit(p: PermissionSet): number {
  return (p.read ? 4 : 0) + (p.write ? 2 : 0) + (p.execute ? 1 : 0);
}

function digitToTriplet(d: number): PermissionSet {
  return {
    read: (d & 4) !== 0,
    write: (d & 2) !== 0,
    execute: (d & 1) !== 0,
  };
}

export function chmodToOctal(state: ChmodState): string {
  const special =
    (state.setuid ? 4 : 0) + (state.setgid ? 2 : 0) + (state.sticky ? 1 : 0);
  const base = `${tripletToDigit(state.owner)}${tripletToDigit(state.group)}${tripletToDigit(state.others)}`;
  return special > 0 ? `${special}${base}` : base;
}

export function chmodToSymbolic(state: ChmodState): string {
  const fmt = (
    p: PermissionSet,
    specialBit: boolean,
    charLower: string,
    charUpper: string
  ) => {
    const r = p.read ? "r" : "-";
    const w = p.write ? "w" : "-";
    const x = specialBit ? (p.execute ? charLower : charUpper) : p.execute ? "x" : "-";
    return `${r}${w}${x}`;
  };
  return (
    fmt(state.owner, state.setuid, "s", "S") +
    fmt(state.group, state.setgid, "s", "S") +
    fmt(state.others, state.sticky, "t", "T")
  );
}

export function octalToChmod(raw: string): ChmodState | null {
  const cleaned = raw.trim();
  if (!/^[0-7]{3,4}$/.test(cleaned)) return null;
  const padded = cleaned.length === 3 ? `0${cleaned}` : cleaned;
  const special = Number(padded[0]);
  return {
    setuid: (special & 4) !== 0,
    setgid: (special & 2) !== 0,
    sticky: (special & 1) !== 0,
    owner: digitToTriplet(Number(padded[1])),
    group: digitToTriplet(Number(padded[2])),
    others: digitToTriplet(Number(padded[3])),
  };
}

export function applyUmask(
  umaskOctal: string
): { fileOctal: string; dirOctal: string } | null {
  const parsed = octalToChmod(umaskOctal);
  if (!parsed) return null;
  const mask = parseInt(umaskOctal.trim().slice(-3), 8);
  const fileMode = 0o666 & ~mask;
  const dirMode = 0o777 & ~mask;
  return {
    fileOctal: fileMode.toString(8).padStart(3, "0"),
    dirOctal: dirMode.toString(8).padStart(3, "0"),
  };
}
