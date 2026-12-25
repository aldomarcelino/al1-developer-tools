import { creator } from "@/config/creator";
import { siteUrl } from "@/config/site";
import { getSupportProviders } from "@/config/support";
import { WebPageStructuredData } from "@/components/cummon/structured-data";
import { getLocalizedMetadata } from "@/lib/i18n/metadata";
import { localizedPageMetadata } from "@/lib/seo/metadata";
import { SupportExperience } from "./support-experience";

export const generateMetadata = localizedPageMetadata("support", "/support");

export default async function SupportPage() {
  const { locale, title, description } = await getLocalizedMetadata("support");

  return (
    <>
      <WebPageStructuredData path="/support" name={title} description={description} />
      <SupportExperience
        providers={getSupportProviders(locale)}
        homeUrl={siteUrl?.href}
        email={creator.email}
      />
    </>
  );
}
