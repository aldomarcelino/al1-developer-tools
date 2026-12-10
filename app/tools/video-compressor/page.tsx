import { VideoStudioWorkspace } from "@/features/video-studio/components/video-studio-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";

export const generateMetadata = localizedToolMetadata("video-compressor");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="video-compressor" />
      <VideoStudioWorkspace initialMode="compress" handoffTarget="video-compressor" />
      <ToolContext slug="video-compressor" />
    </>
  );
}
