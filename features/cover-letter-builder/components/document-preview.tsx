"use client";

import { TextField, TextAreaField } from "@/components/ui/text-field";
import { useState, type CSSProperties } from "react";
import { RefreshCw } from "lucide-react";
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
    <section className={local.previewStage} aria-label={copy.livePreviewTitle}>
      <div
        id="cover-letter-paper"
        className={local.paperSheet}
        tabIndex={-1}
        style={
          {
            "--paper-width": `${paperWidthPx}px`,
            "--paper-height": `${paperMinHeightPx}px`,
            "--paper-margin": `${marginPx}px`,
            color: BRAND_COLORS.ink,
            fontFamily: fontStack,
            fontSize: `${doc.styling.fontSizePt}pt`,
            lineHeight: doc.styling.lineHeight,
          } as CSSProperties
        }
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
          <div
            style={{
              fontSize: `${doc.styling.fontSizePt + 7}pt`,
              fontWeight: 800,
              letterSpacing: "-0.3px",
            }}
          >
            {doc.applicant.fullName.trim() || copy.placeholderName}
          </div>
          {doc.applicant.professionalTitle.trim() && (
            <div
              style={{
                fontSize: `${doc.styling.fontSizePt + 1}pt`,
                color: BRAND_COLORS.muted,
                marginTop: "2px",
              }}
            >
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
        <div
          style={{ marginBottom: `${doc.styling.paragraphSpacingPx}px`, fontWeight: 700 }}
        >
          <div className={local.printOnly}>{doc.greeting}</div>
          {editingId === "greeting" ? (
            <TextField
              className={local.paperInput}
              fieldClassName={local.noPrint}
              aria-label={copy.greetingLabel}
              value={doc.greeting}
              autoFocus
              onBlur={() => setEditingId(null)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === "Escape")
                  event.currentTarget.blur();
              }}
              onChange={(e) => onEditGreeting(e.target.value)}
              standalone
            />
          ) : (
            <button
              type="button"
              className={`${local.editableBlock} ${local.noPrint}`}
              onClick={() => setEditingId("greeting")}
              aria-label={copy.greetingLabel}
            >
              {doc.greeting || copy.greetingLabel}
            </button>
          )}
        </div>

        {/* Body Sections */}
        {doc.sections.map((sec) => {
          if (!sec.enabled) return null;
          const isEditing = editingId === sec.id;
          return (
            <div
              key={sec.id}
              className={!sec.body.trim() ? local.noPrint : undefined}
              style={{
                marginBottom: `${doc.styling.paragraphSpacingPx}px`,
                position: "relative",
              }}
            >
              <div className={local.printOnly} style={{ whiteSpace: "pre-wrap" }}>
                {sec.body}
              </div>
              {isEditing ? (
                <div className={`${local.formGroup} ${local.noPrint}`}>
                  <TextAreaField
                    className={local.paragraphInput}
                    aria-label={copy.paragraphLabels[sec.id]}
                    standalone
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
                <button
                  type="button"
                  className={`${local.editableBlock} ${local.noPrint}`}
                  onClick={() => setEditingId(sec.id)}
                  aria-label={copy.paragraphLabels[sec.id]}
                >
                  {sec.body.trim() || (
                    <span style={{ color: BRAND_COLORS.muted, fontStyle: "italic" }}>
                      {copy.paragraphLabels[sec.id]}
                    </span>
                  )}
                </button>
              )}
            </div>
          );
        })}

        {/* Sign-off & Signature */}
        <div style={{ marginTop: "18px" }}>
          <div className={local.printOnly}>{doc.signOff}</div>
          {editingId === "signOff" ? (
            <TextField
              className={local.paperInput}
              fieldClassName={local.noPrint}
              aria-label={copy.signOffLabel}
              value={doc.signOff}
              autoFocus
              onBlur={() => setEditingId(null)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === "Escape")
                  event.currentTarget.blur();
              }}
              onChange={(e) => onEditSignOff(e.target.value)}
              standalone
            />
          ) : (
            <button
              type="button"
              className={`${local.editableBlock} ${local.noPrint}`}
              onClick={() => setEditingId("signOff")}
              aria-label={copy.signOffLabel}
            >
              {doc.signOff || copy.signOffLabel}
            </button>
          )}

          {doc.styling.showSignature && (
            <div style={{ marginTop: "24px", fontWeight: 700 }}>
              {doc.applicant.fullName.trim() || copy.placeholderName}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
