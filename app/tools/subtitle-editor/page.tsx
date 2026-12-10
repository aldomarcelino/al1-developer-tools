import { VideoStudioWorkspace } from "@/features/video-studio/components/video-studio-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";

export const generateMetadata = localizedToolMetadata("subtitle-editor");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="subtitle-editor" />
      <VideoStudioWorkspace initialMode="subtitles" handoffTarget="subtitle-editor" />
      <ToolContext slug="subtitle-editor" />
    </>
  );
}
