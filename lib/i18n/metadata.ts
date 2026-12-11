import { loadNamespace, type Dictionary } from "./dictionaries";
import { getRequestLocale } from "./request";

export type MetadataNamespace = keyof Dictionary["metadata"];

export async function getLocalizedMetadata(namespace: MetadataNamespace) {
  const { locale } = await getRequestLocale();
  const metadata = await loadNamespace(locale, "metadata");
  return { ...metadata[namespace], locale };
}
