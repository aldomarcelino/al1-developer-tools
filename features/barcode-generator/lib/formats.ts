export type BarcodeFormatId =
  | "code128"
  | "code39"
  | "code93"
  | "ean13"
  | "ean8"
  | "upca"
  | "upce"
  | "itf14"
  | "interleaved2of5"
  | "msi"
  | "rationalizedCodabar";

export type BarcodeCategory = "general" | "retail" | "inventory" | "logistics";

export interface BarcodeFormatSpec {
  id: BarcodeFormatId;
  bcid: string;
  name: string;
  shortName: string;
  category: BarcodeCategory;
  description: string;
  useCase: string;
  supportedChars: string;
  lengthRule: string;
  checksumInfo: string;
  example: string;
  placeholder: string;
  numericOnly: boolean;
  gs1Notice: boolean;
  defaultTextPosition: "bottom" | "top";
  supportsTextPosition: boolean;
}

export const BARCODE_CATEGORY_LABELS: Record<BarcodeCategory, string> = {
  general: "General-Purpose",
  retail: "Retail (POS)",
  inventory: "Inventory & Warehouse",
  logistics: "Logistics & Shipping",
};

export const BARCODE_FORMATS: readonly BarcodeFormatSpec[] = [
  {
    id: "code128",
    bcid: "code128",
    name: "CODE 128",
    shortName: "CODE 128",
    category: "general",
    description: "High-density alphanumeric barcode supporting all 128 ASCII characters.",
    useCase: "Shipping labels, SKUs, serial numbers, internal tracking, and asset tags.",
    supportedChars: "Full ASCII (letters, numbers, symbols, spaces)",
    lengthRule: "Variable length (1 to 80 characters recommended)",
    checksumInfo: "Automatic internal Mod 103 check digit",
    example: "RAMUPOD-2026",
    placeholder: "e.g. SKU-10492 or RAMUPOD-2026",
    numericOnly: false,
    gs1Notice: false,
    defaultTextPosition: "bottom",
    supportsTextPosition: true,
  },
  {
    id: "code39",
    bcid: "code39",
    name: "CODE 39",
    shortName: "CODE 39",
    category: "inventory",
    description:
      "Classic alphanumeric barcode widely supported by legacy industrial scanners.",
    useCase: "Warehouse bins, automotive parts, military/government IDs, and badges.",
    supportedChars: "Uppercase A-Z, digits 0-9, space, and - . $ / + %",
    lengthRule: "Variable length (1 to 50 characters recommended)",
    checksumInfo: "Self-checking; optional Mod 43 check digit",
    example: "INV-0042",
    placeholder: "e.g. INV-0042 (uppercase only)",
    numericOnly: false,
    gs1Notice: false,
    defaultTextPosition: "bottom",
    supportsTextPosition: true,
  },
  {
    id: "code93",
    bcid: "code93",
    name: "CODE 93",
    shortName: "CODE 93",
    category: "general",
    description:
      "Compact, higher-security successor to CODE 39 with dual check characters.",
    useCase: "Logistics, electronics labeling, healthcare, and compact asset tags.",
    supportedChars: "Full ASCII (letters, numbers, symbols, spaces)",
    lengthRule: "Variable length (1 to 60 characters recommended)",
    checksumInfo: "Automatic dual Mod 47 (C and K) check digits",
    example: "LOG-9301",
    placeholder: "e.g. LOG-9301",
    numericOnly: false,
    gs1Notice: false,
    defaultTextPosition: "bottom",
    supportsTextPosition: true,
  },
  {
    id: "ean13",
    bcid: "ean13",
    name: "EAN-13",
    shortName: "EAN-13",
    category: "retail",
    description: "International 13-digit retail product barcode standard used worldwide.",
    useCase: "Retail store products, grocery items, books (ISBN), and e-commerce.",
    supportedChars: "Digits 0-9 only",
    lengthRule: "12 digits (auto check digit) or 13 digits (with check digit)",
    checksumInfo: "Required GS1 Mod 10 check digit (auto-calculated from 12 digits)",
    example: "5901234123457",
    placeholder: "12 or 13 digits, e.g. 5901234123457",
    numericOnly: true,
    gs1Notice: true,
    defaultTextPosition: "bottom",
    supportsTextPosition: false,
  },
  {
    id: "ean8",
    bcid: "ean8",
    name: "EAN-8",
    shortName: "EAN-8",
    category: "retail",
    description: "Compact 8-digit version of EAN-13 designed for small retail packaging.",
    useCase: "Cosmetics, stationery, candy, and small consumer goods.",
    supportedChars: "Digits 0-9 only",
    lengthRule: "7 digits (auto check digit) or 8 digits (with check digit)",
    checksumInfo: "Required GS1 Mod 10 check digit (auto-calculated from 7 digits)",
    example: "96385074",
    placeholder: "7 or 8 digits, e.g. 96385074",
    numericOnly: true,
    gs1Notice: true,
    defaultTextPosition: "bottom",
    supportsTextPosition: false,
  },
  {
    id: "upca",
    bcid: "upca",
    name: "UPC-A",
    shortName: "UPC-A",
    category: "retail",
    description: "Standard 12-digit retail barcode used primarily in North America.",
    useCase: "US & Canadian retail products, supermarkets, and point-of-sale checkout.",
    supportedChars: "Digits 0-9 only",
    lengthRule: "11 digits (auto check digit) or 12 digits (with check digit)",
    checksumInfo: "Required GS1 Mod 10 check digit (auto-calculated from 11 digits)",
    example: "036000291452",
    placeholder: "11 or 12 digits, e.g. 036000291452",
    numericOnly: true,
    gs1Notice: true,
    defaultTextPosition: "bottom",
    supportsTextPosition: false,
  },
  {
    id: "upce",
    bcid: "upce",
    name: "UPC-E",
    shortName: "UPC-E",
    category: "retail",
    description:
      "Zero-suppressed 8-digit UPC barcode for small North American retail packages.",
    useCase: "Small retail items where a full 12-digit UPC-A does not fit.",
    supportedChars: "Digits 0-9 only (number system 0 or 1)",
    lengthRule: "6, 7, or 8 digits (8th digit is check digit)",
    checksumInfo: "Required GS1 Mod 10 check digit derived from expanded UPC-A",
    example: "01234565",
    placeholder: "6-8 digits, e.g. 01234565",
    numericOnly: true,
    gs1Notice: true,
    defaultTextPosition: "bottom",
    supportsTextPosition: false,
  },
  {
    id: "itf14",
    bcid: "itf14",
    name: "ITF-14",
    shortName: "ITF-14",
    category: "logistics",
    description: "14-digit GS1 carton and pallet barcode with heavy bearer bars.",
    useCase: "Outer shipping cartons, corrugated boxes, and wholesale pallets.",
    supportedChars: "Digits 0-9 only",
    lengthRule: "13 digits (auto check digit) or 14 digits (with check digit)",
    checksumInfo: "Required GS1 Mod 10 check digit (auto-calculated from 13 digits)",
    example: "10012345678902",
    placeholder: "13 or 14 digits, e.g. 10012345678902",
    numericOnly: true,
    gs1Notice: true,
    defaultTextPosition: "bottom",
    supportsTextPosition: true,
  },
  {
    id: "interleaved2of5",
    bcid: "interleaved2of5",
    name: "ITF (Interleaved 2 of 5)",
    shortName: "ITF",
    category: "logistics",
    description: "High-density numeric-only barcode encoding pairs of digits.",
    useCase: "Warehouse inventory, film canisters, and industrial packaging.",
    supportedChars: "Digits 0-9 only",
    lengthRule: "Even number of digits (minimum 2 digits)",
    checksumInfo: "No mandatory check digit (optional Mod 10)",
    example: "12345678",
    placeholder: "Even number of digits, e.g. 12345678",
    numericOnly: true,
    gs1Notice: false,
    defaultTextPosition: "bottom",
    supportsTextPosition: true,
  },
  {
    id: "msi",
    bcid: "msi",
    name: "MSI Plessey",
    shortName: "MSI",
    category: "inventory",
    description:
      "Numeric-only barcode commonly used on warehouse shelves and storage bins.",
    useCase: "Retail shelf labels, supermarket pricing tags, and inventory bins.",
    supportedChars: "Digits 0-9 only",
    lengthRule: "Variable length (1 to 32 digits)",
    checksumInfo: "Automatic Mod 10 check digit",
    example: "1234567",
    placeholder: "Digits only, e.g. 1234567",
    numericOnly: true,
    gs1Notice: false,
    defaultTextPosition: "bottom",
    supportsTextPosition: true,
  },
  {
    id: "rationalizedCodabar",
    bcid: "rationalizedCodabar",
    name: "Codabar",
    shortName: "Codabar",
    category: "logistics",
    description: "Self-checking numeric barcode with A-D start/stop characters.",
    useCase: "Blood banks, medical labs, libraries, and airbill/parcel tracking.",
    supportedChars: "Digits 0-9, symbols - $ : / . + and start/stop A-D",
    lengthRule: "Variable length (optional A-D start and stop letters)",
    checksumInfo: "No mandatory check digit",
    example: "A123456B",
    placeholder: "e.g. A123456B or 123456",
    numericOnly: false,
    gs1Notice: false,
    defaultTextPosition: "bottom",
    supportsTextPosition: true,
  },
] as const;

