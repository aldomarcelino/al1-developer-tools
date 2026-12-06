import Link from "next/link";
import {
  ArrowUpRight,
  Check,
  Crop,
  FileText,
  Highlighter,
  MousePointer2,
  PenLine,
  ScanLine,
  Type,
  Video,
} from "lucide-react";
import { availableTools } from "@/config/tools";
import styles from "../discovery.module.css";

function PdfEditorPreview() {
  return (
    <div className={styles.preview} aria-hidden="true">
      <div className={styles.previewBar}>
        <FileText size={15} />
        <span>Project brief.pdf</span>
        <span className={styles.previewPageCount}>1 / 1</span>
      </div>
      <div className={styles.previewCanvas}>
        <div className={styles.previewTools}>
          <MousePointer2 size={14} />
          <Type size={14} />
          <Highlighter size={14} />
          <span>
            <PenLine size={14} />
          </span>
        </div>
        <div className={styles.previewPage}>
          <strong>Project brief.</strong>
          <span className={styles.previewLine} />
          <span className={styles.previewLine} />
          <mark>Review the final draft</mark>
          <span className={styles.previewLine} />
          <span className={styles.previewSigning}>
            <span className={styles.previewSignature}>Kaizan . M</span>
            <span className={styles.previewSigningPen}>
              <PenLine size={14} />
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}

function ImageCompressorPreview() {
  return (
    <div className={styles.cropPreview}>
      <div className={styles.cropStage}>
        <svg
          className={styles.cropArtwork}
          viewBox="0 0 320 180"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <rect width="320" height="180" fill="#FFFFFF" />
          <path
            d="M0 45H320M0 90H320M0 135H320M64 0V180M128 0V180M192 0V180M256 0V180"
            stroke="#191A15"
            strokeOpacity="0.08"
          />
          <circle
            cx="244"
            cy="50"
            r="26"
            fill="#F6FA70"
            stroke="#191A15"
            strokeWidth="2"
          />
          <path
            d="M28 152L108 66L172 132L214 94L292 152H28Z"
            fill="#FF861F"
            stroke="#191A15"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M132 152L214 82L292 152H132Z"
            fill="#EEA6F2"
            stroke="#191A15"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <rect
            x="16"
            y="14"
            width="64"
            height="20"
            rx="10"
            fill="#26D88D"
            stroke="#191A15"
            strokeWidth="1.5"
          />
          <circle cx="28" cy="24" r="3" fill="#191A15" />
          <rect x="36" y="22.5" width="32" height="3" rx="1.5" fill="#191A15" />
        </svg>
        <span className={styles.cropFrame}>
          <ScanLine size={14} />
        </span>
      </div>
      <span className={styles.cropTool}>
        <Crop size={15} />
      </span>
    </div>
  );
}

function ScreenRecorderPreview() {
  return (
    <div className={styles.recorderPreview} aria-hidden="true">
      <div className={styles.recorderTop}>
        <span className={styles.recorderRec}>
          <span className={styles.recorderDot} />
          REC 00:24
        </span>
        <Video size={14} />
      </div>
      <div className={styles.recorderTimeline}>
        <span className={styles.recorderBar} />
        <span className={styles.recorderBarShort} />
      </div>
    </div>
  );
}

function JsonFormatterPreview() {
  return (
    <div className={styles.codePreview}>
      <div className={styles.codePreviewBar}>example.json</div>
      <pre>
        <code>
          <span>{"{"}</span>
          <span>
            {"  "}
            <span className={styles.jsonKey}>"name"</span>:{" "}
            <span className={styles.jsonString}>"Ramupod"</span>,
          </span>
          <span>
            {"  "}
            <span className={styles.jsonKey}>"tools"</span>:{" "}
            <span className={styles.jsonLiteral}>{availableTools.length}</span>,
          </span>
          <span>
            {"  "}
            <span className={styles.jsonKey}>"effort"</span>:{" "}
            <span className={styles.jsonString}>"less"</span>,
          </span>
          <span>
            {"  "}
            <span className={styles.jsonKey}>"ready"</span>:{" "}
            <span className={styles.jsonLiteral}>true</span>
          </span>
          <span>{"}"}</span>
        </code>
      </pre>
      <div className={styles.codePreviewStatus}>
        <Check size={12} /> Valid JSON
      </div>
    </div>
  );
}

const topToolCards = [
  {
    id: "featured",
    audience: "For Students",
    title: "PDF Editor",
    description: "Add text, highlight, and sign study PDFs.",
    href: "/tools/pdf-editor",
    preview: <PdfEditorPreview />,
  },
  {
    id: "documents",
    audience: "For Job Seekers",
    title: "Image Compressor",
    description: "Shrink photos & IDs under portal limits.",
    href: "/tools/image-compressor",
    preview: <ImageCompressorPreview />,
  },
  {
    id: "images",
    audience: "For Creators",
    title: "Screen Recorder",
    description: "Record crisp screen demos with audio.",
    href: "/tools/screen-recorder",
    preview: <ScreenRecorderPreview />,
  },
  {
    id: "developers",
    audience: "For Developers",
    title: "JSON Formatter",
    description: "Format, validate, and inspect payloads.",
    href: "/tools/json-formatter",
    preview: <JsonFormatterPreview />,
  },
] as const;

export function ProductPillars() {
  return (
    <div className="page-width">
      <div className={styles.pillars}>
        {topToolCards.map((card) => (
          <Link
            key={card.id}
            href={card.href}
            prefetch={false}
            className={styles.pillar}
            data-pillar={card.id}
            aria-labelledby={`pillar-${card.id}`}
          >
            <div className={styles.pillarArt} aria-hidden="true">
              {card.preview}
            </div>
            <span className={styles.pillarAudience}>{card.audience}</span>
            <div className={styles.pillarHeading}>
              <h2 id={`pillar-${card.id}`}>{card.title}</h2>
              <span className={styles.pillarArrow} aria-hidden="true">
                <ArrowUpRight size={17} />
              </span>
            </div>
            <p>{card.description}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
