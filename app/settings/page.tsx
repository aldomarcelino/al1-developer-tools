import { SettingsPage } from "@/features/settings/components/settings-page";
import { localizedPageMetadata } from "@/lib/seo/metadata";

export const generateMetadata = localizedPageMetadata("settings", "/settings");

export default function Page() {
  return <SettingsPage />;
}
