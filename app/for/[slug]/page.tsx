import { notFound } from "next/navigation";
import { audienceToolkits, findAudienceToolkit } from "@/config/audiences";
import { AudiencePage } from "@/features/home/components/audience-page";
import { pageMetadata } from "@/lib/seo/metadata";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return audienceToolkits.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props) {
  const audience = findAudienceToolkit((await params).slug);
  if (!audience) notFound();
  return pageMetadata(audience.name, audience.metaDescription, `/for/${audience.slug}`);
}

export default async function Page({ params }: Props) {
  const audience = findAudienceToolkit((await params).slug);
  if (!audience) notFound();
  return <AudiencePage audience={audience} />;
}
