export const homepageFlagship = {
  slug: "pdf-editor",
  description: "Add text, highlight, or sign a PDF.",
} as const;

export const productPillars = [
  {
    id: "documents",
    title: "PDF & Documents",
    description: "Merge, compress, and convert documents.",
    href: "/categories/documents",
  },
  {
    id: "images",
    title: "Image Tools",
    description: "Resize, compress, and convert images.",
    href: "/categories/image",
  },
  {
    id: "developers",
    title: "Developer Tools",
    description: "Format data and compare changes.",
    href: "#developer-tools",
  },
] as const;

export const directoryGroups = [
  { slugs: ["documents", "image"], cardVariant: "secondary" },
  {
    id: "developer-tools",
    title: "Developer Tools",
    slugs: ["data", "encoding", "security"],
  },
  {
    id: "more-tools",
    title: "More Tools",
    slugs: ["network", "utilities", "text", "design"],
  },
] as const;

export const shortcutSlugs = [
  homepageFlagship.slug,
  "image-compressor",
  "json-formatter",
  "screen-recorder",
  "qr-code-generator",
  "scientific-calculator",
] as const;

export const featuredToolSlugs: readonly string[] = [
  homepageFlagship.slug,
  "image-compressor",
  "json-formatter",
];
