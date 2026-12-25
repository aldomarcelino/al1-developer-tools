import { notFound } from "next/navigation";
import { audienceToolkits, findAudienceToolkit } from "@/config/audiences";
import { AudiencePage } from "@/features/home/components/audience-page";
import { CreatorsToolkitPage } from "@/features/home/components/creators-toolkit-page";
import { DevelopersToolkitPage } from "@/features/home/components/developers-toolkit-page";
import { JobSeekersToolkitPage } from "@/features/home/components/job-seekers-toolkit-page";
import { StudentToolkitPage } from "@/features/home/components/student-toolkit-page";
import { AudienceStructuredData } from "@/components/cummon/structured-data";
import { getRequestLocale } from "@/lib/i18n/request";
import { loadNamespace } from "@/lib/i18n/dictionaries";
import { I18nNamespaces } from "@/lib/i18n/scope";
import { applyAudienceCopy } from "@/features/home/lib/audience-mapper";
import { pageMetadata } from "@/lib/seo/metadata";
import { getAudienceSocialPreview } from "@/lib/seo/tool-social-previews";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return audienceToolkits.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props) {
  const audience = findAudienceToolkit((await params).slug);
  if (!audience) notFound();
  const { locale } = await getRequestLocale();
  const home = await loadNamespace(locale, "home");
  const copy = applyAudienceCopy(audience, home.audiences);
  const description = locale === "id" ? copy.description : audience.metaDescription;
  return pageMetadata(
    copy.name,
    description,
    `/for/${audience.slug}`,
    locale,
    true,
    getAudienceSocialPreview(audience.slug, locale)
  );
}

export default async function Page({ params }: Props) {
  const audience = findAudienceToolkit((await params).slug);
  if (!audience) notFound();
  const { locale } = await getRequestLocale();
  const home = await loadNamespace(locale, "home");
  const copy = applyAudienceCopy(audience, home.audiences);
  const description = locale === "id" ? copy.description : audience.metaDescription;
  const structuredData = (
    <AudienceStructuredData
      audience={audience}
      name={copy.name}
      description={description}
    />
  );
  if (audience.slug === "students") {
    return (
      <>
        {structuredData}
        <StudentToolkitPage
          audience={audience}
          locale={locale}
          audiences={home.audiences}
        />
      </>
    );
  }
  if (audience.slug === "job-seekers") {
    return (
      <>
        {structuredData}
        <JobSeekersToolkitPage
          audience={audience}
          locale={locale}
          audiences={home.audiences}
        />
      </>
    );
  }
  if (audience.slug === "creators") {
    return (
      <>
        {structuredData}
        <CreatorsToolkitPage
          audience={audience}
          locale={locale}
          audiences={home.audiences}
        />
      </>
    );
  }
  if (audience.slug === "developers") {
    return (
      <>
        {structuredData}
        <DevelopersToolkitPage
          audience={audience}
          locale={locale}
          audiences={home.audiences}
        />
      </>
    );
  }
  return (
    <I18nNamespaces namespaces={["home"]}>
      {structuredData}
      <AudiencePage audience={audience} />
    </I18nNamespaces>
  );
}
