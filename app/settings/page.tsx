import { SettingsPage } from "@/features/settings/components/settings-page";
import { localizedPageMetadata } from "@/lib/seo/metadata";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedPageMetadata("settings", "/settings");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["settings"]}>
      <SettingsPage />
    </I18nNamespaces>
  );
}
