import Link from "next/link";
import {
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  Crop,
  FileText,
  Files,
  Highlighter,
  MousePointer2,
  PenLine,
  ScanLine,
  Shrink,
  Type,
} from "lucide-react";
import Image from "next/image";
import { homepageFlagship, productPillars } from "@/config/tool-presentation";
import { availableTools } from "@/config/tools";
import styles from "../discovery.module.css";

const pillarPreviews = {
  documents: (
    <div className={styles.documentStack}>
      <div className={styles.documentSheet}>
        <div className={styles.documentFeature}>
          <Files size={17} />
          <span>Merge</span>
        </div>
      </div>
      <div className={styles.documentSheet}>
        <div className={styles.documentCover}>
          <FileText size={18} />
          <span />
          <span />
        </div>
        <div className={styles.documentFeature}>
          <Shrink size={17} />
          <span>Compress</span>
        </div>
      </div>
      <div className={styles.documentSheet}>
        <div className={styles.documentFeature}>
          <ArrowLeftRight size={17} />
          <span>Convert</span>
        </div>
      </div>
    </div>
  ),
  images: (
    <div className={styles.cropPreview}>
      <div className={styles.cropStage}>
        <Image
          src="/previews/landscape.webp"
          width={900}
          height={600}
          alt=""
          unoptimized
        />
        <span className={styles.cropFrame}>
          <ScanLine size={14} />
        </span>
      </div>
      <span className={styles.cropTool}>
        <Crop size={15} />
      </span>
    </div>
  ),
  developers: (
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
  ),
};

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
            <span className={styles.previewSignature}>A. Morgan</span>
            <span className={styles.previewSigningPen}>
              <PenLine size={14} />
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}

export function ProductPillars() {
  const tool = availableTools.find(({ slug }) => slug === homepageFlagship.slug);
  const cards = productPillars.map((pillar) => ({
    ...pillar,
    preview: pillarPreviews[pillar.id],
  }));
  const featuredCard = tool
    ? {
        id: "featured",
        href: `/tools/${tool.slug}`,
        title: tool.name,
        description: homepageFlagship.description,
        preview: tool.slug === "pdf-editor" ? <PdfEditorPreview /> : null,
      }
    : null;

  return (
    <div className="page-width">
      <div className={styles.pillars}>
        {(featuredCard ? [featuredCard, ...cards] : cards).map((card) => (
          <Link
            key={card.id}
            href={card.href}
            prefetch={false}
            className={styles.pillar}
            data-pillar={card.id}
            aria-labelledby={`pillar-${card.id}`}
          >
            {card.preview && (
              <div className={styles.pillarArt} aria-hidden="true">
                {card.preview}
              </div>
            )}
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
