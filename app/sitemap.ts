import type { MetadataRoute } from "next";
import { tools } from "@/config/tools";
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
    ...tools
      .filter((tool) => tool.status === "available")
      .map((tool) => `/tools/${tool.slug}`),
  ].map((path) => ({ url: new URL(path, siteUrl).href }));
}
