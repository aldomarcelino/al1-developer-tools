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
  multiple?: boolean;
  onFiles: (files: File[]) => void;
  buttonLabel?: string;
  buttonIcon?: ReactNode;
  buttonVariant?: ActionButtonProps["variant"];
  /** Extra controls, or a custom picker for the embedded variant. */
  actions?: ReactNode;
  privacyLabel?: ReactNode | false;
  showBackgroundShapes?: boolean;
  disabled?: boolean;
  loading?: boolean;
  hidden?: boolean;
  label?: string;
  inputLabel?: string;
  /** Keeps an external Add more button connected even when this area is hidden. */
  inputRef?: RefObject<HTMLInputElement | null>;
  className?: string;
};

function inferFileKind(
  accept: string,
  explicit?: DropAreaProps["fileKind"]
): "pdf" | "image" | "csv" | "archive" | "doc" | null {
  if (explicit) return explicit;
  const a = accept.toLowerCase();
  if (a.includes("pdf")) return "pdf";
  if (a.includes("csv") || a.includes("tsv")) return "csv";
  if (
    a.includes("image") ||
    a.includes("jpg") ||
    a.includes("png") ||
    a.includes("webp") ||
    a.includes("heic")
  )
    return "image";
  if (a.includes("zip")) return "archive";
  if (a.includes("doc") || a.includes("md")) return "doc";
  return null;
}

function GeoFileBadge({
  kind,
  accept,
}: {
  kind: "pdf" | "image" | "csv" | "archive" | "doc";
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
      lower.includes("png") && lower.includes("webp")
        ? "JPG · PNG"
        : lower.includes("heic")
          ? "HEIC"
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

  const tag = kind === "archive" ? "ZIP" : "DOC";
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
  multiple = false,
  onFiles,
  buttonLabel,
  buttonIcon = <Upload size={15} />,
  buttonVariant = "primary",
  actions,
  privacyLabel,
  showBackgroundShapes = true,
  disabled = false,
  loading = false,
  hidden = false,
  label,
  inputLabel,
  inputRef,
  className = "",
}: DropAreaProps) {
  const { t } = useI18n();
  const copy = t.fileDrop;
  const embedded = variant === "embedded";
  const chooseFilesLabel = buttonLabel ?? copy.choose;
  const regionLabel = label ?? copy.region;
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
  const defaultPrivacyLabel =
    privacyLabel === false
      ? null
      : (privacyLabel ?? (multiple ? copy.privacyMultiple : copy.privacySingle));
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
      data-dragging={dragging && !unavailable}
      data-disabled={disabled || loading}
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
          {showBackgroundShapes ? (
            <div className={styles.geoShapes} aria-hidden="true">
              <span className={styles.geoTopOrb} />
              <span className={styles.geoBottomArc} />
              <span className={styles.geoBottomOrb} />
              <span className={styles.geoLeftNotch} />
              {resolvedKind ? (
                <span className={styles.geoTypeBadge}>
                  <GeoFileBadge kind={resolvedKind} accept={accept} />
                </span>
              ) : null}
            </div>
          ) : null}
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
          {defaultPrivacyLabel ? (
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
