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
    href: "/categories/developer",
  },
] as const;

export const shortcutSlugs = [
  homepageFlagship.slug,
  "image-compressor",
  "screenshot-studio",
  "qr-code-generator",
  "json-formatter",
  "regex-tester",
  "cv-builder",
  "planner",
  "notes",
] as const;

export const featuredToolSlugs: readonly string[] = [
  homepageFlagship.slug,
  "image-compressor",
  "json-formatter",
];
