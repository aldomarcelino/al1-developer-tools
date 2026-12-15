"use client";

import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n/context";
import {
  ArrowUpRight,
  Check,
  Crop,
  BookOpen,
  CalendarDays,
  GraduationCap,
  ScanLine,
  Video,
} from "lucide-react";
import { availableTools } from "@/config/tools";
import styles from "../discovery.module.css";

function GraduationPlannerPreview({ unit }: { unit: string }) {
  return (
    <div className={styles.preview}>
      <div className={styles.previewBar}>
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
    <div className={styles.cropPreview}>
      <div className={styles.cropStage}>
        <svg
          className={styles.cropArtwork}
          viewBox="0 0 320 180"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <rect width="320" height="180" fill={BRAND_COLORS.surface} />
          <path
            d="M0 45H320M0 90H320M0 135H320M64 0V180M128 0V180M192 0V180M256 0V180"
            stroke="var(--ink)"
            strokeOpacity="0.08"
          />
          <circle
            cx="244"
            cy="50"
            r="26"
            fill="var(--palette-lime)"
            stroke="var(--ink)"
            strokeWidth="2"
          />
          <path
            d="M28 152L108 66L172 132L214 94L292 152H28Z"
            fill="var(--palette-orange)"
            stroke="var(--ink)"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M132 152L214 82L292 152H132Z"
            fill="var(--palette-lilac)"
            stroke="var(--ink)"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <rect
            x="16"
            y="14"
            width="64"
            height="20"
            rx="10"
            fill="var(--palette-green)"
            stroke="var(--ink)"
            strokeWidth="1.5"
          />
          <circle cx="28" cy="24" r="3" fill="var(--ink)" />
          <rect x="36" y="22.5" width="32" height="3" rx="1.5" fill="var(--ink)" />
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

function RecordingTimer() {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSeconds((previous) => (previous + 1) % 61);
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  return <span>REC 00:{String(seconds).padStart(2, "0")}</span>;
}

function ScreenRecorderPreview() {
  return (
    <div className={styles.recorderPreview} aria-hidden="true">
      <div className={styles.recorderTop}>
        <span className={styles.recorderRec}>
          <span className={styles.recorderDot} />
          <RecordingTimer />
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
