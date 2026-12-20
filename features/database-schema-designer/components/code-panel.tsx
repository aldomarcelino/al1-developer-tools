"use client";

import React, { useEffect, useState } from "react";
import { Copy, Download, AlertTriangle, CheckCircle2 } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { FloatingPanel } from "@/components/ui/floating-panel";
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
  stacked?: boolean;
}

export function CodePanel({
  project,
  onApplyDbml,
  onNotice,
  stacked = false,
}: CodePanelProps) {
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
    <div className={`${s.codePanel} ${stacked ? s.codePanelStacked : ""}`}>
      {/* Editable DBML */}
      <FloatingPanel
        as="section"
        bodyClassName={s.codePanelBody}
        title={copy.dbmlEditable}
        headerActions={
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            {dbmlErrors.length === 0 ? (
              <span className={s.syncBadgeOk}>
                <CheckCircle2 size={13} /> {copy.synced}
              </span>
            ) : (
              <span className={s.syncBadgeErr}>
                <AlertTriangle size={13} />{" "}
                {copy.errorsCount.replace("{count}", String(dbmlErrors.length))}
              </span>
            )}
            <ActionButton
              variant="secondary"
              size="sm"
              onClick={async () => {
                await navigator.clipboard.writeText(dbmlDraft);
                onNotice(copy.dbmlCopied, "success");
              }}
            >
              <Copy size={12} /> {copy.copy}
            </ActionButton>
          </div>
        }
      >
        {dbmlErrors.length > 0 && (
          <div style={{ padding: "8px 10px 0" }}>
            <Alert variant="error">
              {copy.errorPreserved.replace("{error}", dbmlErrors[0])}
            </Alert>
          </div>
        )}

        <textarea
          className={s.codeTextarea}
          value={dbmlDraft}
          onChange={(e) => handleDbmlChange(e.target.value)}
          spellCheck={false}
          aria-label={copy.dbmlAria}
        />
      </FloatingPanel>

      {/* Dialect-Specific SQL Output */}
      <FloatingPanel
        as="section"
        bodyClassName={s.codePanelBody}
        title={copy.sqlTitle.replace("{dialect}", DIALECTS[project.dialect].label)}
        headerActions={
          <div style={{ display: "flex", gap: 6 }}>
            <ActionButton
              variant="secondary"
              size="sm"
              onClick={async () => {
                await navigator.clipboard.writeText(generatedSql);
                onNotice(copy.sqlCopied, "success");
              }}
            >
              <Copy size={12} /> {copy.copy}
            </ActionButton>
            <ActionButton
              variant="secondary"
              size="sm"
              onClick={() =>
                downloadBlob(
                  new Blob([generatedSql], { type: "text/sql" }),
                  `${project.name.toLowerCase().replace(/\s+/g, "-")}.${project.dialect}.sql`
                )
              }
            >
              <Download size={12} /> {copy.sqlExt}
            </ActionButton>
          </div>
        }
      >
        <div className={s.sqlOptionsRow}>
          {(
            [
              ["includeComments", copy.comments],
              ["includeIndexes", copy.indexes],
              ["includeForeignKeys", copy.foreignKeys],
              ["includeDropStatements", copy.dropTable],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className={s.checkLabel}>
              <Checkbox
                checked={sqlOptions[key]}
                onChange={(e) =>
                  setSqlOptions((prev) => ({ ...prev, [key]: e.target.checked }))
                }
              />
              <span>{label}</span>
            </label>
          ))}
        </div>

        <textarea
          className={s.codeTextarea}
          readOnly
          value={generatedSql}
          aria-label={copy.sqlAria}
        />
      </FloatingPanel>
    </div>
  );
}
