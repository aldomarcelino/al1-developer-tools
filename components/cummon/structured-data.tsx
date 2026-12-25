import { brand } from "@/config/brand";
import { headers } from "next/headers";
import { availableTool, siteName, toolMetadataContent } from "@/lib/seo/metadata";
import type { ToolSlug } from "@/lib/seo/tool-metadata";
import {
  getAudienceSocialPreview,
  getCategorySocialPreview,
  getToolSocialPreview,
} from "@/lib/seo/tool-social-previews";
import { personSchema } from "@/lib/seo/person-schema";
import { siteUrl } from "@/config/site";
import { toolCategories, type findToolCategory } from "@/config/tool-categories";
import type { AudienceToolkit } from "@/config/audiences";
import { categoryCopy, toolCopy, type Tool } from "@/config/tools";
import { loadNamespace } from "@/lib/i18n/dictionaries";
import { getRequestLocale, getRequestMessages } from "@/lib/i18n/request";

const educationalSlugs = new Set([
  "assignment-tracker",
  "citation-generator",
  "class-schedule-maker",
  "flashcard-maker",
  "gpa-ipk-simulator",
  "graduation-thesis-planner",
  "graphing-calculator",
  "research-citation-manager",
  "scientific-calculator",
]);

function resolveApplicationCategory(tool: Tool): string {
  if (educationalSlugs.has(tool.slug)) return "EducationalApplication";
  switch (tool.category) {
    case "Media":
    case "Image":
      return "MultimediaApplication";
    case "Design":
      return "DesignApplication";
    case "Business":
      return "BusinessApplication";
    case "Security":
      return "SecurityApplication";
    case "Developer":
    case "Data":
      return "DeveloperApplication";
    case "Documents":
    case "Career":
    case "Social":
      return "ProductivityApplication";
    case "Utilities":
    case "Files":
    case "Text":
    default:
      return "UtilitiesApplication";
  }
}

async function JsonLd({ value }: { value: unknown }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <script
      type="application/ld+json"
      nonce={nonce}
      dangerouslySetInnerHTML={{ __html: JSON.stringify(value).replace(/</g, "\\u003c") }}
    />
  );
}
export async function SiteStructuredData() {
  if (!siteUrl) return null;
  const { locale } = await getRequestLocale();
  const metadata = await loadNamespace(locale, "metadata");
  const publisher = {
    "@type": "Organization",
    "@id": new URL("/#publisher", siteUrl).href,
    name: brand.name,
    alternateName: brand.wordmark,
    url: siteUrl.href,
    description:
      locale === "id"
        ? "Kumpulan alat browser gratis dan independen untuk dokumen, teks, data, dan pekerjaan harian, dibuat dan dirawat oleh Aldo Marcelino NF Lubis."
        : "An independent online toolkit created and maintained by Aldo Marcelino NF Lubis.",
    logo: {
      "@type": "ImageObject",
      url: new URL("/brand/ramupod-logo-512.png", siteUrl).href,
      width: 512,
      height: 512,
      caption: brand.name,
    },
    sameAs: ["https://github.com/aldomarcelino/al1-developer-tools"],
  };
  return (
    <JsonLd
      value={{
        "@context": "https://schema.org",
        "@type": "WebSite",
        "@id": new URL("/#website", siteUrl).href,
        url: siteUrl.href,
        name: siteName,
        alternateName: brand.wordmark,
        description: metadata.home.description,
        inLanguage: locale,
        creator: personSchema(),
        publisher,
      }}
    />
  );
}
export async function ToolStructuredData({ slug }: { slug: ToolSlug }) {
  const tool = availableTool(slug);
  if (!tool || !siteUrl) return null;
  const { locale, messages } = await getRequestMessages();
  const copy = toolCopy(tool, locale);
  const { title, description } = toolMetadataContent(slug, locale);
  const url = new URL(`/tools/${slug}`, siteUrl).href;
  const preview = getToolSocialPreview(slug, locale);
  const primaryCategory = toolCategories.find((entry) => entry.name === tool.category);
  const breadcrumbItems = [
    {
      "@type": "ListItem",
      position: 1,
      name: messages.nav.home,
      item: siteUrl.href,
    },
    ...(primaryCategory
      ? [
          {
            "@type": "ListItem",
            position: 2,
            name: categoryCopy(primaryCategory, locale).filterLabel,
            item: new URL(`/categories/${primaryCategory.slug}`, siteUrl).href,
          },
        ]
      : []),
    {
      "@type": "ListItem",
      position: primaryCategory ? 3 : 2,
      name: copy.name,
      item: url,
    },
  ];
  return (
    <JsonLd
      value={{
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "WebApplication",
            "@id": `${url}#application`,
            url,
            name: title,
            description,
            inLanguage: locale,
            applicationCategory: resolveApplicationCategory(tool),
            operatingSystem: "Any",
            browserRequirements: "Requires JavaScript and a modern web browser",
            isAccessibleForFree: true,
            offers: {
              "@type": "Offer",
              price: "0",
              priceCurrency: "USD",
            },
            image: new URL(preview?.path ?? "/social-preview.jpg", siteUrl).href,
            ...(copy.highlights?.length ? { featureList: [...copy.highlights] } : {}),
            creator: personSchema(),
            publisher: { "@id": new URL("/#publisher", siteUrl).href },
            isPartOf: { "@id": new URL("/#website", siteUrl).href },
          },
          {
            "@type": "BreadcrumbList",
            itemListElement: breadcrumbItems,
          },
        ],
      }}
    />
  );
}
export async function AboutStructuredData() {
  const { locale } = await getRequestLocale();
  const metadata = await loadNamespace(locale, "metadata");
  return (
    <JsonLd
      value={{
        "@context": "https://schema.org",
        "@type": "AboutPage",
        ...(siteUrl ? { url: new URL("/about", siteUrl).href } : {}),
        name: metadata.about.title,
        inLanguage: locale,
        creator: personSchema(),
        ...(siteUrl ? { mainEntity: { "@id": new URL("/#website", siteUrl).href } } : {}),
      }}
    />
  );
}

