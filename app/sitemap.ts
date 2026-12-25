import type { MetadataRoute } from "next";
import { availableTools } from "@/config/tools";
import { audienceToolkits } from "@/config/audiences";
import { toolCategories } from "@/config/tool-categories";
import { siteUrl, isIndexable } from "@/config/site";

export default function sitemap(): MetadataRoute.Sitemap {
  if (!siteUrl || !isIndexable) return [];
  const entries: Array<{
    path: string;
    changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
    priority: number;
  }> = [
    { path: "/", changeFrequency: "weekly", priority: 1.0 },
    ...audienceToolkits.map((audience) => ({
      path: `/for/${audience.slug}`,
      changeFrequency: "weekly" as const,
      priority: 0.9,
    })),
    ...toolCategories
      .filter(({ tools }) => tools.length > 0)
      .map(({ slug }) => ({
        path: `/categories/${slug}`,
        changeFrequency: "weekly" as const,
        priority: 0.9,
      })),
    { path: "/student-dashboard", changeFrequency: "weekly", priority: 0.85 },
    ...availableTools.map(({ slug }) => ({
      path: `/tools/${slug}`,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    { path: "/about", changeFrequency: "monthly", priority: 0.5 },
    { path: "/support", changeFrequency: "monthly", priority: 0.5 },
    { path: "/privacy", changeFrequency: "yearly", priority: 0.3 },
    { path: "/terms", changeFrequency: "yearly", priority: 0.3 },
  ];
  return entries.map(({ path, changeFrequency, priority }) => ({
    url: new URL(path, siteUrl).href,
    changeFrequency,
    priority,
  }));
}
