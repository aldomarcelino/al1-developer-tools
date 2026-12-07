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

export const studentToolGroups = {
  assignments: [
    "pdf-compressor",
    "image-to-pdf",
    "pdf-merge-split",
    "word-to-pdf",
    "pdf-editor",
    "pdf-to-image",
  ],
  coursework: [
    "latex-editor",
    "scientific-calculator",
    "graphing-calculator",
    "notes",
    "pomodoro",
    "percentage-calculator",
  ],
  graduation: [
    "graduation-thesis-planner",
    "pdf-compare",
    "character-counter",
    "markdown-editor",
    "markdown-to-pdf",
  ],
} as const;

const audienceDefinitions: readonly AudienceToolkit[] = [
  {
    slug: "students",
    name: "Student Toolkit",
    shortLabel: "For Students",
    headline: "From assignments to graduation.",
    description:
      "Get PDFs ready to submit, write lab reports, and plan your path to graduation in your browser.",
    metaDescription:
      "Free browser tools for students. Compress and combine assignment PDFs, write lab reports in LaTeX, and plan your credits and thesis.",
    accent: "lime",
    toolSlugs: Object.values(studentToolGroups).flat(),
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
      "Build a CV, resize ID photos, shrink PDFs under portal size limits, and combine certificates.",
    metaDescription:
      "Free browser tools for job seekers: build a CV, resize ID photos, compress PDFs under portal limits, and merge certificates.",
    accent: "orange",
    toolSlugs: [
      "pas-foto-studio",
      "job-application-tracker",
      "watermark-ktp-kk",
      "cv-builder",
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
    headline: "Prepare visuals, captions, campaign links, and recordings in your browser.",
    description:
      "Compress and resize images, format captions, tag campaign links, record your screen, and transcribe voice.",
    metaDescription:
      "Free browser tools for creators: image compressor, resizer, code to image, SVG optimizer, screen recorder, color tools, and voice studio.",
    accent: "lilac",
    toolSlugs: [
      "caption-formatter",
      "utm-link-builder",
      "image-compressor",
      "image-resizer",
      "code-to-image",
      "screenshot-studio",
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
      "screenshot-studio",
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
