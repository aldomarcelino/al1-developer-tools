import { creator } from "@/config/creator";
import { siteUrl } from "@/config/site";
import { getSupportProviders } from "@/config/support";
import { getRequestLocale } from "@/lib/i18n/request";
import { localizedPageMetadata } from "@/lib/seo/metadata";
import { bugs } from "@/package.json";
import { SupportExperience } from "./support-experience";

export const generateMetadata = localizedPageMetadata("support", "/support");

export default async function SupportPage() {
  const { locale } = await getRequestLocale();

  return (
    <SupportExperience
      providers={getSupportProviders(locale)}
      homeUrl={siteUrl?.href}
      email={creator.email}
      issuesUrl={`${bugs.url}/new`}
    />
  );
}
