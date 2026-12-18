import type { MetadataRoute } from "next";
import { availableTools } from "@/config/tools";
import { audienceToolkits } from "@/config/audiences";
import { toolCategories } from "@/config/tool-categories";
import { siteUrl, isIndexable } from "@/config/site";

export default function sitemap(): MetadataRoute.Sitemap {
  if (!siteUrl || !isIndexable) return [];
  return [
    "/",
    "/about",
    "/support",
    "/student-dashboard",
    "/privacy",
    "/terms",
    ...audienceToolkits.map((audience) => `/for/${audience.slug}`),
    ...toolCategories
      .filter(({ tools }) => tools.length > 0)
      .map(({ slug }) => `/categories/${slug}`),
    ...availableTools.map(({ slug }) => `/tools/${slug}`),
  ].map((path) => ({ url: new URL(path, siteUrl).href }));
}
