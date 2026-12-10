import { VideoStudioWorkspace } from "@/features/video-studio/components/video-studio-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";

export const generateMetadata = localizedToolMetadata("extract-video-frames");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="extract-video-frames" />
      <VideoStudioWorkspace initialMode="extract-frames" handoffTarget="extract-video-frames" />
      <ToolContext slug="extract-video-frames" />
    </>
  );
}
