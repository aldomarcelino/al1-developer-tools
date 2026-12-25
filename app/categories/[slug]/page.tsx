import { notFound } from "next/navigation";
import { toolCategories, findToolCategory } from "@/config/tool-categories";
import { categoryCopy } from "@/config/tools";
import { getRequestLocale } from "@/lib/i18n/request";
import { pageMetadata } from "@/lib/seo/metadata";
import { getCategorySocialPreview } from "@/lib/seo/tool-social-previews";
import { CategoryStructuredData } from "@/components/cummon/structured-data";
import { CategoryPageView } from "@/features/home/components/category-page-view";
import { I18nNamespaces } from "@/lib/i18n/scope";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export function generateStaticParams() {
  return toolCategories.map(({ slug }) => ({ slug }));
}
export async function generateMetadata({ params }: Props) {
  const category = findToolCategory((await params).slug);
  if (!category) notFound();
  const { locale } = await getRequestLocale();
  const { title, description } = categoryCopy(category, locale);
  return pageMetadata(
    title,
    description,
    `/categories/${category.slug}`,
    locale,
    category.tools.length > 0,
    getCategorySocialPreview(category.slug, locale)
  );
}
export default async function CategoryPage({ params }: Props) {
  const category = findToolCategory((await params).slug);
  if (!category) notFound();
  return (
    <I18nNamespaces namespaces={["home"]}>
      {category.tools.length > 0 && <CategoryStructuredData category={category} />}
      <CategoryPageView category={category} />
    </I18nNamespaces>
  );
}
