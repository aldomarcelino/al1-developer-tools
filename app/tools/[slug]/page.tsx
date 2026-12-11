import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { pageMetadata } from "@/lib/seo/metadata";
import { getLocalizedMetadata } from "@/lib/i18n/metadata";
import { toolCopy, tools } from "@/config/tools";
import { WebhookComingSoon } from "@/features/webhook-inspector/components/webhook-coming-soon";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const dynamicParams = false;
export function generateStaticParams() {
  return tools.filter((tool) => tool.status === "planned").map(({ slug }) => ({ slug }));
}
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const tool = tools.find((tool) => tool.slug === slug && tool.status === "planned");
  if (!tool) return {};
  const { title, description, locale } = await getLocalizedMetadata("comingSoon");
  return pageMetadata(
    title.replace("{tool}", toolCopy(tool, locale).name),
    description,
    `/tools/${slug}`,
    locale,
    false
  );
}
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (slug !== "webhook-inspector") notFound();
  return (
    <I18nNamespaces namespaces={["webhookPreview"]}>
      <WebhookComingSoon />
    </I18nNamespaces>
  );
}
