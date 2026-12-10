"use client";

import React from "react";
import { Database, Plus, LayoutTemplate, Upload, KeyRound, Link2 } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { useI18n } from "@/lib/i18n/context";
import s from "../styles.module.css";

interface InitialScreenProps {
  onCreateBlank: () => void;
  onOpenTemplates: () => void;
  onOpenImport: () => void;
  hasSavedProject: boolean;
  onRestoreLast: () => void;
}

export function InitialScreen({
  onCreateBlank,
  onOpenTemplates,
  onOpenImport,
  hasSavedProject,
  onRestoreLast,
}: InitialScreenProps) {
  const { t } = useI18n();
  const copy = t.databaseSchemaDesigner.initial;

  return (
    <section className={s.heroCard} aria-label={copy.ariaLabel}>
      <div>
        <span className={s.heroEyebrow}>
          <Database size={13} />
          {copy.eyebrow}
        </span>
        <h1 className={s.heroTitle}>{copy.title}</h1>
        <p className={s.heroSub}>{copy.subtitle}</p>

        <div className={s.heroActions}>
          <ActionButton variant="primary" onClick={onCreateBlank}>
            <Plus size={15} /> {copy.createBlank}
          </ActionButton>
          <ActionButton variant="secondary" onClick={onOpenTemplates}>
            <LayoutTemplate size={15} /> {copy.startTemplate}
          </ActionButton>
          <ActionButton variant="secondary" onClick={onOpenImport}>
            <Upload size={15} /> {copy.importSqlDbml}
          </ActionButton>
          {hasSavedProject && (
            <ActionButton variant="secondary" onClick={onRestoreLast}>
              {copy.restoreLast}
            </ActionButton>
          )}
        </div>
      </div>

      {/* Interactive Mini ERD Preview */}
      <div className={s.miniErdPreview} aria-hidden="true">
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
          <div
            style={{
              background: "var(--surface)",
              border: "1.5px solid var(--ink)",
              borderRadius: 10,
              overflow: "hidden",
            }}
          >
            <div className={`${s.tableHeader} ${s.hdrLime}`} style={{ padding: "6px 10px", fontSize: "0.78rem" }}>
              <span>users</span>
              <span>3</span>
            </div>
            <div style={{ padding: "6px 10px", fontFamily: "var(--font-code)", fontSize: "0.72rem" }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span><KeyRound size={10} /> id</span>
                <span style={{ color: "var(--muted)" }}>uuid</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span>email</span>
                <span style={{ color: "var(--muted)" }}>varchar</span>
              </div>
            </div>
          </div>

          <div
            style={{
              background: "var(--surface)",
              border: "1.5px solid var(--ink)",
              borderRadius: 10,
              overflow: "hidden",
            }}
          >
            <div className={`${s.tableHeader} ${s.hdrOrange}`} style={{ padding: "6px 10px", fontSize: "0.78rem" }}>
              <span>orders</span>
              <span>4</span>
            </div>
            <div style={{ padding: "6px 10px", fontFamily: "var(--font-code)", fontSize: "0.72rem" }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span><KeyRound size={10} /> id</span>
                <span style={{ color: "var(--muted)" }}>bigint</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span><Link2 size={10} /> user_id</span>
                <span style={{ color: "var(--muted)" }}>uuid</span>
              </div>
            </div>
          </div>
        </div>

        <div
          style={{
            marginTop: 12,
            background: "var(--surface)",
            border: "1.5px solid var(--ink)",
            borderRadius: 10,
            overflow: "hidden",
            maxWidth: 230,
            marginLeft: "auto",
          }}
        >
          <div className={`${s.tableHeader} ${s.hdrGreen}`} style={{ padding: "6px 10px", fontSize: "0.78rem" }}>
            <span>products</span>
            <span>3</span>
          </div>
          <div style={{ padding: "6px 10px", fontFamily: "var(--font-code)", fontSize: "0.72rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span><KeyRound size={10} /> id</span>
              <span style={{ color: "var(--muted)" }}>bigint</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>price</span>
              <span style={{ color: "var(--muted)" }}>numeric(10,2)</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
