import { VideoStudioWorkspace } from "@/features/video-studio/components/video-studio-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";

export const generateMetadata = localizedToolMetadata("video-converter");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="video-converter" />
      <VideoStudioWorkspace initialMode="convert" handoffTarget="video-converter" />
      <ToolContext slug="video-converter" />
    </>
  );
}
