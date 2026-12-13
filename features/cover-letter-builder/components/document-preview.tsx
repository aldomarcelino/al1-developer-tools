"use client";

import { TextField } from "@/components/ui/text-field";
import { useState } from "react";
import { Maximize2, Minimize2, RefreshCw, ZoomIn, ZoomOut } from "lucide-react";
import { BRAND_COLORS } from "@/lib/brand-colors";
import { useI18n } from "@/lib/i18n/context";
import { getContactLineItems } from "../lib/export";
import type { CoverLetterDocument, DocumentSectionId } from "../lib/types";
import { formatDocumentDate } from "../lib/writing-engine";
import local from "../styles.module.css";

interface DocumentPreviewProps {
  doc: CoverLetterDocument;
  onEditSection: (id: DocumentSectionId, body: string) => void;
  onRegenerateSection: (id: DocumentSectionId) => void;
  onEditGreeting: (greeting: string) => void;
  onEditSignOff: (signOff: string) => void;
}

function accentColor(token: CoverLetterDocument["styling"]["accentToken"]): string {
  switch (token) {
    case "orange":
      return BRAND_COLORS.orange;
    case "green":
      return BRAND_COLORS.green;
    case "lilac":
      return BRAND_COLORS.lilac;
    default:
      return BRAND_COLORS.ink;
  }
}

