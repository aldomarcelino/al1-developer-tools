import { ColorWorkspace } from "@/features/color-tools/components/color-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("color-tools");

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const color = first(params.color);
  const foreground = first(params.foreground);
  const background = first(params.background);

  return (
    <I18nNamespaces namespaces={["colorTools"]}>
      <ToolStructuredData slug="color-tools" />
      <ColorWorkspace
        key={JSON.stringify([color, foreground, background])}
        initialValue={color}
        initialForeground={foreground}
        initialBackground={background}
      />
      <ToolContext slug="color-tools" />
    </I18nNamespaces>
  );
}
