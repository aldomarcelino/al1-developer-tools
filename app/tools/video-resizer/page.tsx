import { VideoStudioWorkspace } from "@/features/video-studio/components/video-studio-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";

export const generateMetadata = localizedToolMetadata("video-resizer");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="video-resizer" />
      <VideoStudioWorkspace initialMode="resize" handoffTarget="video-resizer" />
      <ToolContext slug="video-resizer" />
    </>
  );
}
