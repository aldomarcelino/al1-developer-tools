import type { Metadata } from "next";
import { siteUrl, isIndexable } from "@/config/site";
import { creator } from "@/config/creator";
import { brand } from "@/config/brand";
import { toolCopy, tools } from "@/config/tools";
import type { Locale } from "@/lib/i18n/config";
import { getLocalizedMetadata, type MetadataNamespace } from "@/lib/i18n/metadata";
import { getRequestLocale } from "@/lib/i18n/request";
import { toolSeo, type ToolSlug } from "./tool-metadata";
import {
  getIndonesianToolMetadata,
  getToolSocialPreview,
  type SocialPreviewAsset,
} from "./tool-social-previews";

export const siteName = brand.name;

export function pageMetadata(
  title: string,
  description: string,
  path: string,
  locale: Locale,
  index = true,
  preview?: SocialPreviewAsset
): Metadata {
  const brandedTitle = `${title} · ${brand.name}`;
  const url = siteUrl ? new URL(path, siteUrl).href : undefined;
  const image = siteUrl
    ? {
        url: new URL(preview?.path ?? "/social-preview.jpg", siteUrl).href,
        width: preview?.width ?? 1200,
        height: preview?.height ?? 630,
        alt: preview?.alt ?? brandedTitle,
      }
    : undefined;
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
      alternateLocale: [locale === "id" ? "en_US" : "id_ID"],
      ...(url ? { url } : {}),
      ...(image ? { images: [image] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: brandedTitle,
      description,
      ...(image ? { images: [{ url: image.url, alt: image.alt }] } : {}),
    },
  };
}
export function localizedPageMetadata(
  namespace: MetadataNamespace,
  path: string,
  index = true
) {
  return async function generateMetadata(): Promise<Metadata> {
    const { title, description, locale } = await getLocalizedMetadata(namespace);
    return pageMetadata(title, description, path, locale, index);
  };
}

function buildIndonesianToolTitle(name: string, highlights?: readonly string[]): string {
  if (name.length >= 34) return name;
  const highlight = highlights?.find((item) => item.trim().length > 0);
  if (highlight) {
    const combined = `${name} – ${highlight}`;
    if (combined.length <= 55) return combined;
  }
  const withOnline = `${name} Online Gratis`;
  return withOnline.length <= 55 ? withOnline : name;
}

export function toolMetadataContent(slug: ToolSlug, locale: Locale) {
  const seo = toolSeo[slug];
  if (locale === "id") {
    const localized = getIndonesianToolMetadata(slug);
    if (localized) return localized;
  }
  const tool = availableTool(slug);
  if (locale === "id" && tool) {
    const copy = toolCopy(tool, locale);
    if (copy !== tool) {
      return {
        title: buildIndonesianToolTitle(copy.name, copy.highlights),
        description: copy.description,
      };
    }
  }
  return { title: seo.title, description: seo.description };
}

export function toolMetadata(slug: ToolSlug, locale: Locale = "en"): Metadata {
  const { title, description } = toolMetadataContent(slug, locale);
  return pageMetadata(
    title,
    description,
    `/tools/${slug}`,
    locale,
    true,
    getToolSocialPreview(slug, locale)
  );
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
