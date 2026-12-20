"use client";

import { useStagedToolFile, type StagedToolFile } from "@/hooks/use-tool-file";
import { useShortcutModifier } from "@/hooks/use-shortcut-modifier";
import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import React, { useState } from "react";
import { AlertTriangle, CheckCircle2, Info, Download, Wrench } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomSelect } from "@/components/ui/custom-select";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { TextAreaField } from "@/components/ui/text-field";
import { downloadBlob } from "@/lib/browser/download";
import { useI18n } from "@/lib/i18n/context";
import { parseDbml, serializeToDbml } from "../lib/dbml";
import {
  exportSchemaPng,
  generateMarkdownDocs,
  generateSchemaSvg,
} from "../lib/export-diagram";
import { generateSql } from "../lib/sql-generator";
import { importSqlDdl } from "../lib/sql-importer";
import {
  parseSchemaProject,
  SCHEMA_TEMPLATES,
  serializeSchemaProject,
} from "../lib/templates";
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

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={copy.templatesTitle}
      ariaLabel={copy.templatesAria}
      maxWidth={820}
    >
      <div className={s.templateGrid}>
        {SCHEMA_TEMPLATES.map((tpl) => (
          <div key={tpl.id} className={s.templateCard}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 8,
              }}
            >
              <strong style={{ fontSize: "0.9rem" }}>{tpl.name}</strong>
              <span
                className={s.badgePill}
                style={{
                  background: `var(--palette-${tpl.accent === "pink" ? "lilac" : tpl.accent})`,
                }}
              >
                {copy.tableBadge.replace("{count}", String(tpl.tableCount))}
              </span>
            </div>
            <p style={{ fontSize: "0.78rem", color: "var(--muted)", margin: 0, flex: 1 }}>
              {tpl.description}
            </p>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 8,
              }}
            >
              <span style={{ fontSize: "0.72rem", fontWeight: 700 }}>
                {tpl.complexity}
              </span>
              <ActionButton
                variant="primary"
                size="sm"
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
    </ModalDialog>
  );
}

