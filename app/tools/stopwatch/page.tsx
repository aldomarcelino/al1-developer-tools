import { StopwatchWorkspace } from "@/features/time-tools/stopwatch/stopwatch-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";

export const generateMetadata = localizedToolMetadata("stopwatch");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="stopwatch" />
      <StopwatchWorkspace />
      <ToolContext slug="stopwatch" />
    </>
  );
}
