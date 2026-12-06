import { SettingsPage } from "@/features/settings/components/settings-page";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata = pageMetadata(
  "Settings",
  "Manage theme, local storage, recent tools, and browser-only preferences for Ramupod.",
  "/settings"
);

export default function Page() {
  return <SettingsPage />;
}
