import type { Metadata } from "next";
import { siteUrl, isIndexable } from "@/config/site";
import { creator } from "@/config/creator";
import { brand } from "@/config/brand";
import { toolCopy, tools } from "@/config/tools";
import type { Locale } from "@/lib/i18n/config";
import { getLocalizedMetadata, type MetadataNamespace } from "@/lib/i18n/metadata";
import { getRequestLocale } from "@/lib/i18n/request";
import { toolSeo, type ToolSlug } from "./tool-metadata";

export const siteName = brand.name;

export function pageMetadata(
  title: string,
  description: string,
  path: string,
  locale: Locale,
  index = true
): Metadata {
  const url = siteUrl ? new URL(path, siteUrl).href : undefined;
  const image = siteUrl
    ? {
        url: new URL("/social-preview.jpg", siteUrl).href,
        width: 1200,
        height: 630,
        alt: brand.name,
      }
    : undefined;
  const brandedTitle = `${title} · ${brand.name}`;
  return {
    title: { absolute: brandedTitle },
    description,
    authors: [
      {
        name: creator.fullName,
        ...(siteUrl ? { url: new URL("/about", siteUrl).href } : {}),
      },
    ],
    creator: creator.fullName,
    ...(url ? { alternates: { canonical: url } } : {}),
    robots: {
      index: isIndexable && index,
      follow: true,
      googleBot: {
        index: isIndexable && index,
        follow: true,
        "max-image-preview": "large",
      },
    },
    openGraph: {
      title: brandedTitle,
      description,
      type: "website",
      siteName,
      locale: locale === "id" ? "id_ID" : "en_US",
      ...(url ? { url } : {}),
      ...(image ? { images: [image] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: brandedTitle,
      description,
      ...(image ? { images: [image.url] } : {}),
    },
  };
}
export function localizedPageMetadata(namespace: MetadataNamespace, path: string) {
  return async function generateMetadata(): Promise<Metadata> {
    const { title, description, locale } = await getLocalizedMetadata(namespace);
    return pageMetadata(title, description, path, locale);
  };
}

export function toolMetadataContent(slug: ToolSlug, locale: Locale) {
  const seo = toolSeo[slug];
  const tool = availableTool(slug);
  if (locale === "id" && tool) {
    const copy = toolCopy(tool, locale);
    if (copy !== tool) return { title: copy.name, description: copy.description };
  }
  return { title: seo.title, description: seo.description };
}

export function toolMetadata(slug: ToolSlug, locale: Locale = "en"): Metadata {
  const { title, description } = toolMetadataContent(slug, locale);
  return pageMetadata(title, description, `/tools/${slug}`, locale);
}

export function localizedToolMetadata(slug: ToolSlug) {
  return async function generateMetadata(): Promise<Metadata> {
    const { locale } = await getRequestLocale();
    return toolMetadata(slug, locale);
  };
}
export function availableTool(slug: string) {
  return tools.find((tool) => tool.slug === slug && tool.status === "available");
}
