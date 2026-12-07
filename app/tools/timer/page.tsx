import { CountdownWorkspace } from "@/features/time-tools/timer/countdown-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";

export const generateMetadata = localizedToolMetadata("timer");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="timer" />
      <CountdownWorkspace />
      <ToolContext slug="timer" />
    </>
  );
}
