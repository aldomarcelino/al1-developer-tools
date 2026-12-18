import type { Locale } from "../lib/i18n/config.ts";

const defaultDestinations = {
  qris: "/payments/ramupod-qris.jpeg",
  trakteer: "https://trakteer.id/aldo_marcelino_lubis/gift",
  buymeacoffee: "https://buymeacoffee.com/aldomarcelino",
} as const;

const providers = {
  qris: {
    name: "QRIS",
    kind: "static-qr",
    logo: "/brand/payments/qris.png",
    priority: { id: 0, en: 1 },
  },
  trakteer: {
    name: "Trakteer",
    kind: "external",
    logo: "/brand/payments/trakteer.png",
    priority: { id: 1, en: 2 },
  },
  buymeacoffee: {
    name: "Buy Me a Coffee",
    kind: "external",
    logo: "/brand/payments/buymeacoffee.png",
    priority: { id: 2, en: 0 },
  },
} as const;

export type SupportProviderId = keyof typeof providers;
export type SupportProvider = {
  id: SupportProviderId;
  name: string;
  kind: "static-qr" | "external";
  logo: string;
  destination?: string;
  merchantName?: string;
};

export function orderSupportProviders(
  list: readonly SupportProvider[],
  locale: Locale
): SupportProvider[] {
  return [...list].sort(
    (left, right) =>
      providers[left.id].priority[locale] - providers[right.id].priority[locale]
  );
}

function externalUrl(value: string | undefined, hosts: string[], path: RegExp) {
  try {
    const url = new URL(value?.trim() ?? "");
    if (
      url.protocol !== "https:" ||
      !hosts.includes(url.hostname) ||
      url.port ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      !path.test(url.pathname)
    )
      return undefined;
    return url.href;
  } catch {
    return undefined;
  }
}

export function getSupportProviders(locale: Locale): SupportProvider[] {
  const qris = (process.env.SUPPORT_QRIS_IMAGE ?? defaultDestinations.qris).trim();
  const destinations = {
    qris: /^\/payments\/[a-z0-9_-]+\.(png|jpe?g|webp)$/i.test(qris) ? qris : undefined,
    trakteer: externalUrl(
      process.env.TRAKTEER_SUPPORT_URL ?? defaultDestinations.trakteer,
      ["trakteer.id", "www.trakteer.id"],
      /^\/[a-z0-9][a-z0-9._-]*(?:\/(?:tip|gift))?\/?$/i
    ),
    buymeacoffee: externalUrl(
      process.env.SUPPORT_BUY_ME_A_COFFEE_URL ?? defaultDestinations.buymeacoffee,
      ["buymeacoffee.com", "www.buymeacoffee.com"],
      /^\/[a-z0-9][a-z0-9_-]*\/?$/i
    ),
  };
  const placeholders =
    process.env.INDEX_SITE !== "true" &&
    (process.env.SUPPORT_PREVIEW_PLACEHOLDERS === "true" ||
      (process.env.NODE_ENV === "development" &&
        process.env.SUPPORT_PREVIEW_PLACEHOLDERS !== "false"));
  const merchantName = process.env.SUPPORT_QRIS_MERCHANT_NAME?.trim().slice(0, 100);

  return (Object.keys(providers) as SupportProviderId[])
    .filter((id) => destinations[id] || placeholders)
    .sort(
      (left, right) =>
        providers[left].priority[locale] - providers[right].priority[locale]
    )
    .map((id) => ({
      id,
      name: providers[id].name,
      kind: providers[id].kind,
      logo: providers[id].logo,
      destination: destinations[id],
      ...(id === "qris" && destinations.qris && merchantName ? { merchantName } : {}),
    }));
}
