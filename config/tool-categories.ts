import categoryData from "./tool-categories.json" with { type: "json" };
import { toolHasCategory, tools, type ToolIcon } from "./tools.ts";

export const toolCategories = categoryData.map((category) => ({
  ...category,
  icon: category.icon as ToolIcon,
  tools: tools.filter(
    (tool) => toolHasCategory(tool, category.name) && tool.status === "available"
  ),
}));

export function findToolCategory(slug: string) {
  return toolCategories.find((category) => category.slug === slug);
}
