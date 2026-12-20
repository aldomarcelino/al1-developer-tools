import type { Metadata } from "next";
import { VideoRuntime } from "@/features/video-studio/components/video-runtime";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function Page() {
  return (
    <I18nNamespaces namespaces={["settings", "videoStudio"]}>
      <VideoRuntime />
    </I18nNamespaces>
  );
}
