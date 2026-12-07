export const campaignFields = [
  "source",
  "medium",
  "campaign",
  "content",
  "term",
] as const;
export type CampaignFields = Record<(typeof campaignFields)[number], string>;

export function parseCampaignDestination(destination: string) {
  try {
    const url = new URL(destination.trim());
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password)
      return null;
    return url;
  } catch {
    return null;
  }
}

export function buildCampaignUrl(
  destination: URL | null,
  campaign: CampaignFields
): string {
  if (!destination) return "";
  const url = new URL(destination);
  for (const field of campaignFields) {
    const value = campaign[field].trim();
    if (value) url.searchParams.set(`utm_${field}`, value);
  }
  const requiredFields = ["utm_source", "utm_medium", "utm_campaign"];
  return requiredFields.every((field) => url.searchParams.get(field)?.trim())
    ? url.href
    : "";
}
