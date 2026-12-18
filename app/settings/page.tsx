import { SettingsPage } from "@/features/settings/components/settings-page";
import { localizedPageMetadata } from "@/lib/seo/metadata";
import { I18nNamespaces } from "@/lib/i18n/scope";
import { analyticsMeasurementId } from "@/config/analytics";

export const generateMetadata = localizedPageMetadata("settings", "/settings", false);

export default function Page() {
  return (
    <I18nNamespaces namespaces={["settings"]}>
      <SettingsPage analyticsAvailable={Boolean(analyticsMeasurementId)} />
    </I18nNamespaces>
  );
}