export const FORMAT_MAP: Record<BarcodeFormatId, BarcodeFormatSpec> = Object.fromEntries(
  BARCODE_FORMATS.map((f) => [f.id, f])
) as Record<BarcodeFormatId, BarcodeFormatSpec>;

export function getBarcodeFormat(id: BarcodeFormatId): BarcodeFormatSpec {
  return FORMAT_MAP[id] ?? BARCODE_FORMATS[0];
}

export function generateSampleForFormat(id: BarcodeFormatId): string {
  const randDigits = (len: number) =>
    Array.from({ length: len }, () => Math.floor(Math.random() * 10)).join("");

  switch (id) {
    case "code128":
      return `SKU-${randDigits(5)}`;
    case "code39":
      return `ITEM-${randDigits(4)}`;
    case "code93":
      return `LOG-${randDigits(4)}`;
    case "ean13": {
      const base = `590${randDigits(9)}`;
      return base + computeGs1CheckDigit(base);
    }
    case "ean8": {
      const base = `963${randDigits(4)}`;
      return base + computeGs1CheckDigit(base);
    }
    case "upca": {
      const base = `0${randDigits(10)}`;
      return base + computeGs1CheckDigit(base);
    }
    case "upce": {
      const middle = randDigits(6);
      const expanded = expandUpcE(`0${middle}`);
      const check = expanded ? computeGs1CheckDigit(expanded) : "0";
      return `0${middle}${check}`;
    }
    case "itf14": {
      const base = `1${randDigits(12)}`;
      return base + computeGs1CheckDigit(base);
    }
    case "interleaved2of5":
      return randDigits(8);
    case "msi":
      return randDigits(7);
    case "rationalizedCodabar":
      return `A${randDigits(6)}B`;
  }
}

