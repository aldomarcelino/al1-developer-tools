import { VideoStudioWorkspace } from "@/features/video-studio/components/video-studio-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";

export const generateMetadata = localizedToolMetadata("video-watermark");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="video-watermark" />
      <VideoStudioWorkspace initialMode="watermark" handoffTarget="video-watermark" />
      <ToolContext slug="video-watermark" />
    </>
  );
}
