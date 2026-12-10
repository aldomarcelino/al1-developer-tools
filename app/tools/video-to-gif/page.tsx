import { VideoStudioWorkspace } from "@/features/video-studio/components/video-studio-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";

export const generateMetadata = localizedToolMetadata("video-to-gif");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="video-to-gif" />
      <VideoStudioWorkspace initialMode="gif" handoffTarget="video-to-gif" />
      <ToolContext slug="video-to-gif" />
    </>
  );
}
