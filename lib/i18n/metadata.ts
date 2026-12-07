import type { Dictionary } from "./dictionaries";
import { getRequestMessages } from "./request";

export type MetadataNamespace = keyof Dictionary["metadata"];

export async function getLocalizedMetadata(namespace: MetadataNamespace) {
  const { locale, messages } = await getRequestMessages();
  return { ...messages.metadata[namespace], locale };
}
