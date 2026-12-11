import { AboutPage } from "@/features/about/components/about-page";
import { AboutStructuredData } from "@/components/cummon/structured-data";
import { localizedPageMetadata } from "@/lib/seo/metadata";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedPageMetadata("about", "/about");
export default function Page() {
  return (
    <I18nNamespaces namespaces={["about"]}>
      <AboutStructuredData />
      <AboutPage />
    </I18nNamespaces>
  );
}
