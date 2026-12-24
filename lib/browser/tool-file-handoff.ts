export type FileRouteAction =
  | {
      tool:
        | "pdf-editor"
        | "pdf-compressor"
        | "pdf-merge-split"
        | "pdf-to-image"
        | "pdf-to-word"
        | "pdf-to-markdown"
        | "pdf-compare"
        | "word-to-pdf"
        | "image-to-pdf"
        | "split-pptx"
        | "merge-pptx"
        | "ats-resume-checker"
        | "markdown-editor"
        | "markdown-to-pdf"
        | "latex-editor"
        | "svg-optimizer"
        | "xml-formatter"
        | "json-path"
        | "sql-formatter"
        | "curl-to-code"
        | "favicon-generator"
        | "pas-foto-studio"
        | "watermark-ktp-kk"
        | "character-counter"
        | "text-cleaner"
        | "code-to-image"
        | "html-playground"
        | "diff-viewer"
        | "base64-url"
        | "heic-to-jpg"
        | "background-remover"
        | "image-resizer"
        | "image-to-text"
        | "image-compressor"
        | "image-color-picker"
        | "screenshot-studio"
        | "exif-viewer-remover"
        | "json-formatter"
        | "json-to-typescript"
        | "screen-recorder"
        | "video-studio"
        | "video-trimmer"
        | "video-splitter"
        | "video-merger"
        | "video-compressor"
        | "video-converter"
        | "video-resizer"
        | "video-cropper"
        | "video-to-gif"
        | "extract-audio"
        | "extract-video-frames"
        | "remove-audio"
        | "video-speed-controller"
        | "video-watermark"
        | "subtitle-editor"
        | "hash-generator"
        | "barcode-generator"
        | "database-schema-designer"
        | "document-submission-assistant"
        | "gpa-ipk-simulator"
        | "habit-tracker"
        | "interview-preparation-studio"
        | "notes"
        | "qa-bug-report"
        | "salary-offer-comparator"
        | "text-to-speech"
        | "unzip";
      label: string;
      mode?: never;
    }
  | { tool: "citation-generator"; label: string; mode: "style" | "bibliography" }
  | {
      tool: "research-citation-manager";
      label: string;
      mode: "pdf" | "bibliography" | "backup";
    }
  | { tool: "cv-builder"; label: string; mode: "photo" | "backup" }
  | { tool: "linkedin-carousel-maker"; label: string; mode: "image" | "text" | "backup" }
  | {
      tool: "class-schedule-maker" | "job-application-tracker";
      label: string;
      mode: "csv" | "backup";
    }
  | { tool: "flashcard-maker" | "teleprompter"; label: string; mode: "text" | "backup" }
  | { tool: "cover-letter-builder"; label: string; mode: "resume" | "backup" }
  | { tool: "planner"; label: string; mode: "calendar" | "backup" }
  | { tool: "zip-tool"; label: string; mode?: "create" }
  | { tool: "subtitle-studio"; label: string; mode: "media" | "subtitles" | "backup" }
  | {
      tool: "csv-json-converter";
      label: string;
      mode: "csv-to-json" | "json-to-csv" | "tsv-to-json";
    }
  | {
      tool: "json-yaml-converter";
      label: string;
      mode: "json-to-yaml" | "yaml-to-json" | "env-to-json";
    };

export type FileRouteTarget = FileRouteAction["tool"];
export type FileRouteMode = FileRouteAction["mode"];

type Handoff = {
  id: string;
  action: FileRouteAction;
  file: File;
  expires: ReturnType<typeof setTimeout>;
};

let pending: Handoff | undefined;

/** Keep the original File in this tab's memory until its selected route consumes it. */
export function prepareToolFile(action: FileRouteAction, file: File): string {
  if (pending) clearTimeout(pending.expires);
  const id = crypto.randomUUID();
  pending = {
    id,
    action,
    file,
    expires: setTimeout(() => {
      if (pending?.id === id) pending = undefined;
    }, 120_000),
  };
  return `/tools/${action.tool}#file-route=${id}`;
}

export function takeToolFile(target: FileRouteTarget) {
  const id = new URLSearchParams(location.hash.slice(1)).get("file-route");
  if (!pending || pending.id !== id || pending.action.tool !== target) return;
  const { file, action, expires } = pending;
  pending = undefined;
  clearTimeout(expires);
  history.replaceState(history.state, "", location.pathname + location.search);
  return { file, mode: action.mode };
}
