import type { Locale } from "../config.ts";
import type english from "./en.json";

export type Dictionary = typeof english;

const loaders = {
  en: () => import("./en.json", { with: { type: "json" } }),
  id: () => import("./id.json", { with: { type: "json" } }),
} satisfies Record<Locale, () => Promise<{ default: Dictionary }>>;

export async function loadDictionary(locale: Locale): Promise<Dictionary> {
  return (await loaders[locale]()).default;
}
