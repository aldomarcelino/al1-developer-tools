"use client";

import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import React, { useState } from "react";
import { X, AlertTriangle, CheckCircle2, Info, Download, Wrench } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { downloadBlob } from "@/lib/browser/download";
import { useI18n } from "@/lib/i18n/context";
import { parseDbml, serializeToDbml } from "../lib/dbml";
import { exportSchemaPng, generateMarkdownDocs, generateSchemaSvg } from "../lib/export-diagram";
import { generateSql } from "../lib/sql-generator";
import { importSqlDdl } from "../lib/sql-importer";
import { parseSchemaProject, SCHEMA_TEMPLATES, serializeSchemaProject } from "../lib/templates";
import type { SchemaProject, ValidationIssue } from "../lib/types";
import s from "../styles.module.css";

export function TemplatesModal({
  open,
  onClose,
  onSelectTemplate,
}: {
  open: boolean;
  onClose: () => void;
  onSelectTemplate: (project: SchemaProject) => void;
}) {
  const { t } = useI18n();
  const copy = t.databaseSchemaDesigner.modals;
  if (!open) return null;
  return (
    <div className={s.modalBackdrop} role="dialog" aria-modal="true" aria-label={copy.templatesAria} onClick={onClose}>
      <div className={s.modalCard} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <strong style={{ fontSize: "1.05rem" }}>{copy.templatesTitle}</strong>
          <button type="button" className={s.iconBtn} onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <div className={s.templateGrid}>
          {SCHEMA_TEMPLATES.map((tpl) => (
            <div key={tpl.id} className={s.templateCard}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <strong style={{ fontSize: "0.9rem" }}>{tpl.name}</strong>
                <span className={s.badgePill} style={{ background: `var(--palette-${tpl.accent === "pink" ? "lilac" : tpl.accent})` }}>
                  {copy.tableBadge.replace("{count}", String(tpl.tableCount))}
                </span>
              </div>
              <p style={{ fontSize: "0.78rem", color: "var(--muted)", margin: 0, flex: 1 }}>
                {tpl.description}
              </p>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: "0.72rem", fontWeight: 700 }}>{tpl.complexity}</span>
                <ActionButton
                  variant="primary"
                  onClick={() => {
                    onSelectTemplate(tpl.build());
                    onClose();
                  }}
                >
                  {copy.useTemplate}
                </ActionButton>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ImportModal({
  open,
  onClose,
  onApplyImport,
}: {
  open: boolean;
  onClose: () => void;
  onApplyImport: (
    result: { tables: SchemaProject["tables"]; relationships: SchemaProject["relationships"]; project?: SchemaProject },
    mode: "replace" | "merge"
  ) => void;
}) {
  const { t } = useI18n();
  const copy = t.databaseSchemaDesigner.modals;
  const [format, setFormat] = useState<"sql" | "dbml" | "json">("sql");
  const [text, setText] = useState("");
  const [mode, setMode] = useState<"replace" | "merge">("replace");
  const [preview, setPreview] = useState<{
    tables: SchemaProject["tables"];
    relationships: SchemaProject["relationships"];
    project?: SchemaProject;
    warnings: string[];
    unsupported: string[];
  } | null>(null);

  if (!open) return null;

  const handleParse = () => {
    if (format === "sql") {
      const res = importSqlDdl(text);
      setPreview({
        tables: res.tables,
        relationships: res.relationships,
        warnings: res.warnings,
        unsupported: res.unsupportedStatements,
      });
    } else if (format === "dbml") {
      const res = parseDbml(text);
      setPreview({
        tables: res.tables,
        relationships: res.relationships,
        warnings: res.errors,
        unsupported: [],
      });
    } else {
      const proj = parseSchemaProject(text);
      if (!proj) {
        setPreview({
          tables: [],
          relationships: [],
          warnings: [copy.invalidJson],
          unsupported: [],
        });
      } else {
        setPreview({
          tables: proj.tables,
          relationships: proj.relationships,
          project: proj,
          warnings: [],
          unsupported: [],
        });
      }
    }
  };

  return (
    <div className={s.modalBackdrop} role="dialog" aria-modal="true" aria-label={copy.importAria} onClick={onClose}>
      <div className={s.modalCard} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <strong style={{ fontSize: "1.05rem" }}>{copy.importTitle}</strong>
          <button type="button" className={s.iconBtn} onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          {(["sql", "dbml", "json"] as const).map((f) => (
            <button
              key={f}
              type="button"
              className={`${s.iconBtn} ${format === f ? s.iconBtnActive : ""}`}
              onClick={() => {
                setFormat(f);
                setPreview(null);
              }}
            >
              {f.toUpperCase()}
            </button>
          ))}
          <label style={{ marginLeft: "auto", fontSize: "0.8rem" }}>
            <input
              type="file"
              accept=".sql,.dbml,.json,.txt"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file) setText(await file.text());
              }}
            />
          </label>
        </div>

        <textarea
          rows={8}
          className={`${s.textareaInput} ${s.monoInput}`}
          placeholder={
            format === "sql"
              ? copy.sqlPlaceholder
              : format === "dbml"
                ? copy.dbmlPlaceholder
                : copy.jsonPlaceholder
          }
          value={text}
          onChange={(e) => setText(e.target.value)}
        />

        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <ActionButton variant="secondary" onClick={handleParse}>
            {copy.previewImport}
          </ActionButton>
          <label style={{ fontSize: "0.8rem", display: "flex", gap: 6, alignItems: "center" }}>
            <input
              type="radio"
              checked={mode === "replace"}
              onChange={() => setMode("replace")}
            />
            {copy.replaceSchema}
          </label>
          <label style={{ fontSize: "0.8rem", display: "flex", gap: 6, alignItems: "center" }}>
            <input
              type="radio"
              checked={mode === "merge"}
              onChange={() => setMode("merge")}
            />
            {copy.mergeTables}
          </label>
        </div>

        {preview && (
          <div style={{ padding: 12, borderRadius: 10, border: "1px solid var(--border-strong)", background: "var(--surface-inset)", fontSize: "0.8rem" }}>
            <div>
              {copy.detected
                .replace("{tables}", String(preview.tables.length))
                .replace("{relationships}", String(preview.relationships.length))}
            </div>
            {preview.warnings.length > 0 && (
              <div style={{ color: "var(--error)", marginTop: 6 }}>
                {copy.warnings.replace("{warnings}", preview.warnings.slice(0, 3).join(" | "))}
              </div>
            )}
            {preview.unsupported.length > 0 && (
              <div style={{ color: "var(--muted)", marginTop: 6 }}>
                {copy.unsupported
                  .replace("{count}", String(preview.unsupported.length))
                  .replace("{statement}", preview.unsupported[0])}
              </div>
            )}
            <div style={{ marginTop: 10 }}>
              <ActionButton
                variant="primary"
                disabled={preview.tables.length === 0}
                onClick={() => {
                  onApplyImport(preview, mode);
                  onClose();
                }}
              >
                {copy.applyImport}
              </ActionButton>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function ExportModal({
  open,
  onClose,
  project,
}: {
  open: boolean;
  onClose: () => void;
  project: SchemaProject;
}) {
  const { t } = useI18n();
  const copy = t.databaseSchemaDesigner.modals;
  const [bg, setBg] = useState<"light" | "dark" | "transparent">("light");
  const [scale, setScale] = useState<1 | 2 | 3>(2);
  const [includeTitle, setIncludeTitle] = useState(true);
  const [includeBranding, setIncludeBranding] = useState(true);

  if (!open) return null;
  const slugName = project.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "schema";

  return (
    <div className={s.modalBackdrop} role="dialog" aria-modal="true" aria-label={copy.exportAria} onClick={onClose}>
      <div className={s.modalCard} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <strong style={{ fontSize: "1.05rem" }}>{copy.exportTitle}</strong>
          <button type="button" className={s.iconBtn} onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          <ActionButton
            variant="primary"
            onClick={() =>
              downloadBlob(
                new Blob([generateSql(project)], { type: "text/sql" }),
                `${slugName}.${project.dialect}.sql`
              )
            }
          >
            <Download size={14} /> {copy.sqlBtn}
          </ActionButton>
          <ActionButton
            variant="secondary"
            onClick={() =>
              downloadBlob(new Blob([serializeToDbml(project)], { type: "text/plain" }), `${slugName}.dbml`)
            }
          >
            <Download size={14} /> {copy.dbmlBtn}
          </ActionButton>
          <ActionButton
            variant="secondary"
            onClick={() =>
              downloadBlob(
                new Blob([serializeSchemaProject(project)], { type: "application/json" }),
                `${slugName}.ramupod-schema.json`
              )
            }
          >
            <Download size={14} /> {copy.jsonBtn}
          </ActionButton>
          <ActionButton
            variant="secondary"
            onClick={() =>
              downloadBlob(new Blob([generateMarkdownDocs(project)], { type: "text/markdown" }), `${slugName}.md`)
            }
          >
            <Download size={14} /> {copy.markdownBtn}
          </ActionButton>
        </div>

        <div style={{ padding: 12, borderRadius: 10, border: "1px solid var(--border)", background: "var(--surface-inset)", display: "flex", flexDirection: "column", gap: 10 }}>
          <strong style={{ fontSize: "0.84rem" }}>{copy.diagramExportTitle}</strong>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, fontSize: "0.8rem", alignItems: "center" }}>
            <label>
              {copy.backgroundLabel}{" "}
              <select className={s.selectInput} value={bg} onChange={(e) => setBg(e.target.value as "light" | "dark" | "transparent")}>
                <option value="light">{copy.bgLight}</option>
                <option value="dark">{copy.bgDark}</option>
                <option value="transparent">{copy.bgTransparent}</option>
              </select>
            </label>
            <label>
              {copy.pngScaleLabel}{" "}
              <select className={s.selectInput} value={scale} onChange={(e) => setScale(Number(e.target.value) as 1 | 2 | 3)}>
                <option value={1}>1x</option>
                <option value={2}>2x</option>
                <option value={3}>3x</option>
              </select>
            </label>
            <label><input type="checkbox" checked={includeTitle} onChange={(e) => setIncludeTitle(e.target.checked)} /> {copy.includeTitle}</label>
            <label><input type="checkbox" checked={includeBranding} onChange={(e) => setIncludeBranding(e.target.checked)} /> {copy.includeBranding}</label>
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <ActionButton
              variant="secondary"
              onClick={() =>
                downloadBlob(
                  new Blob([generateSchemaSvg(project, { background: bg, scale, includeTitle, includeBranding })], {
                    type: "image/svg+xml",
                  }),
                  `${slugName}.svg`
                )
              }
            >
              <Download size={14} /> {copy.svgBtn}
            </ActionButton>
            <ActionButton
              variant="secondary"
              onClick={async () => {
                const png = await exportSchemaPng(project, {
                  background: bg,
                  scale,
                  includeTitle,
                  includeBranding,
                });
                downloadBlob(png, `${slugName}.png`);
              }}
            >
              <Download size={14} /> {copy.pngBtn}
            </ActionButton>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ValidationModal({
  open,
  onClose,
  issues,
  learningMode,
  onFocusIssue,
  onApplyQuickFix,
}: {
  open: boolean;
  onClose: () => void;
  issues: ValidationIssue[];
  learningMode: boolean;
  onFocusIssue: (issue: ValidationIssue) => void;
  onApplyQuickFix: (issue: ValidationIssue) => void;
}) {
  const { t } = useI18n();
  const copy = t.databaseSchemaDesigner.modals;
  if (!open) return null;
  const errors = issues.filter((i) => i.severity === "error");
  const warnings = issues.filter((i) => i.severity === "warning");
  const infos = issues.filter((i) => i.severity === "info");

  return (
    <div className={s.modalBackdrop} role="dialog" aria-modal="true" aria-label={copy.validationAria} onClick={onClose}>
      <div className={s.modalCard} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <strong style={{ fontSize: "1.05rem" }}>
            {copy.validationTitle
              .replace("{errors}", String(errors.length))
              .replace("{warnings}", String(warnings.length))
              .replace("{infos}", String(infos.length))}
          </strong>
          <button type="button" className={s.iconBtn} onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        {issues.length === 0 ? (
          <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--success)", fontWeight: 700 }}>
            <CheckCircle2 size={18} /> {copy.noIssues}
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {issues.map((issue) => (
              <div
                key={issue.id}
                style={{
                  padding: 10,
                  borderRadius: 10,
                  border: "1px solid var(--border-strong)",
                  background: "var(--surface-inset)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
                  <button
                    type="button"
                    onClick={() => {
                      onFocusIssue(issue);
                      onClose();
                    }}
                    style={{
                      background: "transparent",
                      border: 0,
                      textAlign: "left",
                      cursor: "pointer",
                      color:
                        issue.severity === "error"
                          ? "var(--error)"
                          : issue.severity === "warning"
                            ? BRAND_COLORS.orange
                            : "var(--text)",
                      fontWeight: 700,
                      fontSize: "0.84rem",
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    {issue.severity === "info" ? <Info size={14} /> : <AlertTriangle size={14} />}
                    {issue.message}
                  </button>
                  {issue.quickFixType && (
                    <button
                      type="button"
                      className={`${s.iconBtn} ${s.iconBtnActive}`}
                      onClick={() => onApplyQuickFix(issue)}
                    >
                      <Wrench size={12} /> {issue.quickFixLabel}
                    </button>
                  )}
                </div>
                {learningMode && issue.beginnerTip && (
                  <div style={{ fontSize: "0.76rem", color: "var(--muted)" }}>{issue.beginnerTip}</div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
