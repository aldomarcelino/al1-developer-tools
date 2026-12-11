import { HomePage } from "@/features/home/components/home-page";
import { localizedPageMetadata } from "@/lib/seo/metadata";
import { I18nNamespaces } from "@/lib/i18n/scope";
export const generateMetadata = localizedPageMetadata("home", "/");
export default function Page() {
  return (
    <I18nNamespaces namespaces={["home"]}>
      <HomePage />
    </I18nNamespaces>
  );
}
