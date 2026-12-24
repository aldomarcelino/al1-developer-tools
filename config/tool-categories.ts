import categoryData from "./tool-categories.json" with { type: "json" };
import { availableTools, toolHasCategory, type ToolIcon } from "./tools.ts";

const categoryPicks: Partial<Record<string, readonly string[]>> = {
  image: ["image-compressor", "background-remover", "image-resizer", "image-to-text"],
  documents: [
    "pdf-editor",
    "pdf-merge-split",
    "pdf-compressor",
    "pdf-to-word",
    "image-to-text",
    "word-to-pdf",
    "image-to-pdf",
    "cv-builder",
    "watermark-ktp-kk",
    "cover-letter-builder",
    "pdf-to-image",
    "pdf-compare",
    "invoice-generator",
    "latex-editor",
    "split-pptx",
    "merge-pptx",
    "pdf-to-markdown",
    "markdown-to-pdf",
    "markdown-editor",
  ],
  data: ["json-formatter", "sql-formatter", "json-yaml-converter"],
  developer: ["json-formatter", "regex-tester", "diff-viewer"],
  text: ["text-cleaner", "image-to-text", "markdown-editor", "character-counter"],
  design: ["svg-optimizer", "color-tools", "color-palette"],
  career: ["cv-builder", "ats-resume-checker", "cover-letter-builder"],
  files: ["zip-tool", "unzip", "hash-generator"],
  utilities: ["scientific-calculator", "unit-converter", "date-calculator"],
  business: ["invoice-generator", "real-cost-calculator", "barcode-generator"],
  social: ["content-planner", "caption-formatter", "utm-link-builder"],
  security: ["jwt-decoder", "uuid-generator", "hash-generator"],
  media: ["screen-recorder", "subtitle-studio", "speech-to-text"],
};

export const toolCategories = categoryData.map((category) => {
  const picks = categoryPicks[category.slug] ?? [];
  const ranks = new Map(picks.map((slug, index) => [slug, index]));
  const rank = (slug: string) => ranks.get(slug) ?? picks.length;

  return {
    ...category,
    icon: category.icon as ToolIcon,
    tools: availableTools
      .filter((tool) => toolHasCategory(tool, category.name))
      .sort(
        (a, b) =>
          rank(a.slug) - rank(b.slug) ||
          Number(b.category === category.name) - Number(a.category === category.name)
      ),
  };
});

export function findToolCategory(slug: string) {
  return toolCategories.find((category) => category.slug === slug);
}
