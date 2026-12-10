import { tools, type Tool } from "./tools.ts";

export type AudienceAccent = "lime" | "orange" | "lilac" | "green";

export interface AudienceWorkflow {
  title: string;
  description: string;
  steps: readonly { slug: string; label: string }[];
}

export interface AudienceToolkit {
  slug: "students" | "job-seekers" | "creators" | "developers";
  name: string;
  shortLabel: string;
  headline: string;
  description: string;
  metaDescription: string;
  accent: AudienceAccent;
  toolSlugs: readonly string[];
  workflows: readonly AudienceWorkflow[];
}

function rankToolSlugs(
  topSlugs: readonly string[],
  groups: Record<string, readonly string[]>
): readonly string[] {
  const seen = new Set(topSlugs);
  const rest = Object.values(groups)
    .flat()
    .filter((slug) => {
      if (seen.has(slug)) return false;
      seen.add(slug);
      return true;
    });
  return [...topSlugs, ...rest];
}

export const studentToolGroups = {
  study: [
    "latex-editor",
    "citation-generator",
    "graphing-calculator",
    "scientific-calculator",
    "unit-converter",
    "percentage-calculator",
  ],
  writing: [
    "markdown-editor",
    "markdown-to-pdf",
    "pdf-to-markdown",
    "pdf-to-word",
    "pdf-to-image",
    "pdf-compare",
    "notes",
    "character-counter",
  ],
  planning: [
    "graduation-thesis-planner",
    "class-schedule-maker",
    "pomodoro",
    "timer",
    "stopwatch",
    "habit-tracker",
  ],
} as const;

export const jobSeekerToolGroups = {
  identity: ["cv-builder", "pas-foto-studio", "heic-to-jpg"],
  protect: ["watermark-ktp-kk", "pdf-compressor", "image-resizer"],
  documents: ["pdf-merge-split", "word-to-pdf", "image-to-pdf", "pdf-editor"],
  tracking: ["job-application-tracker", "timezone-planner", "date-calculator"],
} as const;

export const creatorToolGroups = {
  visuals: [
    "image-compressor",
    "screenshot-studio",
    "svg-optimizer",
    "color-tools",
    "exif-viewer-remover",
    "qr-code-generator",
  ],
  social: [
    "linkedin-carousel-maker",
    "caption-formatter",
    "utm-link-builder",
    "lorem-ipsum-generator",
  ],
  media: ["screen-recorder", "speech-to-text", "text-to-speech"],
} as const;

export const developerToolGroups = {
  data: [
    "json-formatter",
    "sql-formatter",
    "json-to-typescript",
    "json-yaml-converter",
    "csv-json-converter",
    "fake-data-generator",
  ],
  security: [
    "jwt-decoder",
    "base64-url",
    "hash-generator",
    "uuid-generator",
    "timestamp-converter",
  ],
  qa: [
    "regex-tester",
    "qa-bug-report",
    "diff-viewer",
    "cron-builder",
    "curl-to-code",
    "html-playground",
    "code-to-image",
    "ip-inspector",
  ],
} as const;