export function DocumentPreview({
  doc,
  onEditSection,
  onRegenerateSection,
  onEditGreeting,
  onEditSignOff,
}: DocumentPreviewProps) {
  const { t } = useI18n();
  const copy = t.coverLetterBuilder;
  const [zoom, setZoom] = useState(0.85);
  const [fullscreen, setFullscreen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const paperWidthPx = doc.styling.paperSize === "letter" ? 816 : 794; // ~96 DPI
  const paperMinHeightPx = doc.styling.paperSize === "letter" ? 1056 : 1123;
  const marginPx = Math.round(doc.styling.marginMm * 3.78);
  const fontStack =
    doc.styling.fontFamily === "serif"
      ? 'Georgia, "Times New Roman", serif'
      : doc.styling.fontFamily === "mono"
        ? "var(--font-code)"
        : "var(--font-ui)";

  const contacts = getContactLineItems(doc);
  const accent = accentColor(doc.styling.accentToken);

  return (
    <section
      className={`${local.previewStage} ${fullscreen ? local.previewFullscreen : ""}`}
      aria-label={copy.livePreviewTitle}
    >
      <div className={`${local.row} ${local.noPrint}`} style={{ justifyContent: "space-between" }}>
        <strong style={{ fontSize: "13px" }}>
          {copy.livePreviewTitle} ({doc.styling.paperSize.toUpperCase()})
        </strong>
        <div className={local.row}>
          <button
            type="button"
            className={local.btnSmall}
            onClick={() => setZoom((z) => Math.max(0.5, Math.round((z - 0.1) * 10) / 10))}
            aria-label={copy.zoomOut}
          >
            <ZoomOut size={14} />
          </button>
          <span style={{ fontSize: "12px", fontFamily: "var(--font-code)", fontWeight: 700 }}>
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            className={local.btnSmall}
            onClick={() => setZoom((z) => Math.min(1.3, Math.round((z + 0.1) * 10) / 10))}
            aria-label={copy.zoomIn}
          >
            <ZoomIn size={14} />
          </button>
          <button
            type="button"
            className={local.btnSmall}
            onClick={() => setZoom(0.85)}
          >
            {copy.fitWidth}
          </button>
          <button
            type="button"
            className={local.btnSmall}
            onClick={() => setFullscreen((prev) => !prev)}
            aria-label={fullscreen ? copy.exitFullscreen : copy.fullscreen}
          >
            {fullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </div>
      </div>

      <div className={local.paperViewport}>
        <div
          className={local.paperSheet}
          style={{
            width: `${paperWidthPx}px`,
            minHeight: `${paperMinHeightPx}px`,
            padding: `${marginPx}px`,
            backgroundColor: BRAND_COLORS.surface,
            color: BRAND_COLORS.ink,
            fontFamily: fontStack,
            fontSize: `${doc.styling.fontSizePt}pt`,
            lineHeight: doc.styling.lineHeight,
            transform: `scale(${zoom})`,
            marginBottom: `${Math.round((zoom - 1) * paperMinHeightPx)}px`,
          }}
        >
          {/* Creative accent bar if selected template is creative-professional */}
          {doc.styling.visualTemplate === "creative-professional" && (
            <div
              style={{
                height: "6px",
                borderRadius: "999px",
                backgroundColor: accent,
                marginBottom: "18px",
              }}
            />
          )}

          {/* Header */}
          <header
            style={{
              textAlign: doc.styling.headerAlign,
              paddingBottom: "14px",
              marginBottom: "18px",
              borderBottom: `2px solid ${accent}`,
            }}
          >
            <div style={{ fontSize: `${doc.styling.fontSizePt + 7}pt`, fontWeight: 800, letterSpacing: "-0.3px" }}>
              {doc.applicant.fullName.trim() || copy.placeholderName}
            </div>
            {doc.applicant.professionalTitle.trim() && (
              <div style={{ fontSize: `${doc.styling.fontSizePt + 1}pt`, color: BRAND_COLORS.muted, marginTop: "2px" }}>
                {doc.applicant.professionalTitle}
              </div>
            )}
            {contacts.length > 0 && (
              <div
                style={{
                  fontSize: `${Math.max(8.5, doc.styling.fontSizePt - 1.5)}pt`,
                  color: BRAND_COLORS.muted,
                  marginTop: "6px",
                  display: doc.styling.contactLayout === "stacked" ? "grid" : "block",
                  gap: "2px",
                }}
              >
                {doc.styling.contactLayout === "stacked"
                  ? contacts.map((c) => <div key={c}>{c}</div>)
                  : contacts.join("  |  ")}
              </div>
            )}
          </header>

          {/* Date */}
          <div style={{ color: BRAND_COLORS.muted, marginBottom: "14px" }}>
            {formatDocumentDate(doc.language, doc.styling.dateFormat)}
          </div>

          {/* Recipient */}
          {(doc.job.hiringManagerName.trim() || doc.job.companyName.trim()) && (
            <div style={{ marginBottom: "16px" }}>
              {doc.job.hiringManagerName.trim() && (
                <div style={{ fontWeight: 700 }}>{doc.job.hiringManagerName}</div>
              )}
              {doc.job.companyName.trim() && <div>{doc.job.companyName}</div>}
              {doc.job.companyLocation.trim() && (
                <div style={{ color: BRAND_COLORS.muted }}>{doc.job.companyLocation}</div>
              )}
            </div>
          )}

          {/* Greeting */}
          <div style={{ marginBottom: `${doc.styling.paragraphSpacingPx}px`, fontWeight: 700 }}>
            {editingId === "greeting" ? (
              <TextField
                className={local.input}
                value={doc.greeting}
                autoFocus
                onBlur={() => setEditingId(null)}
                onChange={(e) => onEditGreeting(e.target.value)}
                standalone
              />
            ) : (
              <div
                className={local.editableBlock}
                onClick={() => setEditingId("greeting")}
                title={copy.clickToEdit}
              >
                {doc.greeting}
              </div>
            )}
          </div>

          {/* Body Sections */}
          {doc.sections.map((sec) => {
            if (!sec.enabled) return null;
            const isEditing = editingId === sec.id;
            return (
              <div
                key={sec.id}
                style={{ marginBottom: `${doc.styling.paragraphSpacingPx}px`, position: "relative" }}
              >
                {isEditing ? (
                  <div style={{ display: "grid", gap: "6px" }}>
                    <textarea
                      className={local.textarea}
                      style={{
                        backgroundColor: BRAND_COLORS.surface,
                        color: BRAND_COLORS.ink,
                        minHeight: "110px",
                      }}
                      value={sec.body}
                      autoFocus
                      onChange={(e) => onEditSection(sec.id, e.target.value)}
                    />
                    <div className={local.row}>
                      <button
                        type="button"
                        className={local.btnSmall}
                        onClick={() => setEditingId(null)}
                      >
                        {copy.doneEditing}
                      </button>
                      <button
                        type="button"
                        className={local.btnSmall}
                        onClick={() => {
                          if (
                            !sec.manuallyEdited ||
                            window.confirm(copy.confirmRegenerateEdited)
                          ) {
                            onRegenerateSection(sec.id);
                          }
                        }}
                      >
                        <RefreshCw size={12} />
                        {copy.regenerateSection}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    className={local.editableBlock}
                    onClick={() => setEditingId(sec.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") setEditingId(sec.id);
                    }}
                    title={copy.clickToEdit}
                  >
                    {sec.body.trim() ? (
                      <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{sec.body}</p>
                    ) : (
                      <p style={{ margin: 0, color: BRAND_COLORS.muted, fontStyle: "italic" }}>
                        {copy.emptyParagraphHint}
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {/* Sign-off & Signature */}
          <div style={{ marginTop: "18px" }}>
            {editingId === "signOff" ? (
              <TextField
                className={local.input}
                value={doc.signOff}
                autoFocus
                onBlur={() => setEditingId(null)}
                onChange={(e) => onEditSignOff(e.target.value)}
                standalone
              />
            ) : (
              <div
                className={local.editableBlock}
                onClick={() => setEditingId("signOff")}
                title={copy.clickToEdit}
              >
                {doc.signOff}
              </div>
            )}

            {doc.styling.showSignature && (
              <div style={{ marginTop: "24px", fontWeight: 700 }}>
                {doc.applicant.fullName.trim() || copy.placeholderName}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
