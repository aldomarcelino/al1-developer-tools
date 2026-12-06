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

const audienceDefinitions: readonly AudienceToolkit[] = [
  {
    slug: "students",
    name: "Student Toolkit",
    shortLabel: "For Students",
    headline: "Finish papers, lab reports, and PDFs without friction.",
    description:
      "Count words, edit and merge assignment PDFs, convert Markdown notes, crunch scientific formulas, and keep browser notes.",
    metaDescription:
      "Free browser tools for students: word counter, PDF editor, merge and split PDFs, Markdown to PDF, scientific calculator, and private notes.",
    accent: "lime",
    toolSlugs: [
      "character-counter",
      "pdf-editor",
      "pdf-merge-split",
      "markdown-to-pdf",
      "scientific-calculator",
      "notes",
      "word-to-pdf",
      "percentage-calculator",
    ],
    workflows: [
      {
        title: "Submit an assignment packet",
        description: "Turn scans into one compressed PDF ready for upload.",
        steps: [
          { slug: "image-to-pdf", label: "Image to PDF" },
          { slug: "pdf-merge-split", label: "Merge PDF" },
          { slug: "pdf-compressor", label: "Compress PDF" },
        ],
      },
      {
        title: "Export clean lecture notes",
        description: "Draft in Markdown and export formatted pages.",
        steps: [
          { slug: "markdown-editor", label: "Markdown Editor" },
          { slug: "markdown-to-pdf", label: "Markdown to PDF" },
          { slug: "pdf-editor", label: "Sign or Annotate" },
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
      "Resize passport photos, shrink PDFs under portal size limits, combine certificates, and convert Word or phone photos to PDF.",
    metaDescription:
      "Free browser tools for job seekers: resize ID photos, compress PDFs under portal limits, merge certificates, and convert Word or HEIC files.",
    accent: "orange",
    toolSlugs: [
      "image-resizer",
      "image-compressor",
      "pdf-compressor",
      "pdf-merge-split",
      "image-to-pdf",
      "word-to-pdf",
      "pdf-editor",
      "heic-to-jpg",
    ],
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
        description: "Convert iPhone shots, resize dimensions, and optimize file size.",
        steps: [
          { slug: "heic-to-jpg", label: "HEIC to JPG" },
          { slug: "image-resizer", label: "Resize Photo" },
          { slug: "image-compressor", label: "Compress Image" },
        ],
      },
    ],
  },
  {
    slug: "creators",
    name: "Creator Toolkit",
    shortLabel: "For Creators",
    headline: "Optimize visuals, code snippets, and recordings in-browser.",
    description:
      "Compress and resize images, clean up SVGs, turn code into shareable graphics, record your screen, and transcribe voice.",
    metaDescription:
      "Free browser tools for creators: image compressor, resizer, code to image, SVG optimizer, screen recorder, color tools, and voice studio.",
    accent: "lilac",
    toolSlugs: [
      "image-compressor",
      "image-resizer",
      "code-to-image",
      "svg-optimizer",
      "screen-recorder",
      "color-tools",
      "speech-to-text",
      "text-to-speech",
    ],
    workflows: [
      {
        title: "Ship lightweight web assets",
        description: "Resize dimensions and compress images before publishing.",
        steps: [
          { slug: "image-resizer", label: "Resize Image" },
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
    toolSlugs: [
      "json-formatter",
      "jwt-decoder",
      "regex-tester",
      "sql-formatter",
      "base64-url",
      "screen-recorder",
      "qa-bug-report",
      "diff-viewer",
      "cron-builder",
      "json-to-typescript",
    ],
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
          "Record the reproduction and package it with network/console context.",
        steps: [
          { slug: "screen-recorder", label: "Screen Recorder" },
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
