"use client";

import React, { useEffect, useState } from "react";
import { Copy, Download, AlertTriangle, CheckCircle2 } from "lucide-react";
import { downloadBlob } from "@/lib/browser/download";
import { useI18n } from "@/lib/i18n/context";
import { DIALECTS } from "../lib/dialects";
import { parseDbml, serializeToDbml } from "../lib/dbml";
import { generateSql } from "../lib/sql-generator";
import type { SchemaProject, SqlExportOptions } from "../lib/types";
import s from "../styles.module.css";

interface CodePanelProps {
  project: SchemaProject;
  onApplyDbml: (next: ReturnType<typeof parseDbml>) => void;
  onNotice: (msg: string, kind?: "info" | "error" | "success") => void;
}

export function CodePanel({ project, onApplyDbml, onNotice }: CodePanelProps) {
  const { t } = useI18n();
  const copy = t.databaseSchemaDesigner.codePanel;
  const [dbmlDraft, setDbmlDraft] = useState(() => serializeToDbml(project));
  const [dbmlErrors, setDbmlErrors] = useState<string[]>([]);
  const [sqlOptions, setSqlOptions] = useState<SqlExportOptions>({
    includeComments: true,
    includeIndexes: true,
    includeForeignKeys: true,
    includeDropStatements: false,
    formatSql: true,
  });

  // Sync visual -> DBML when project changes externally
  useEffect(() => {
    setDbmlDraft(serializeToDbml(project));
    setDbmlErrors([]);
  }, [project]);

  const handleDbmlChange = (nextText: string) => {
    setDbmlDraft(nextText);
    const parsed = parseDbml(nextText, project);
    setDbmlErrors(parsed.errors);
    if (parsed.errors.length === 0) {
      onApplyDbml(parsed);
    }
  };

  const generatedSql = generateSql(project, sqlOptions);

  return (
    <div className={s.codePanel}>
      {/* Left: Editable DBML */}
      <div className={s.codeBox}>
        <div className={s.sidebarHeader}>
          <span>{copy.dbmlEditable}</span>
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            {dbmlErrors.length === 0 ? (
              <span style={{ display: "inline-flex", alignItems: "center", gap: 4, color: "var(--success)" }}>
                <CheckCircle2 size={13} /> {copy.synced}
              </span>
            ) : (
              <span style={{ display: "inline-flex", alignItems: "center", gap: 4, color: "var(--error)" }}>
                <AlertTriangle size={13} /> {copy.errorsCount.replace("{count}", String(dbmlErrors.length))}
              </span>
            )}
            <button
              type="button"
              className={s.iconBtn}
              onClick={async () => {
                await navigator.clipboard.writeText(dbmlDraft);
                onNotice(copy.dbmlCopied, "success");
              }}
            >
              <Copy size={12} /> {copy.copy}
            </button>
          </div>
        </div>

        {dbmlErrors.length > 0 && (
          <div
            style={{
              padding: "6px 10px",
              background: "color-mix(in srgb, var(--error) 12%, var(--surface))",
              color: "var(--error)",
              fontSize: "0.75rem",
              borderBottom: "1px solid var(--border)",
            }}
          >
            {copy.errorPreserved.replace("{error}", dbmlErrors[0])}
          </div>
        )}

        <textarea
          className={s.codeTextarea}
          value={dbmlDraft}
          onChange={(e) => handleDbmlChange(e.target.value)}
          spellCheck={false}
          aria-label={copy.dbmlAria}
        />
      </div>

      {/* Right: Dialect-Specific SQL Output */}
      <div className={s.codeBox}>
        <div className={s.sidebarHeader}>
          <span>{copy.sqlTitle.replace("{dialect}", DIALECTS[project.dialect].label)}</span>
          <div style={{ display: "flex", gap: 6 }}>
            <button
              type="button"
              className={s.iconBtn}
              onClick={async () => {
                await navigator.clipboard.writeText(generatedSql);
                onNotice(copy.sqlCopied, "success");
              }}
            >
              <Copy size={12} /> {copy.copy}
            </button>
            <button
              type="button"
              className={s.iconBtn}
              onClick={() =>
                downloadBlob(
                  new Blob([generatedSql], { type: "text/sql" }),
                  `${project.name.toLowerCase().replace(/\s+/g, "-")}.${project.dialect}.sql`
                )
              }
            >
              <Download size={12} /> {copy.sqlExt}
            </button>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 10,
            padding: "6px 10px",
            borderBottom: "1px solid var(--border)",
            fontSize: "0.74rem",
          }}
        >
          {(
            [
              ["includeComments", copy.comments],
              ["includeIndexes", copy.indexes],
              ["includeForeignKeys", copy.foreignKeys],
              ["includeDropStatements", copy.dropTable],
            ] as const
          ).map(([key, label]) => (
            <label key={key} style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <input
                type="checkbox"
                checked={sqlOptions[key]}
                onChange={(e) =>
                  setSqlOptions((prev) => ({ ...prev, [key]: e.target.checked }))
                }
              />
              {label}
            </label>
          ))}
        </div>

        <textarea
          className={s.codeTextarea}
          readOnly
          value={generatedSql}
          aria-label={copy.sqlAria}
        />
      </div>
    </div>
  );
}
