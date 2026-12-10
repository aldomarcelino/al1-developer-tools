import { VideoStudioWorkspace } from "@/features/video-studio/components/video-studio-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";

export const generateMetadata = localizedToolMetadata("video-speed-controller");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="video-speed-controller" />
      <VideoStudioWorkspace initialMode="speed" handoffTarget="video-speed-controller" />
      <ToolContext slug="video-speed-controller" />
    </>
  );
}