/**
 * Computes GS1 Mod-10 check digit for EAN-13 (12 digits), EAN-8 (7 digits),
 * UPC-A (11 digits), and ITF-14 (13 digits).
 */
export function computeGs1CheckDigit(digits: string): string {
  let sum = 0;
  // GS1 weights alternate 3, 1 from right to left (position 1 from right has weight 3).
  for (let i = 0; i < digits.length; i++) {
    const d = Number(digits[digits.length - 1 - i]);
    sum += d * (i % 2 === 0 ? 3 : 1);
  }
  return String((10 - (sum % 10)) % 10);
}

/**
 * Expands a 7-digit UPC-E (number system 0 or 1 + 6 digits) into an 11-digit UPC-A base.
 */
export function expandUpcE(sevenDigits: string): string | null {
  if (!/^[01]\d{6}$/.test(sevenDigits)) return null;
  const ns = sevenDigits[0];
  const d1 = sevenDigits[1];
  const d2 = sevenDigits[2];
  const d3 = sevenDigits[3];
  const d4 = sevenDigits[4];
  const d5 = sevenDigits[5];
  const d6 = sevenDigits[6];

  if (d6 === "0" || d6 === "1" || d6 === "2") {
    return `${ns}${d1}${d2}${d6}0000${d3}${d4}${d5}`;
  }
  if (d6 === "3") {
    return `${ns}${d1}${d2}${d3}00000${d4}${d5}`;
  }
  if (d6 === "4") {
    return `${ns}${d1}${d2}${d3}${d4}00000${d5}`;
  }
  return `${ns}${d1}${d2}${d3}${d4}${d5}0000${d6}`;
}
