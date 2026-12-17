import { Suspense } from "react";
import { DiffWorkspace } from "@/features/diff-viewer/components/diff-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("diff-viewer");
export default function Page() {
  return (
    <I18nNamespaces namespaces={["diffViewer"]}>
      <ToolStructuredData slug="diff-viewer" />
      <Suspense>
        <DiffWorkspace />
      </Suspense>
      <ToolContext slug="diff-viewer" />
    </I18nNamespaces>
  );
}
