"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { useI18n } from "@/lib/i18n/context";
import { Lock, Upload } from "lucide-react";
import { ActionButton, type ActionButtonProps } from "./action-button";
import styles from "./drop-area.module.css";

export type DropAreaProps = {
  title: ReactNode;
  description?: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  iconTone?: "green" | "orange" | "lime" | "lilac";
  variant?: "inline" | "stacked" | "compact" | "centered" | "embedded";
  /** Content inside a caller-styled drop target when using the embedded variant. */
  children?: ReactNode;
  accept: string;
  fileKind?: "pdf" | "image" | "csv" | "archive" | "doc";
  /** Override auto-extracted format chips, or pass false to hide them. */
  formatBadges?: string[] | false;
  /** Allow pasting files (Ctrl/Cmd+V) when focus is inside the drop area. Defaults to true. */
  enablePaste?: boolean;
  multiple?: boolean;
  onFiles: (files: File[]) => void;
  buttonLabel?: string;
  buttonIcon?: ReactNode;
  buttonVariant?: ActionButtonProps["variant"];
  /** Extra controls, or a custom picker for the embedded variant. */
  actions?: ReactNode;
  privacyLabel?: ReactNode | false;
  showBackgroundShapes?: boolean;
  /** Background mascot image path, or false to hide it. Picks a default mascot once when omitted. */
  mascotSrc?: string | false;
  disabled?: boolean;
  loading?: boolean;
  hidden?: boolean;
  label?: string;
  inputLabel?: string;
  /** Keeps an external Add more button connected even when this area is hidden. */
  inputRef?: RefObject<HTMLInputElement | null>;
  className?: string;
};

const DEFAULT_MASCOTS = [
  "/mascot/ramu.webp",
  "/mascot/ramu-content-creator-v2.webp",
  "/mascot/ramu-developer-v2.webp",
  "/mascot/ramu-mahasiswa-v2.webp",
  "/mascot/ramu-jobseeker.webp",
  "/mascot/ramu-designer.webp",
  "/mascot/ramu-tool-master-v2.webp",
  "/mascot/ramu-learning-v2.webp",
  "/mascot/ramu-loading.webp",
] as const;

const MIME_FORMAT_MAP: Record<string, string> = {
  "application/pdf": "PDF",
  "image/jpeg": "JPG",
  "image/png": "PNG",
  "image/webp": "WEBP",
  "image/gif": "GIF",
  "image/svg+xml": "SVG",
  "image/avif": "AVIF",
  "image/heic": "HEIC",
  "image/heif": "HEIF",
  "image/jxl": "JXL",
  "text/csv": "CSV",
  "text/tab-separated-values": "TSV",
  "text/markdown": "MD",
  "application/json": "JSON",
  "application/zip": "ZIP",
  "application/x-zip-compressed": "ZIP",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "DOCX",
  "application/msword": "DOC",
  "video/mp4": "MP4",
  "video/webm": "WEBM",
  "audio/mpeg": "MP3",
  "audio/wav": "WAV",
};

function extractFormatBadges(
  accept: string,
  explicit?: DropAreaProps["formatBadges"]
): string[] {
  if (explicit === false) return [];
  if (Array.isArray(explicit)) return explicit.slice(0, 5);
  if (!accept) return [];

  const tokens = accept
    .split(",")
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);

  const seen = new Set<string>();
  const badges: string[] = [];

  const add = (label: string) => {
    const normalized = label === "JPEG" ? "JPG" : label;
    if (!seen.has(normalized) && badges.length < 5) {
      seen.add(normalized);
      badges.push(normalized);
    }
  };

  for (const token of tokens) {
    if (token.startsWith(".")) {
      const ext = token.slice(1).toUpperCase();
      if (ext && ext.length <= 5) add(ext);
    } else if (MIME_FORMAT_MAP[token]) {
      add(MIME_FORMAT_MAP[token]);
    } else if (token.endsWith("/*")) {
      const category = token.slice(0, -2).toUpperCase();
      if (category && tokens.length === 1) add(category);
    }
  }

  return badges;
}

function inferFileKind(
  accept: string,
  explicit?: DropAreaProps["fileKind"]
): "pdf" | "image" | "csv" | "archive" | "doc" | "media" | null {
  if (explicit) return explicit;
  const a = accept.toLowerCase();
  if (a.includes("pdf")) return "pdf";
  if (a.includes("csv") || a.includes("tsv")) return "csv";
  if (
    a.includes("image") ||
    a.includes("svg") ||
    a.includes("jpg") ||
    a.includes("png") ||
    a.includes("webp") ||
    a.includes("heic")
  )
    return "image";
  if (
    a.includes("video") ||
    a.includes("audio") ||
    a.includes("mp4") ||
    a.includes("mp3")
  )
    return "media";
  if (a.includes("zip")) return "archive";
  if (a.includes("doc") || a.includes("md")) return "doc";
  return null;
}