const audienceDefinitions: readonly AudienceToolkit[] = [
  {
    slug: "students",
    name: "Student Toolkit",
    shortLabel: "For Students",
    headline: "From assignments to graduation.",
    description:
      "Write lab reports in LaTeX, format citations, plot graphs, and plan your path to graduation in your browser.",
    metaDescription:
      "Free browser tools for students. Write lab reports in LaTeX, generate citations, plot graphs, and plan your credits and thesis.",
    accent: "lime",
    toolSlugs: rankToolSlugs(
      [
        "latex-editor",
        "graduation-thesis-planner",
        "citation-generator",
        "class-schedule-maker",
        "graphing-calculator",
      ],
      studentToolGroups
    ),
    workflows: [
      {
        title: "Write and cite a lab report",
        description: "Compile equations in LaTeX, format references, and compare draft revisions.",
        steps: [
          { slug: "latex-editor", label: "LaTeX Editor" },
          { slug: "citation-generator", label: "Citation Generator" },
          { slug: "pdf-compare", label: "PDF Compare" },
        ],
      },
      {
        title: "Export clean lecture notes",
        description: "Draft in Markdown and export formatted PDF pages.",
        steps: [
          { slug: "markdown-editor", label: "Markdown Editor" },
          { slug: "markdown-to-pdf", label: "Markdown to PDF" },
          { slug: "notes", label: "Notes" },
        ],
      },
    ],
  },
  {
    slug: "job-seekers",
    name: "Job Application Toolkit",
    shortLabel: "For Job Seekers",
    headline: "Prepare CVs, ID photos, and application PDFs in minutes.",
    description:
      "Build a CV, resize ID photos, protect KTP/KK scans, shrink PDFs under portal size limits, and track applications.",
    metaDescription:
      "Free browser tools for job seekers: build a CV, resize ID photos, compress PDFs under portal limits, and merge certificates.",
    accent: "orange",
    toolSlugs: rankToolSlugs(
      [
        "cv-builder",
        "pas-foto-studio",
        "job-application-tracker",
        "watermark-ktp-kk",
        "pdf-compressor",
      ],
      jobSeekerToolGroups
    ),
    workflows: [
      {
        title: "Build a single application PDF",
        description:
          "Convert your CV and combine supporting documents under size limits.",
        steps: [
          { slug: "word-to-pdf", label: "Word to PDF" },
          { slug: "pdf-merge-split", label: "Merge PDF" },
          { slug: "pdf-compressor", label: "Compress PDF" },
        ],
      },
      {
        title: "Prepare portal-ready ID photos",
        description: "Convert iPhone shots, resize dimensions, and create ID photo sheets.",
        steps: [
          { slug: "heic-to-jpg", label: "HEIC to JPG" },
          { slug: "image-resizer", label: "Resize Photo" },
          { slug: "pas-foto-studio", label: "Pas Foto Studio" },
        ],
      },
    ],
  },
  {
    slug: "creators",
    name: "Creator Toolkit",
    shortLabel: "For Creators",
    headline: "Prepare visuals, captions, campaign links, and recordings in your browser.",
    description:
      "Design LinkedIn carousels, compress images, annotate screenshots, record your screen, and format captions.",
    metaDescription:
      "Free browser tools for creators: LinkedIn carousel maker, image compressor, screenshot studio, SVG optimizer, screen recorder, and voice studio.",
    accent: "lilac",
    toolSlugs: rankToolSlugs(
      [
        "linkedin-carousel-maker",
        "image-compressor",
        "screenshot-studio",
        "screen-recorder",
        "caption-formatter",
      ],
      creatorToolGroups
    ),
    workflows: [
      {
        title: "Ship lightweight web assets",
        description: "Annotate screenshots, compress images, and optimize SVGs before publishing.",
        steps: [
          { slug: "screenshot-studio", label: "Screenshot Studio" },
          { slug: "image-compressor", label: "Compress Image" },
          { slug: "svg-optimizer", label: "Optimize SVG" },
        ],
      },
      {
        title: "Record and transcribe demos",
        description: "Capture screen walkthroughs and turn audio into text.",
        steps: [
          { slug: "screen-recorder", label: "Screen Recorder" },
          { slug: "speech-to-text", label: "Speech to Text" },
        ],
      },
    ],
  },
  {
    slug: "developers",
    name: "Developer Toolkit",
    shortLabel: "For Developers",
    headline: "Debug payloads, queries, regex, and bug reports locally.",
    description:
      "Format JSON and SQL, decode JWTs, test regular expressions, encode Base64, diff text, and capture reproducible bug reports.",
    metaDescription:
      "Free browser tools for developers: JSON formatter, JWT decoder, regex tester, SQL formatter, Base64, diff viewer, cron builder, and bug reports.",
    accent: "green",
    toolSlugs: rankToolSlugs(
      [
        "json-formatter",
        "jwt-decoder",
        "regex-tester",
        "sql-formatter",
        "qa-bug-report",
      ],
      developerToolGroups
    ),
    workflows: [
      {
        title: "Inspect an API token or payload",
        description: "Decode URL/Base64 strings, inspect JWT claims, and format JSON.",
        steps: [
          { slug: "base64-url", label: "Base64 & URL" },
          { slug: "jwt-decoder", label: "Decode JWT" },
          { slug: "json-formatter", label: "Format JSON" },
        ],
      },
      {
        title: "Capture a reproducible bug",
        description:
          "Inspect network context, convert cURL requests, and package a clean bug report.",
        steps: [
          { slug: "ip-inspector", label: "IP Inspector" },
          { slug: "qa-bug-report", label: "QA Bug Report" },
        ],
      },
    ],
  },
];

export const audienceToolkits = audienceDefinitions.map((audience) => ({
  ...audience,
  tools: audience.toolSlugs
    .map((slug) =>
      tools.find((tool) => tool.slug === slug && tool.status === "available")
    )
    .filter((tool): tool is Tool => Boolean(tool)),
}));

export function findAudienceToolkit(slug: string) {
  return audienceToolkits.find((audience) => audience.slug === slug);
}
