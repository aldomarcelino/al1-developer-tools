import { LegalPage } from "@/features/legal/components/legal-page";
import { privacyPolicy } from "@/features/legal/data/policies";
import { localizedPageMetadata } from "@/lib/seo/metadata";
export const generateMetadata = localizedPageMetadata("privacy", "/privacy");
export default function PrivacyPage() {
  return <LegalPage document={privacyPolicy} />;
}