export async function AudienceStructuredData({
  audience,
  name,
  description,
}: {
  audience: AudienceToolkit & { tools: Tool[] };
  name: string;
  description: string;
}) {
  if (!siteUrl) return null;
  const { locale, messages } = await getRequestMessages();
  const url = new URL(`/for/${audience.slug}`, siteUrl).href;
  const preview = getAudienceSocialPreview(audience.slug, locale);
  return (
    <JsonLd
      value={{
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "CollectionPage",
            "@id": url,
            url,
            name,
            description,
            inLanguage: locale,
            image: new URL(preview?.path ?? "/social-preview.jpg", siteUrl).href,
            isPartOf: { "@id": new URL("/#website", siteUrl).href },
            mainEntity: {
              "@type": "ItemList",
              numberOfItems: audience.tools.length,
              itemListElement: audience.tools.map((tool, index) => ({
                "@type": "ListItem",
                position: index + 1,
                name: toolCopy(tool, locale).name,
                url: new URL(`/tools/${tool.slug}`, siteUrl).href,
              })),
            },
          },
          {
            "@type": "BreadcrumbList",
            itemListElement: [
              {
                "@type": "ListItem",
                position: 1,
                name: messages.nav.home,
                item: siteUrl.href,
              },
              { "@type": "ListItem", position: 2, name, item: url },
            ],
          },
        ],
      }}
    />
  );
}

export async function WebPageStructuredData({
  path,
  name,
  description,
}: {
  path: string;
  name: string;
  description: string;
}) {
  if (!siteUrl) return null;
  const { locale, messages } = await getRequestMessages();
  const url = new URL(path, siteUrl).href;
  return (
    <JsonLd
      value={{
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "WebPage",
            "@id": url,
            url,
            name,
            description,
            inLanguage: locale,
            isPartOf: { "@id": new URL("/#website", siteUrl).href },
            publisher: { "@id": new URL("/#publisher", siteUrl).href },
          },
          {
            "@type": "BreadcrumbList",
            itemListElement: [
              {
                "@type": "ListItem",
                position: 1,
                name: messages.nav.home,
                item: siteUrl.href,
              },
              { "@type": "ListItem", position: 2, name, item: url },
            ],
          },
        ],
      }}
    />
  );
}

export async function CategoryStructuredData({
  category,
}: {
  category: NonNullable<ReturnType<typeof findToolCategory>>;
}) {
  if (!siteUrl) return null;
  const { locale, messages } = await getRequestMessages();
  const copy = categoryCopy(category, locale);
  const url = new URL(`/categories/${category.slug}`, siteUrl).href;
  const preview = getCategorySocialPreview(category.slug, locale);
  return (
    <JsonLd
      value={{
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "CollectionPage",
            "@id": url,
            url,
            name: copy.title,
            description: copy.description,
            inLanguage: locale,
            image: new URL(preview?.path ?? "/social-preview.jpg", siteUrl).href,
            isPartOf: { "@id": new URL("/#website", siteUrl).href },
            mainEntity: {
              "@type": "ItemList",
              numberOfItems: category.tools.length,
              itemListElement: category.tools.map((tool, index) => ({
                "@type": "ListItem",
                position: index + 1,
                name: toolCopy(tool, locale).name,
                url: new URL(`/tools/${tool.slug}`, siteUrl).href,
              })),
            },
          },
          {
            "@type": "BreadcrumbList",
            itemListElement: [
              {
                "@type": "ListItem",
                position: 1,
                name: messages.nav.home,
                item: siteUrl.href,
              },
              { "@type": "ListItem", position: 2, name: copy.filterLabel, item: url },
            ],
          },
        ],
      }}
    />
  );
}
