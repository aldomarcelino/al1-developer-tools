import { LegalPage } from "@/features/legal/components/legal-page";
import { termsOfUse } from "@/features/legal/data/policies";
import { localizedPageMetadata } from "@/lib/seo/metadata";
import { I18nNamespaces } from "@/lib/i18n/scope";
export const generateMetadata = localizedPageMetadata("terms", "/terms");
export default function TermsPage() {
  return (
    <I18nNamespaces namespaces={["legal"]}>
      <LegalPage document={termsOfUse} />
    </I18nNamespaces>
  );
}
