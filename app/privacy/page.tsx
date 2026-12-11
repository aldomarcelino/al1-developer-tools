import { LegalPage } from "@/features/legal/components/legal-page";
import { privacyPolicy } from "@/features/legal/data/policies";
import { localizedPageMetadata } from "@/lib/seo/metadata";
import { I18nNamespaces } from "@/lib/i18n/scope";
export const generateMetadata = localizedPageMetadata("privacy", "/privacy");
export default function PrivacyPage() {
  return (
    <I18nNamespaces namespaces={["legal"]}>
      <LegalPage document={privacyPolicy} />
    </I18nNamespaces>
  );
}
