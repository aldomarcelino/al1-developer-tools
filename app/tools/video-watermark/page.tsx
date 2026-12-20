import { VideoStudioWorkspace } from "@/features/video-studio/components/video-studio-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("video-watermark");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["settings", "videoStudio"]}>
      <ToolStructuredData slug="video-watermark" />
      <VideoStudioWorkspace initialMode="watermark" handoffTarget="video-watermark" />
      <ToolContext slug="video-watermark" />
    </I18nNamespaces>
  );
}
