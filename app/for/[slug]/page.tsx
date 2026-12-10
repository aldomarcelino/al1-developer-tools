import { notFound } from "next/navigation";
import { audienceToolkits, findAudienceToolkit } from "@/config/audiences";
import { AudiencePage } from "@/features/home/components/audience-page";
import { CreatorsToolkitPage } from "@/features/home/components/creators-toolkit-page";
import { DevelopersToolkitPage } from "@/features/home/components/developers-toolkit-page";
import { JobSeekersToolkitPage } from "@/features/home/components/job-seekers-toolkit-page";
import { StudentToolkitPage } from "@/features/home/components/student-toolkit-page";
import { getRequestLocale } from "@/lib/i18n/request";
import { loadDictionary } from "@/lib/i18n/dictionaries";
import { applyAudienceCopy } from "@/features/home/lib/audience-mapper";
import { pageMetadata } from "@/lib/seo/metadata";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return audienceToolkits.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props) {
  const audience = findAudienceToolkit((await params).slug);
  if (!audience) notFound();
  const { locale } = await getRequestLocale();
  const dict = await loadDictionary(locale);
  const copy = applyAudienceCopy(audience, dict.home.audiences);
  const description = locale === "id" ? copy.description : audience.metaDescription;
  return pageMetadata(copy.name, description, `/for/${audience.slug}`, locale);
}

export default async function Page({ params }: Props) {
  const audience = findAudienceToolkit((await params).slug);
  if (!audience) notFound();
  if (audience.slug === "students") {
    const { locale } = await getRequestLocale();
    const dict = await loadDictionary(locale);
    return <StudentToolkitPage audience={audience} locale={locale} audiences={dict.home.audiences} />;
  }
  if (audience.slug === "job-seekers") {
    const { locale } = await getRequestLocale();
    const dict = await loadDictionary(locale);
    return <JobSeekersToolkitPage audience={audience} locale={locale} audiences={dict.home.audiences} />;
  }
  if (audience.slug === "creators") {
    const { locale } = await getRequestLocale();
    const dict = await loadDictionary(locale);
    return <CreatorsToolkitPage audience={audience} locale={locale} audiences={dict.home.audiences} />;
  }
  if (audience.slug === "developers") {
    const { locale } = await getRequestLocale();
    const dict = await loadDictionary(locale);
    return <DevelopersToolkitPage audience={audience} locale={locale} audiences={dict.home.audiences} />;
  }
  return <AudiencePage audience={audience} />;
}
