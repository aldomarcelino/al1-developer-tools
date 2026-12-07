"use client";

import React, { useMemo } from "react";
import { Palette, RotateCcw } from "lucide-react";
import { contrastTextColor, computeAcademicInsights, computeDayOverlapLanes } from "../lib/engine";
import { createDefaultDesign, SCHEDULE_TEMPLATES } from "../lib/templates";
import { formatDuration, formatMinutes, getOrderedWeekdays, WEEKDAY_SHORT_EN } from "../lib/time";
import type { BackgroundPattern, DesignSettings, ScheduleDocument } from "../lib/types";
import { CustomSelect } from "@/components/ui/custom-select";
import { RangeInput } from "@/components/ui/range-input";
import { Checkbox } from "@/components/ui/checkbox";
import { ActionButton } from "@/components/ui/action-button";
import styles from "../styles.module.css";

interface ScheduleDesignerProps {
  schedule: ScheduleDocument;
  onUpdateSchedule: (updater: (prev: ScheduleDocument) => ScheduleDocument) => void;
}

export function ScheduleDesigner({ schedule, onUpdateSchedule }: ScheduleDesignerProps) {
  const { design, settings } = schedule;
  const courseMap = useMemo(() => new Map(schedule.courses.map((c) => [c.id, c])), [schedule.courses]);
  const insights = useMemo(() => computeAcademicInsights(schedule), [schedule]);

  const orderedDays = useMemo(
    () =>
      getOrderedWeekdays(
        settings.firstDayOfWeek,
        design.showWeekends
          ? settings.visibleDays
          : settings.visibleDays.filter((d) => d !== 0 && d !== 6)
      ),
    [settings.firstDayOfWeek, settings.visibleDays, design.showWeekends]
  );

  const updateDesign = (patch: Partial<DesignSettings>) => {
    onUpdateSchedule((prev) => ({
      ...prev,
      design: { ...prev.design, ...patch },
    }));
  };

  const applyTemplate = (templateId: string) => {
    const tpl = SCHEDULE_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    onUpdateSchedule((prev) => ({
      ...prev,
      design: { ...prev.design, ...tpl.design },
      courses: prev.courses.map((c, idx) => ({
        ...c,
        color: tpl.palette[idx % tpl.palette.length],
      })),
    }));
  };

  const startMin = settings.startMin;
  const endMin = Math.max(startMin + 60, settings.endMin);
  const spanMin = endMin - startMin;
  const previewH = design.density === "compact" ? 310 : design.density === "spacious" ? 440 : 370;

  const fontStack =
    design.fontFamily === "mono"
      ? "var(--font-code)"
      : design.fontFamily === "serif"
        ? 'Georgia, "Times New Roman", serif'
        : "var(--font-ui)";

  const patternBg =
    design.pattern === "dots"
      ? `radial-gradient(${design.textColor}22 1px, transparent 1px)`
      : design.pattern === "grid"
        ? `linear-gradient(${design.textColor}14 1px, transparent 1px), linear-gradient(90deg, ${design.textColor}14 1px, transparent 1px)`
        : design.pattern === "diagonal"
          ? `repeating-linear-gradient(45deg, ${design.textColor}10, ${design.textColor}10 2px, transparent 2px, transparent 14px)`
          : "none";

  return (
    <div className={styles.studioGrid}>
      {/* Left: Template & Visual Controls */}
      <section className={styles.mainPanel} aria-label="Schedule visual customization">
        <div className={styles.panelHeader}>
          <h2 className={styles.panelTitle}>
            <Palette size={16} />
            Schedule Designer
          </h2>
          <ActionButton
            size="sm"
            variant="ghost"
            onClick={() => updateDesign(createDefaultDesign())}
          >
            <RotateCcw size={14} /> Reset Style
          </ActionButton>
        </div>

        <div className={styles.field}>
          <span className={styles.label}>Curated Templates (10)</span>
          <div className={styles.templateGrid}>
            {SCHEDULE_TEMPLATES.map((tpl) => {
              const active = design.templateId === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => applyTemplate(tpl.id)}
                  className={`${styles.templateCard} ${active ? styles.templateCardActive : ""}`}
                >
                  <div className={styles.paletteDots}>
                    {tpl.palette.slice(0, 4).map((hex) => (
                      <span key={hex} className={styles.paletteDot} style={{ background: hex }} />
                    ))}
                  </div>
                  <strong style={{ fontSize: "12.5px", color: "var(--text)" }}>{tpl.name}</strong>
                  <span style={{ fontSize: "11px", color: "var(--muted)", lineHeight: 1.3 }}>
                    {tpl.tagline}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className={styles.grid2}>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="des-title">Display Title</label>
            <input
              id="des-title"
              type="text"
              className={styles.input}
              placeholder={settings.name}
              value={design.titleOverride ?? ""}
              onChange={(e) => updateDesign({ titleOverride: e.target.value })}
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="des-sub">Subtitle</label>
            <input
              id="des-sub"
              type="text"
              className={styles.input}
              placeholder={settings.semester || "Fall / Ganjil"}
              value={design.subtitle ?? ""}
              onChange={(e) => updateDesign({ subtitle: e.target.value })}
            />
          </div>
        </div>

        <div className={styles.grid3}>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="des-bg">Background</label>
            <input
              id="des-bg"
              type="color"
              className={styles.input}
              style={{ padding: "3px" }}
              value={design.bgColor}
              onChange={(e) => updateDesign({ bgColor: e.target.value })}
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="des-txt">Text & Ink</label>
            <input
              id="des-txt"
              type="color"
              className={styles.input}
              style={{ padding: "3px" }}
              value={design.textColor}
              onChange={(e) => updateDesign({ textColor: e.target.value })}
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="des-acc">Accent</label>
            <input
              id="des-acc"
              type="color"
              className={styles.input}
              style={{ padding: "3px" }}
              value={design.accentColor}
              onChange={(e) => updateDesign({ accentColor: e.target.value })}
            />
          </div>
        </div>

        <div className={styles.grid3}>
          <CustomSelect
            label="Font Family"
            layout="stacked"
            value={design.fontFamily}
            onChange={(v) => updateDesign({ fontFamily: v as DesignSettings["fontFamily"] })}
            options={[
              { value: "ui", label: "Geometric Sans" },
              { value: "mono", label: "Monospace" },
              { value: "serif", label: "Editorial Serif" },
            ]}
          />
          <CustomSelect
            label="Pattern"
            layout="stacked"
            value={design.pattern}
            onChange={(v) => updateDesign({ pattern: v as BackgroundPattern })}
            options={[
              { value: "none", label: "Clean Solid" },
              { value: "dots", label: "Dot Grid" },
              { value: "grid", label: "Line Grid" },
              { value: "diagonal", label: "Diagonal" },
            ]}
          />
          <CustomSelect
            label="Density"
            layout="stacked"
            value={design.density}
            onChange={(v) => updateDesign({ density: v as DesignSettings["density"] })}
            options={[
              { value: "compact", label: "Compact" },
              { value: "comfortable", label: "Comfortable" },
              { value: "spacious", label: "Spacious" },
            ]}
          />
        </div>

        <div className={styles.grid2}>
          <div className={styles.field}>
            <span className={styles.label}>Corner Radius ({design.borderRadius}px)</span>
            <RangeInput
              min={0}
              max={24}
              value={design.borderRadius}
              onChange={(e) => updateDesign({ borderRadius: Number(e.target.value) })}
            />
          </div>
          <div className={styles.field}>
            <span className={styles.label}>Border Thickness ({design.borderWidth}px)</span>
            <RangeInput
              min={0}
              max={4}
              step={0.5}
              value={design.borderWidth}
              onChange={(e) => updateDesign({ borderWidth: Number(e.target.value) })}
            />
          </div>
        </div>

        <div className={styles.field}>
          <span className={styles.label}>Content Visibility</span>
          <div className={styles.grid3}>
            <label className={styles.checkboxLabel}>
              <Checkbox checked={design.showShapes} onChange={(e) => updateDesign({ showShapes: e.target.checked })} />
              <span>Geometric Shapes</span>
            </label>
            <label className={styles.checkboxLabel}>
              <Checkbox checked={design.showCode} onChange={(e) => updateDesign({ showCode: e.target.checked })} />
              <span>Course Code</span>
            </label>
            <label className={styles.checkboxLabel}>
              <Checkbox checked={design.showRoom} onChange={(e) => updateDesign({ showRoom: e.target.checked })} />
              <span>Room</span>
            </label>
            <label className={styles.checkboxLabel}>
              <Checkbox checked={design.showLecturer} onChange={(e) => updateDesign({ showLecturer: e.target.checked })} />
              <span>Lecturer</span>
            </label>
            <label className={styles.checkboxLabel}>
              <Checkbox checked={design.showTime} onChange={(e) => updateDesign({ showTime: e.target.checked })} />
              <span>Time Labels</span>
            </label>
            <label className={styles.checkboxLabel}>
              <Checkbox checked={design.showSummary} onChange={(e) => updateDesign({ showSummary: e.target.checked })} />
              <span>Academic Summary</span>
            </label>
          </div>
        </div>
      </section>

      {/* Right: Live Styled Preview */}
      <section className={styles.mainPanel} aria-label="Live schedule design preview">
        <div className={styles.panelHeader}>
          <h2 className={styles.panelTitle}>
            <span className={styles.geoSquare} aria-hidden="true" />
            Live Visual Preview
          </h2>
        </div>

        <div
          style={{
            backgroundColor: design.bgColor,
            backgroundImage: patternBg,
            backgroundSize: design.pattern === "dots" ? "16px 16px" : "20px 20px",
            color: design.textColor,
            fontFamily: fontStack,
            borderRadius: `${design.borderRadius}px`,
            border: `${Math.max(1, design.borderWidth)}px solid ${design.textColor}`,
            padding: "18px",
            position: "relative",
            overflow: "hidden",
          }}
        >
          {design.showShapes && (
            <div
              aria-hidden="true"
              style={{
                position: "absolute",
                width: 90,
                height: 90,
                borderRadius: "999px",
                background: design.accentColor,
                opacity: 0.22,
                top: -28,
                right: -24,
              }}
            />
          )}

          <div
            style={{
              textAlign: design.headerAlign,
              marginBottom: "12px",
              position: "relative",
              zIndex: 1,
            }}
          >
            <div style={{ fontSize: "19px", fontWeight: 850, letterSpacing: "-0.03em" }}>
              {design.titleOverride || settings.name}
            </div>
            {(design.subtitle || settings.semester || (design.showStudentName && settings.studentName)) && (
              <div style={{ fontSize: "12px", opacity: 0.75, marginTop: "2px" }}>
                {[
                  design.subtitle || settings.semester,
                  design.showStudentName ? settings.studentName : "",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </div>
            )}
            {design.showSummary && (
              <div style={{ fontSize: "11.5px", fontWeight: 700, color: design.accentColor, marginTop: "4px" }}>
                {insights.totalSubjects} Subjects · {insights.totalCredits} SKS ·{" "}
                {formatDuration(insights.totalScheduledMinutes)}/wk
              </div>
            )}
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: `repeat(${Math.max(1, orderedDays.length)}, minmax(0, 1fr))`,
              gap: `${design.cardSpacing}px`,
              position: "relative",
              zIndex: 1,
            }}
          >
            {orderedDays.map((day) => {
              const daySessions = schedule.sessions.filter((s) => s.day === day);
              const positioned = computeDayOverlapLanes(daySessions);
              return (
                <div key={day} style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  <div
                    style={{
                      textAlign: "center",
                      fontSize: "11px",
                      fontWeight: 800,
                      paddingBottom: "4px",
                      borderBottom: `1.5px solid ${design.textColor}33`,
                    }}
                  >
                    {WEEKDAY_SHORT_EN[day].toUpperCase()}
                  </div>
                  <div style={{ position: "relative", height: `${previewH}px` }}>
                    {positioned.map((item) => {
                      const cs = Math.max(startMin, item.startMin);
                      const ce = Math.min(endMin, item.endMin);
                      if (ce <= cs) return null;
                      const c = courseMap.get(item.session.courseId);
                      const bg = c?.color ?? design.accentColor;
                      const fg = contrastTextColor(bg);
                      const top = ((cs - startMin) / spanMin) * previewH;
                      const height = Math.max(24, ((ce - cs) / spanMin) * previewH - 3);
                      const widthPct = 100 / item.laneCount;

                      return (
                        <div
                          key={item.session.id}
                          style={{
                            position: "absolute",
                            top: `${top}px`,
                            height: `${height}px`,
                            left: `${item.lane * widthPct}%`,
                            width: `calc(${widthPct}% - 2px)`,
                            background: bg,
                            color: fg,
                            border:
                              design.borderWidth > 0
                                ? `${design.borderWidth}px solid ${design.textColor}`
                                : "none",
                            borderRadius: `${design.borderRadius}px`,
                            padding: "4px 6px",
                            overflow: "hidden",
                            fontSize: "10.5px",
                            lineHeight: 1.2,
                          }}
                        >
                          <div style={{ fontWeight: 800, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            {design.showCode && c?.code ? `${c.code} ` : ""}
                            {c?.name ?? "Class"}
                          </div>
                          {design.showTime && height >= 36 && (
                            <div style={{ opacity: 0.85, fontSize: "9.5px" }}>
                              {formatMinutes(item.session.startMin, settings.timeFormat)}
                            </div>
                          )}
                          {design.showRoom && height >= 52 && (item.session.room ?? c?.defaultRoom) && (
                            <div style={{ opacity: 0.85, fontSize: "9.5px" }}>
                              {item.session.room ?? c?.defaultRoom}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
