import { LegalPage } from "@/features/legal/components/legal-page";
import { termsOfUse } from "@/features/legal/data/policies";
import { localizedPageMetadata } from "@/lib/seo/metadata";
export const generateMetadata = localizedPageMetadata("terms", "/terms");
export default function TermsPage() {
  return <LegalPage document={termsOfUse} />;
}