function GeoFileBadge({
  kind,
  accept,
}: {
  kind: "pdf" | "image" | "csv" | "archive" | "doc" | "media";
  accept: string;
}) {
  const lower = accept.toLowerCase();
  if (kind === "pdf") {
    return (
      <svg viewBox="0 0 120 140" className={styles.geoTypeSvg} aria-hidden="true">
        <path
          d="M16 10 H80 L104 34 V130 H16 Z"
          fill="var(--surface)"
          stroke="var(--ink)"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path
          d="M80 10 V34 H104"
          fill="var(--palette-lime)"
          stroke="var(--ink)"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <rect
          x="26"
          y="56"
          width="68"
          height="28"
          rx="14"
          fill="var(--palette-orange)"
          stroke="var(--ink)"
          strokeWidth="2.5"
        />
        <text
          x="60"
          y="75"
          textAnchor="middle"
          fill="var(--ink)"
          fontSize="16"
          fontWeight="800"
          fontFamily="var(--font-code)"
        >
          PDF
        </text>
        <line
          x1="28"
          y1="100"
          x2="90"
          y2="100"
          stroke="var(--ink)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <line
          x1="28"
          y1="112"
          x2="72"
          y2="112"
          stroke="var(--ink)"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (kind === "image") {
    const label =
      lower.includes("svg") && !lower.includes("png") && !lower.includes("jpg")
        ? "SVG"
        : lower.includes("png") && lower.includes("webp")
          ? "JPG · PNG"
          : lower.includes("heic")
            ? "HEIC"
            : lower.includes("png") && !lower.includes("jpg")
              ? "PNG"
              : lower.includes("webp") && !lower.includes("jpg")
                ? "WEBP"
                : "JPEG";
    return (
      <svg viewBox="0 0 132 120" className={styles.geoTypeSvg} aria-hidden="true">
        <rect
          x="10"
          y="10"
          width="112"
          height="96"
          rx="14"
          fill="var(--surface)"
          stroke="var(--ink)"
          strokeWidth="3"
        />
        <circle
          cx="38"
          cy="38"
          r="10"
          fill="var(--palette-lime)"
          stroke="var(--ink)"
          strokeWidth="2.5"
        />
        <path
          d="M20 84 L50 52 L74 74 L92 58 L112 84 Z"
          fill="var(--palette-green)"
          stroke="var(--ink)"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <rect
          x="22"
          y="78"
          width="88"
          height="24"
          rx="12"
          fill="var(--palette-lilac)"
          stroke="var(--ink)"
          strokeWidth="2.5"
        />
        <text
          x="66"
          y="94"
          textAnchor="middle"
          fill="var(--ink)"
          fontSize="11.5"
          fontWeight="800"
          fontFamily="var(--font-code)"
        >
          {label}
        </text>
      </svg>
    );
  }

  if (kind === "csv") {
    return (
      <svg viewBox="0 0 132 120" className={styles.geoTypeSvg} aria-hidden="true">
        <rect
          x="10"
          y="12"
          width="112"
          height="96"
          rx="12"
          fill="var(--surface)"
          stroke="var(--ink)"
          strokeWidth="3"
        />
        <rect
          x="10"
          y="12"
          width="112"
          height="28"
          rx="10"
          fill="var(--palette-lime)"
          stroke="var(--ink)"
          strokeWidth="3"
        />
        <line x1="10" y1="64" x2="122" y2="64" stroke="var(--ink)" strokeWidth="2.5" />
        <line x1="10" y1="86" x2="122" y2="86" stroke="var(--ink)" strokeWidth="2.5" />
        <line x1="48" y1="40" x2="48" y2="108" stroke="var(--ink)" strokeWidth="2.5" />
        <line x1="86" y1="40" x2="86" y2="108" stroke="var(--ink)" strokeWidth="2.5" />
        <text
          x="66"
          y="31"
          textAnchor="middle"
          fill="var(--ink)"
          fontSize="13"
          fontWeight="800"
          fontFamily="var(--font-code)"
        >
          CSV · TSV
        </text>
      </svg>
    );
  }

  const tag =
    kind === "archive"
      ? "ZIP"
      : kind === "media"
        ? lower.includes("audio") && !lower.includes("video")
          ? "AUDIO"
          : "MEDIA"
        : "DOC";
  return (
    <svg viewBox="0 0 120 130" className={styles.geoTypeSvg} aria-hidden="true">
      <rect
        x="14"
        y="12"
        width="92"
        height="106"
        rx="14"
        fill="var(--surface)"
        stroke="var(--ink)"
        strokeWidth="3"
      />
      <rect
        x="26"
        y="50"
        width="68"
        height="28"
        rx="14"
        fill="var(--palette-green)"
        stroke="var(--ink)"
        strokeWidth="2.5"
      />
      <text
        x="60"
        y="69"
        textAnchor="middle"
        fill="var(--ink)"
        fontSize="15"
        fontWeight="800"
        fontFamily="var(--font-code)"
      >
        {tag}
      </text>
    </svg>
  );
}

/** Shared intake UI. File validation and processing remain with the calling feature.
 * All dropped files reach onFiles, including in single-file mode, so callers can
 * explain an invalid multi-file drop instead of silently discarding files.
 */
export function DropArea({
  title,
  description,
  hint,
  icon,
  iconTone = "green",
  variant = "inline",
  children,
  accept,
  fileKind,
  formatBadges,
  enablePaste = true,
  multiple = false,
  onFiles,
  buttonLabel,
  buttonIcon = <Upload size={15} />,
  buttonVariant = "primary",
  actions,
  privacyLabel,
  showBackgroundShapes = true,
  mascotSrc,
  disabled = false,
  loading = false,
  hidden = false,
  label,
  inputLabel,
  inputRef,
  className = "",
}: DropAreaProps) {
  const { locale, t } = useI18n();
  const copy = t.fileDrop;
  const embedded = variant === "embedded";
  const chooseFilesLabel = buttonLabel ?? copy.choose;
  const regionLabel = label ?? copy.region;
  const dragReleaseLabel =
    locale === "id" ? "Lepaskan untuk menambahkan file" : "Release to drop files";
  const internalInput = useRef<HTMLInputElement>(null);
  const picker = inputRef ?? internalInput;
  const depth = useRef(0);
  const [dragging, setDragging] = useState(false);
  const id = useId();
  const unavailable = disabled || loading;
  useEffect(() => {
    if (unavailable || hidden) {
      depth.current = 0;
      setDragging(false);
    }
  }, [unavailable, hidden]);
  const resolvedKind = inferFileKind(accept, fileKind);
  const resolvedFormats = extractFormatBadges(accept, formatBadges);
  const [mascotIndex, setMascotIndex] = useState<number | null>(null);
  const usesDefaultMascot = !embedded && !hidden && mascotSrc === undefined;

  useEffect(() => {
    if (usesDefaultMascot) {
      setMascotIndex(
        (index) => index ?? Math.floor(Math.random() * DEFAULT_MASCOTS.length)
      );
    }
  }, [usesDefaultMascot]);

  const defaultMascot = mascotIndex === null ? null : DEFAULT_MASCOTS[mascotIndex];
  const resolvedMascotSrc = mascotSrc === false ? null : (mascotSrc ?? defaultMascot);
  const hasMascot = !embedded && mascotSrc !== false;
  const defaultPrivacyLabel =
    privacyLabel === false
      ? null
      : (privacyLabel ?? (multiple ? copy.privacyMultiple : copy.privacySingle));
  const showFooterBar =
    variant === "stacked" && (resolvedFormats.length > 0 || Boolean(defaultPrivacyLabel));
  const choose = () => {
    if (!unavailable) picker.current?.click();
  };
  const chooseButton = (
    <ActionButton
      variant={buttonVariant}
      loading={loading}
      disabled={disabled}
      onClick={choose}
      aria-describedby={
        embedded
          ? undefined
          : [description ? `${id}-description` : "", hint ? `${id}-hint` : ""]
              .filter(Boolean)
              .join(" ") || undefined
      }
      data-drop-picker=""
    >
      {buttonIcon}
      {chooseFilesLabel}
    </ActionButton>
  );
  return (
    <section
      className={
        embedded ? className : `${styles.root} ${styles[variant]} ${className}`.trim()
      }
      aria-label={regionLabel}
      aria-busy={loading || undefined}
      hidden={hidden}
      data-tone={embedded ? undefined : iconTone}
      data-has-mascot={hasMascot || undefined}
      data-dragging={dragging && !unavailable}
      data-loading={loading || undefined}
      data-disabled={disabled || loading}
      onPaste={(event) => {
        if (!enablePaste || unavailable) return;
        const pastedFiles = Array.from(event.clipboardData?.files ?? []);
        if (!pastedFiles.length) return;
        event.preventDefault();
        onFiles(pastedFiles);
      }}
      onDragEnter={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        event.stopPropagation();
        if (!unavailable) {
          depth.current++;
          setDragging(true);
        }
      }}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        event.stopPropagation();
        event.dataTransfer.dropEffect = unavailable ? "none" : "copy";
      }}
      onDragLeave={(event) => {
        if (!depth.current) return;
        event.stopPropagation();
        depth.current = Math.max(0, depth.current - 1);
        if (!depth.current) setDragging(false);
      }}
      onDrop={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        // Do not let a page-level drop target process the same files twice.
        event.preventDefault();
        event.stopPropagation();
        depth.current = 0;
        setDragging(false);
        if (!unavailable && event.dataTransfer.files.length)
          onFiles(Array.from(event.dataTransfer.files));
      }}
    >
      {embedded ? (
        <>
          {children}
          {actions ?? chooseButton}
        </>
      ) : (
        <>
          {/* The surface label opens the same input; the visible button supplies keyboard
          access. Both are siblings of the optional secondary action controls. */}
          <label htmlFor={`${id}-input`} className={styles.surface} aria-hidden="true" />
          {resolvedMascotSrc ? (
            <div className={styles.mascotBackdrop} aria-hidden="true">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={resolvedMascotSrc}
                alt=""
                className={styles.mascotImage}
                loading="lazy"
                decoding="async"
                draggable={false}
              />
            </div>
          ) : null}
          <div className={styles.frameHandles} aria-hidden="true">
            <span className={`${styles.handle} ${styles.handleTl}`} />
            <span className={`${styles.handle} ${styles.handleTr}`} />
            <span className={`${styles.handle} ${styles.handleBl}`} />
            <span className={`${styles.handle} ${styles.handleBr}`} />
          </div>
          {showBackgroundShapes ? (
            <div className={styles.geoShapes} aria-hidden="true">
              <span className={styles.geoCapsule} />
              <span className={styles.geoSpark} />
              <span className={styles.geoInkRing} />
              <span className={styles.geoCornerLime} />
              <span className={styles.geoCornerGreen} />
              {resolvedKind ? (
                <span className={styles.geoTypeBadge}>
                  <GeoFileBadge kind={resolvedKind} accept={accept} />
                </span>
              ) : null}
            </div>
          ) : null}
          <div className={styles.dragBanner} aria-hidden="true">
            <span className={styles.dragBannerDot} />
            <span>{dragReleaseLabel}</span>
          </div>
          <div className={styles.intro}>
            {icon ? (
              <span className={styles.icon} data-tone={iconTone} aria-hidden="true">
                {icon}
              </span>
            ) : null}
            <div className={styles.copy}>
              <h2 className={styles.title}>{title}</h2>
              {description ? (
                <p id={`${id}-description`} className={styles.description}>
                  {description}
                </p>
              ) : null}
            </div>
          </div>
          <div className={styles.actions}>
            {chooseButton}
            {actions}
          </div>
          {hint ? (
            <div id={`${id}-hint`} className={styles.hint}>
              {hint}
            </div>
          ) : null}
          {showFooterBar ? (
            <div className={styles.footerBar}>
              {resolvedFormats.length > 0 ? (
                <div className={styles.formatStrip}>
                  {resolvedFormats.map((fmt) => (
                    <span key={fmt} className={styles.formatChip}>
                      {fmt}
                    </span>
                  ))}
                </div>
              ) : null}
              {resolvedFormats.length > 0 && defaultPrivacyLabel ? (
                <span className={styles.connector} aria-hidden="true" />
              ) : null}
              {defaultPrivacyLabel ? (
                <div className={styles.privacyTag}>
                  <Lock size={11} aria-hidden="true" />
                  <span>{defaultPrivacyLabel}</span>
                </div>
              ) : null}
            </div>
          ) : defaultPrivacyLabel ? (
            <div className={styles.privacyTag}>
              <Lock size={11} aria-hidden="true" />
              <span>{defaultPrivacyLabel}</span>
            </div>
          ) : null}
        </>
      )}
      <input
        id={`${id}-input`}
        ref={picker}
        type="file"
        hidden
        accept={accept}
        multiple={multiple}
        disabled={disabled || loading}
        aria-label={inputLabel ?? chooseFilesLabel}
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = "";
          if (!unavailable && files.length) onFiles(files);
        }}
      />
    </section>
  );
}
