"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n/context";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  BookOpen,
  CalendarDays,
  FileCode2,
  GraduationCap,
  ImageDown,
  Video,
} from "lucide-react";
import { availableTools } from "@/config/tools";
import styles from "../discovery.module.css";

function GraduationPlannerPreview({ unit }: { unit: string }) {
  return (
    <div className={styles.previewWindow}>
      <div className={styles.previewToolbar}>
        <GraduationCap size={14} />
        <span>Roadmap</span>
      </div>
      <div className={styles.plannerPreviewBody}>
        <div className={styles.plannerPreviewProgress}>
          <strong>67%</strong>
          <span>96 / 144 {unit}</span>
          <div />
        </div>
        <div className={styles.plannerPreviewRoadmap}>
          <span className={styles.plannerPreviewSemester}>Semester 6</span>
          <div className={styles.plannerPreviewBranches}>
            <span>
              <BookOpen size={14} />
            </span>
            <span>
              <CalendarDays size={14} />
            </span>
          </div>
          <span className={styles.plannerPreviewDone}>
            <Check size={13} />
          </span>
        </div>
      </div>
    </div>
  );
}

function ImageCompressorPreview() {
  return (
    <div className={styles.previewWindow}>
      <div className={styles.previewToolbar}>
        <ImageDown size={14} />
        <span>photo.jpg</span>
      </div>
      <div className={styles.compressionStage}>
        <svg
          className={styles.compressionArtwork}
          viewBox="0 0 160 76"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <circle
            cx="118"
            cy="23"
            r="12"
            fill="var(--palette-lime)"
            stroke="var(--ink)"
            strokeWidth="2"
          />
          <path
            d="M10 67L51 28L85 57L107 39L150 67Z"
            fill="var(--card-bg)"
            stroke="var(--ink)"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      <div className={styles.previewStatus}>
        <span>1.2 MB</span>
        <ArrowRight size={11} />
        <strong className={styles.compressionResult}>240 KB</strong>
      </div>
    </div>
  );
}

function ScreenRecorderPreview() {
  return (
    <div className={styles.previewWindow}>
      <div className={styles.previewToolbar}>
        <Video size={14} />
        <span className={styles.recorderRec}>
          <span className={styles.recorderDot} />
          REC
        </span>
      </div>
      <div className={styles.recorderStage}>
        <div className={styles.recorderTimeline}>
          <span className={styles.recorderVideoTrack} />
          <span className={styles.recorderAudioTrack} />
          <span className={styles.recorderPlayhead} />
        </div>
      </div>
    </div>
  );
}

function JsonFormatterPreview() {
  return (
    <div className={`${styles.previewWindow} ${styles.codePreview}`}>
      <div className={styles.previewToolbar}>
        <FileCode2 size={14} />
        <span>example.json</span>
      </div>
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
      <div className={`${styles.previewStatus} ${styles.codePreviewStatus}`}>
        <Check size={12} /> Valid JSON
      </div>
    </div>
  );
}

const topToolCards = [
  {
    id: "featured",
    audience: "For Students",
    href: "/tools/graduation-thesis-planner",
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
  const { locale, t } = useI18n();
  const translatedCards = [
    {
      ...topToolCards[0],
      audience: t.home.pillars.studentsAudience,
      title: t.home.pillars.studentsTitle,
      description: t.home.pillars.studentsDesc,
      preview: <GraduationPlannerPreview unit={locale === "id" ? "SKS" : "credits"} />,
    },
    {
      ...topToolCards[1],
      audience: t.home.pillars.jobSeekersAudience,
      title: t.home.pillars.jobSeekersTitle,
      description: t.home.pillars.jobSeekersDesc,
    },
    {
      ...topToolCards[2],
      audience: t.home.pillars.creatorsAudience,
      title: t.home.pillars.creatorsTitle,
      description: t.home.pillars.creatorsDesc,
    },
    {
      ...topToolCards[3],
      audience: t.home.pillars.developersAudience,
      title: t.home.pillars.developersTitle,
      description: t.home.pillars.developersDesc,
    },
  ];
  return (
    <div className="page-width">
      <div className={styles.pillars}>
        {translatedCards.map((card) => (
          <Link
            key={card.id}
            href={card.href}
            prefetch={false}
            className={styles.pillar}
            data-pillar={card.id}
            data-mascot-zone="pillar-card"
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