export function ImportModal({
  stagedFile,
  open,
  onClose,
  onApplyImport,
}: {
  stagedFile?: StagedToolFile;
  open: boolean;
  onClose: () => void;
  onApplyImport: (
    result: {
      tables: SchemaProject["tables"];
      relationships: SchemaProject["relationships"];
      project?: SchemaProject;
    },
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

  useStagedToolFile(open ? stagedFile : undefined, (file) => {
    setFormat(
      /\.dbml$/i.test(file.name) ? "dbml" : /\.json$/i.test(file.name) ? "json" : "sql"
    );
    setPreview(null);
    void file
      .text()
      .then(setText)
      .catch(() => setText(""));
  });

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={copy.importTitle}
      ariaLabel={copy.importAria}
      maxWidth={720}
    >
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <SegmentedTabs
          size="sm"
          value={format}
          onChange={(next) => {
            setFormat(next);
            setPreview(null);
          }}
          options={[
            { value: "sql", label: "SQL" },
            { value: "dbml", label: "DBML" },
            { value: "json", label: "JSON" },
          ]}
        />
        <label style={{ marginInlineStart: "auto", fontSize: "0.8rem" }}>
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

      <TextAreaField
        variant="basic"
        mono
        rows={8}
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
        <ActionButton variant="secondary" size="sm" onClick={handleParse}>
          {copy.previewImport}
        </ActionButton>
        <SegmentedTabs
          size="xs"
          value={mode}
          onChange={(next) => setMode(next)}
          options={[
            { value: "replace", label: copy.replaceSchema },
            { value: "merge", label: copy.mergeTables },
          ]}
        />
      </div>

      {preview && (
        <div
          style={{
            padding: 12,
            borderRadius: 10,
            border: "1px solid var(--border-strong)",
            background: "var(--surface-inset)",
            fontSize: "0.8rem",
            display: "flex",
            flexDirection: "column",
            gap: 8,
          }}
        >
          <div>
            {copy.detected
              .replace("{tables}", String(preview.tables.length))
              .replace("{relationships}", String(preview.relationships.length))}
          </div>
          {preview.warnings.length > 0 && (
            <Alert variant="error">
              {copy.warnings.replace(
                "{warnings}",
                preview.warnings.slice(0, 3).join(" | ")
              )}
            </Alert>
          )}
          {preview.unsupported.length > 0 && (
            <div style={{ color: "var(--muted)" }}>
              {copy.unsupported
                .replace("{count}", String(preview.unsupported.length))
                .replace("{statement}", preview.unsupported[0])}
            </div>
          )}
          <div>
            <ActionButton
              variant="primary"
              size="sm"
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
    </ModalDialog>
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

  const slugName = project.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "schema";

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={copy.exportTitle}
      ariaLabel={copy.exportAria}
      maxWidth={680}
    >
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        <ActionButton
          variant="primary"
          size="sm"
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
          size="sm"
          onClick={() =>
            downloadBlob(
              new Blob([serializeToDbml(project)], { type: "text/plain" }),
              `${slugName}.dbml`
            )
          }
        >
          <Download size={14} /> {copy.dbmlBtn}
        </ActionButton>
        <ActionButton
          variant="secondary"
          size="sm"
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
          size="sm"
          onClick={() =>
            downloadBlob(
              new Blob([generateMarkdownDocs(project)], { type: "text/markdown" }),
              `${slugName}.md`
            )
          }
        >
          <Download size={14} /> {copy.markdownBtn}
        </ActionButton>
      </div>

      <div
        style={{
          padding: 12,
          borderRadius: 10,
          border: "1px solid var(--border)",
          background: "var(--surface-inset)",
          display: "flex",
          flexDirection: "column",
          gap: 10,
        }}
      >
        <strong style={{ fontSize: "0.84rem" }}>{copy.diagramExportTitle}</strong>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 12,
            fontSize: "0.8rem",
            alignItems: "center",
          }}
        >
          <CustomSelect
            layout="side"
            label={copy.backgroundLabel}
            value={bg}
            options={[
              { value: "light", label: copy.bgLight },
              { value: "dark", label: copy.bgDark },
              { value: "transparent", label: copy.bgTransparent },
            ]}
            onChange={(v) => setBg(v as "light" | "dark" | "transparent")}
          />
          <CustomSelect
            layout="side"
            label={copy.pngScaleLabel}
            value={String(scale)}
            options={[
              { value: "1", label: "1x" },
              { value: "2", label: "2x" },
              { value: "3", label: "3x" },
            ]}
            onChange={(v) => setScale(Number(v) as 1 | 2 | 3)}
          />
          <label
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              cursor: "pointer",
            }}
          >
            <Checkbox
              checked={includeTitle}
              onChange={(e) => setIncludeTitle(e.target.checked)}
            />
            <span>{copy.includeTitle}</span>
          </label>
          <label
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              cursor: "pointer",
            }}
          >
            <Checkbox
              checked={includeBranding}
              onChange={(e) => setIncludeBranding(e.target.checked)}
            />
            <span>{copy.includeBranding}</span>
          </label>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <ActionButton
            variant="secondary"
            size="sm"
            onClick={() =>
              downloadBlob(
                new Blob(
                  [
                    generateSchemaSvg(project, {
                      background: bg,
                      scale,
                      includeTitle,
                      includeBranding,
                    }),
                  ],
                  {
                    type: "image/svg+xml",
                  }
                ),
                `${slugName}.svg`
              )
            }
          >
            <Download size={14} /> {copy.svgBtn}
          </ActionButton>
          <ActionButton
            variant="secondary"
            size="sm"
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
    </ModalDialog>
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
  const errors = issues.filter((i) => i.severity === "error");
  const warnings = issues.filter((i) => i.severity === "warning");
  const infos = issues.filter((i) => i.severity === "info");

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={copy.validationTitle
        .replace("{errors}", String(errors.length))
        .replace("{warnings}", String(warnings.length))
        .replace("{infos}", String(infos.length))}
      ariaLabel={copy.validationAria}
      maxWidth={640}
    >
      {issues.length === 0 ? (
        <Alert variant="success" icon={<CheckCircle2 size={16} />}>
          {copy.noIssues}
        </Alert>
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
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 8,
                  alignItems: "center",
                }}
              >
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
                  {issue.severity === "info" ? (
                    <Info size={14} />
                  ) : (
                    <AlertTriangle size={14} />
                  )}
                  {issue.message}
                </button>
                {issue.quickFixType && (
                  <ActionButton
                    variant="primary"
                    size="sm"
                    onClick={() => onApplyQuickFix(issue)}
                  >
                    <Wrench size={12} /> {issue.quickFixLabel}
                  </ActionButton>
                )}
              </div>
              {learningMode && issue.beginnerTip && (
                <div style={{ fontSize: "0.76rem", color: "var(--muted)" }}>
                  {issue.beginnerTip}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </ModalDialog>
  );
}

export function ShortcutsModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const copy = t.databaseSchemaDesigner.workspace;
  const modifier = useShortcutModifier();

  const shortcuts: [string, string][] = [
    [`${modifier} + Z`, copy.shortcutUndo],
    [`${modifier} + Shift + Z`, copy.shortcutRedo],
    [`${modifier} + D`, copy.shortcutDuplicate],
    ["Delete / Backspace", copy.shortcutDelete],
    ["F", copy.shortcutFit],
    ["Escape", copy.shortcutClear],
  ];

  return (
    <ModalDialog open={open} onClose={onClose} title={copy.shortcutsTitle} maxWidth={460}>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {shortcuts.map(([k, desc]) => (
          <div
            key={k}
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
              fontSize: "0.84rem",
            }}
          >
            <span>{desc}</span>
            <kbd
              style={{
                fontFamily: "var(--font-code)",
                fontSize: "0.76rem",
                fontWeight: 700,
                padding: "3px 8px",
                borderRadius: 6,
                border: "1px solid var(--border-strong)",
                background: "var(--surface-inset)",
              }}
            >
              {k}
            </kbd>
          </div>
        ))}
      </div>
    </ModalDialog>
  );
}
