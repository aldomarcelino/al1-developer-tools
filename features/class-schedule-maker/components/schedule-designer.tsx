"use client";

import { TextField } from "@/components/ui/text-field";
import React, { useMemo } from "react";
import { Palette, RotateCcw } from "lucide-react";
import {
  contrastTextColor,
  computeAcademicInsights,
  computeDayOverlapLanes,
} from "../lib/engine";
import { createDefaultDesign, SCHEDULE_TEMPLATES } from "../lib/templates";
import { formatDuration, formatMinutes, getOrderedWeekdays } from "../lib/time";
import { useI18n } from "@/lib/i18n/context";
import type { BackgroundPattern, DesignSettings, ScheduleDocument } from "../lib/types";
import { CustomSelect } from "@/components/ui/custom-select";
import { RangeInput } from "@/components/ui/range-input";
import { Checkbox } from "@/components/ui/checkbox";
import { ActionButton } from "@/components/ui/action-button";
import styles from "../styles.module.css";

interface ScheduleDesignerProps {
  schedule: ScheduleDocument;
  onReset: () => void;
  onUpdateSchedule: (updater: (prev: ScheduleDocument) => ScheduleDocument) => void;
}

export function ScheduleDesigner({
  schedule,
  onReset,
  onUpdateSchedule,
}: ScheduleDesignerProps) {
  const { t } = useI18n();
  const des = t.classScheduleMaker.designer;
  const wd = t.classScheduleMaker.weekdays;
  const { design, settings } = schedule;
  const courseMap = useMemo(
    () => new Map(schedule.courses.map((c) => [c.id, c])),
    [schedule.courses]
  );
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
  const previewH =
    design.density === "compact" ? 310 : design.density === "spacious" ? 440 : 370;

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
      <section className={styles.mainPanel} aria-label={des.panelAria}>
        <div className={styles.panelHeader}>
          <h2 className={styles.panelTitle}>
            <Palette size={16} />
            {des.title}
          </h2>
          <ActionButton
            size="sm"
            variant="ghost"
            onClick={() => {
              updateDesign(createDefaultDesign());
              onReset();
            }}
          >
            <RotateCcw size={14} /> {des.resetStyle}
          </ActionButton>
        </div>

        <div className={styles.field}>
          <span className={styles.label}>{des.curatedTemplates}</span>
          <div className={styles.templateGrid}>
            {SCHEDULE_TEMPLATES.map((tpl) => {
              const active = design.templateId === tpl.id;
              const copy = des.templates[tpl.id];
              return (
                <ActionButton
                  key={tpl.id}
                  aria-pressed={active}
                  onClick={() => applyTemplate(tpl.id)}
                  className={`${styles.templateCard} ${active ? styles.templateCardActive : ""}`}
                >
                  <span className={styles.paletteDots} aria-hidden="true">
                    {[...new Set(tpl.palette)].slice(0, 4).map((hex) => (
                      <span
                        key={hex}
                        className={styles.paletteDot}
                        style={{ background: hex }}
                      />
                    ))}
                  </span>
                  <strong style={{ fontSize: "12.5px", color: "var(--text)" }}>
                    {copy.name}
                  </strong>
                  <span
                    style={{ fontSize: "11px", color: "var(--muted)", lineHeight: 1.3 }}
                  >
                    {copy.tagline}
                  </span>
                </ActionButton>
              );
            })}
          </div>
        </div>

        <div className={styles.grid2}>
          <div className={styles.field}>
            <TextField
              variant="basic"
              id="des-title"
              className={styles.input}
              placeholder={settings.name}
              value={design.titleOverride ?? ""}
              onChange={(e) => updateDesign({ titleOverride: e.target.value })}
              label={des.displayTitle}
            />
          </div>
          <div className={styles.field}>
            <TextField
              variant="basic"
              id="des-sub"
              className={styles.input}
              placeholder={settings.semester || des.subtitlePlaceholder}
              value={design.subtitle ?? ""}
              onChange={(e) => updateDesign({ subtitle: e.target.value })}
              label={des.subtitle}
            />
          </div>
        </div>

        <div className={styles.grid3}>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="des-bg">
              {des.background}
            </label>
            <TextField
              variant="basic"
              standalone
              id="des-bg"
              type="color"
              className={styles.input}
              style={{ padding: "3px" }}
              value={design.bgColor}
              onChange={(e) => updateDesign({ bgColor: e.target.value })}
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="des-txt">
              {des.textInk}
            </label>
            <TextField
              variant="basic"
              standalone
              id="des-txt"
              type="color"
              className={styles.input}
              style={{ padding: "3px" }}
              value={design.textColor}
              onChange={(e) => updateDesign({ textColor: e.target.value })}
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="des-acc">
              {des.accent}
            </label>
            <TextField
              variant="basic"
              standalone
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
            variant="basic"
            label={des.fontFamily}
            layout="stacked"
            value={design.fontFamily}
            onChange={(v) =>
              updateDesign({ fontFamily: v as DesignSettings["fontFamily"] })
            }
            options={[
              { value: "ui", label: des.fontSans },
              { value: "mono", label: des.fontMono },
              { value: "serif", label: des.fontSerif },
            ]}
          />
          <CustomSelect
            variant="basic"
            label={des.pattern}
            layout="stacked"
            value={design.pattern}
            onChange={(v) => updateDesign({ pattern: v as BackgroundPattern })}
            options={[
              { value: "none", label: des.patternSolid },
              { value: "dots", label: des.patternDots },
              { value: "grid", label: des.patternGrid },
              { value: "diagonal", label: des.patternDiagonal },
            ]}
          />
          <CustomSelect
            variant="basic"
            label={des.density}
            layout="stacked"
            value={design.density}
            onChange={(v) => updateDesign({ density: v as DesignSettings["density"] })}
            options={[
              { value: "compact", label: des.densityCompact },
              { value: "comfortable", label: des.densityComfortable },
              { value: "spacious", label: des.densitySpacious },
            ]}
          />
        </div>

        <div className={styles.grid2}>
          <div className={styles.field}>
            <span className={styles.label}>
              {des.cornerRadius.replace("{px}", String(design.borderRadius))}
            </span>
            <RangeInput
              min={0}
              max={24}
              value={design.borderRadius}
              onChange={(e) => updateDesign({ borderRadius: Number(e.target.value) })}
            />
          </div>
          <div className={styles.field}>
            <span className={styles.label}>
              {des.borderThickness.replace("{px}", String(design.borderWidth))}
            </span>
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
          <span className={styles.label}>{des.contentVisibility}</span>
          <div className={styles.grid3}>
            <label className={styles.checkboxLabel}>
              <Checkbox
                checked={design.showShapes}
                onChange={(e) => updateDesign({ showShapes: e.target.checked })}
              />
              <span>{des.visShapes}</span>
            </label>
            <label className={styles.checkboxLabel}>
              <Checkbox
                checked={design.showCode}
                onChange={(e) => updateDesign({ showCode: e.target.checked })}
              />
              <span>{des.visCode}</span>
            </label>
            <label className={styles.checkboxLabel}>
              <Checkbox
                checked={design.showRoom}
                onChange={(e) => updateDesign({ showRoom: e.target.checked })}
              />
              <span>{des.visRoom}</span>
            </label>
            <label className={styles.checkboxLabel}>
              <Checkbox
                checked={design.showLecturer}
                onChange={(e) => updateDesign({ showLecturer: e.target.checked })}
              />
              <span>{des.visLecturer}</span>
            </label>
            <label className={styles.checkboxLabel}>
              <Checkbox
                checked={design.showTime}
                onChange={(e) => updateDesign({ showTime: e.target.checked })}
              />
              <span>{des.visTimes}</span>
            </label>
            <label className={styles.checkboxLabel}>
              <Checkbox
                checked={design.showSummary}
                onChange={(e) => updateDesign({ showSummary: e.target.checked })}
              />
              <span>{des.visSummary}</span>
            </label>
          </div>
        </div>
      </section>

      {/* Right: Live Styled Preview */}
      <section className={styles.mainPanel} aria-label={des.previewAria}>
        <div className={styles.panelHeader}>
          <h2 className={styles.panelTitle}>
            <span className={styles.geoSquare} aria-hidden="true" />
            {des.livePreviewTitle}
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
            {(design.subtitle ||
              settings.semester ||
              (design.showStudentName && settings.studentName)) && (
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
              <div
                style={{
                  fontSize: "11.5px",
                  fontWeight: 700,
                  color: design.accentColor,
                  marginTop: "4px",
                }}
              >
                {des.summaryLine
                  .replace("{subjects}", String(insights.totalSubjects))
                  .replace("{credits}", String(insights.totalCredits))
                  .replace(
                    "{duration}",
                    formatDuration(
                      insights.totalScheduledMinutes,
                      t.classScheduleMaker.durationUnits
                    )
                  )}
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
                <div
                  key={day}
                  style={{ display: "flex", flexDirection: "column", gap: "4px" }}
                >
                  <div
                    style={{
                      textAlign: "center",
                      fontSize: "11px",
                      fontWeight: 800,
                      paddingBottom: "4px",
                      borderBottom: `1.5px solid ${design.textColor}33`,
                    }}
                  >
                    {wd.short[day].toUpperCase()}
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
                          <div
                            style={{
                              fontWeight: 800,
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            }}
                          >
                            {design.showCode && c?.code ? `${c.code} ` : ""}
                            {c?.name ?? t.classScheduleMaker.planner.classFallback}
                          </div>
                          {design.showTime && height >= 36 && (
                            <div style={{ opacity: 0.85, fontSize: "9.5px" }}>
                              {formatMinutes(item.session.startMin, settings.timeFormat)}
                            </div>
                          )}
                          {design.showRoom &&
                            height >= 52 &&
                            (item.session.room ?? c?.defaultRoom) && (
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
