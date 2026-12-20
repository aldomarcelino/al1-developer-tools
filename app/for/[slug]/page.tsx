import { notFound } from "next/navigation";
import { audienceToolkits, findAudienceToolkit } from "@/config/audiences";
import { AudiencePage } from "@/features/home/components/audience-page";
import { CreatorsToolkitPage } from "@/features/home/components/creators-toolkit-page";
import { DevelopersToolkitPage } from "@/features/home/components/developers-toolkit-page";
import { JobSeekersToolkitPage } from "@/features/home/components/job-seekers-toolkit-page";
import { StudentToolkitPage } from "@/features/home/components/student-toolkit-page";
import { getRequestLocale } from "@/lib/i18n/request";
import { loadNamespace } from "@/lib/i18n/dictionaries";
import { I18nNamespaces } from "@/lib/i18n/scope";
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
  const home = await loadNamespace(locale, "home");
  const copy = applyAudienceCopy(audience, home.audiences);
  const description = locale === "id" ? copy.description : audience.metaDescription;
  return pageMetadata(copy.name, description, `/for/${audience.slug}`, locale);
}

export default async function Page({ params }: Props) {
  const audience = findAudienceToolkit((await params).slug);
  if (!audience) notFound();
  if (audience.slug === "students") {
    const { locale } = await getRequestLocale();
    const home = await loadNamespace(locale, "home");
    return (
      <StudentToolkitPage
        audience={audience}
        locale={locale}
        audiences={home.audiences}
      />
    );
  }
  if (audience.slug === "job-seekers") {
    const { locale } = await getRequestLocale();
    const home = await loadNamespace(locale, "home");
    return (
      <JobSeekersToolkitPage
        audience={audience}
        locale={locale}
        audiences={home.audiences}
      />
    );
  }
  if (audience.slug === "creators") {
    const { locale } = await getRequestLocale();
    const home = await loadNamespace(locale, "home");
    return (
      <CreatorsToolkitPage
        audience={audience}
        locale={locale}
        audiences={home.audiences}
      />
    );
  }
  if (audience.slug === "developers") {
    const { locale } = await getRequestLocale();
    const home = await loadNamespace(locale, "home");
    return (
      <DevelopersToolkitPage
        audience={audience}
        locale={locale}
        audiences={home.audiences}
      />
    );
  }
  return (
    <I18nNamespaces namespaces={["home"]}>
      <AudiencePage audience={audience} />
    </I18nNamespaces>
  );
}
