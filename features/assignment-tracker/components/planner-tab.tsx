"use client";

import { useMemo, useState } from "react";
import { CalendarPlus, Check, Flame, Plus } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomSelect } from "@/components/ui/custom-select";
import { DatePicker } from "@/components/ui/date-picker";
import { NumberInput } from "@/components/ui/number-input";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { TextField } from "@/components/ui/text-field";
import { useI18n } from "@/lib/i18n/context";
import { SUBMITTED_STATUSES } from "../constants/index";
import { formatIsoDate } from "../services/priority-engine";
import {
  generateStudyPlan,
  type StudyPlanPreviewResult,
} from "../services/study-planner";
import { buildWorkloadHeatmap, type ClassBusyWindow } from "../services/workload-heatmap";
import type { AssignmentWorkspace, PlannedStudyBlock } from "../types/index";
import styles from "../styles.module.css";

interface PlannerTabProps {
  workspace: AssignmentWorkspace;
  classBusyWindows: ClassBusyWindow[];
  hasClassSchedule: boolean;
  onUpdateStudyPrefs: (patch: Partial<AssignmentWorkspace["studyPreferences"]>) => void;
  onSavePlannedBlocks: (blocks: PlannedStudyBlock[]) => void;
  onAddManualBlock: (block: Omit<PlannedStudyBlock, "id" | "manual">) => void;
  onToggleBlockDone: (id: string) => void;
}

export function PlannerTab({
  workspace,
  classBusyWindows,
  hasClassSchedule,
  onUpdateStudyPrefs,
  onSavePlannedBlocks,
  onAddManualBlock,
  onToggleBlockDone,
}: PlannerTabProps) {
  const { t, locale } = useI18n();
  const dict = t.assignmentTracker;
  const lang = locale === "id" ? "id" : "en";
  const todayIso = formatIsoDate(new Date());

  const [horizon, setHorizon] = useState<"7" | "14">("7");
  const [preview, setPreview] = useState<StudyPlanPreviewResult | null>(null);

  // Manual block form
  const openAssignments = useMemo(
    () =>
      workspace.assignments.filter(
        (a) => !a.archived && !SUBMITTED_STATUSES.has(a.status)
      ),
    [workspace.assignments]
  );
  const [manualAsgId, setManualAsgId] = useState(() => openAssignments[0]?.id ?? "");
  const [manualDate, setManualDate] = useState(todayIso);
  const [manualTime, setManualTime] = useState("19:00");
  const [manualDuration, setManualDuration] = useState<number>(60);

  const heatmap = useMemo(
    () =>
      buildWorkloadHeatmap(workspace, {
        startDateIso: todayIso,
        horizonDays: Number(horizon),
        classBusyWindows: workspace.studyPreferences.respectClassSchedule
          ? classBusyWindows
          : [],
      }),
    [workspace, todayIso, horizon, classBusyWindows]
  );

  const handlePreviewPlan = () => {
    const plan = generateStudyPlan(workspace, {
      startDateIso: todayIso,
      horizonDays: Number(horizon),
      classBusyWindows,
    });
    setPreview(plan);
  };

  const handleApplyPlan = () => {
    if (!preview) return;
    onSavePlannedBlocks([...preview.preservedManualBlocks, ...preview.suggestedBlocks]);
    setPreview(null);
  };

  return (
    <div className={styles.root}>
      {/* Workload Heatmap Section */}
      <section className={styles.panel}>
        <div className={styles.sectionHeader}>
          <div>
            <h2 className={styles.sectionTitle}>
              <Flame size={17} aria-hidden="true" /> {dict.planner.heatmapTitle}
            </h2>
            <p className={styles.sectionSub}>{dict.planner.heatmapSub}</p>
          </div>
          <SegmentedTabs
            value={horizon}
            onChange={(v) => setHorizon(v as "7" | "14")}
            size="sm"
            options={[
              { value: "7", label: dict.planner.horizon7 },
              { value: "14", label: dict.planner.horizon14 },
            ]}
          />
        </div>

        <div className={styles.statsStrip}>
          <div className={styles.statCell}>
            <span className={styles.statValue}>
              {(heatmap.totalRequiredMinutes / 60).toFixed(1)}h
            </span>
            <span className={styles.statLabel}>{dict.planner.requiredLabel}</span>
          </div>
          <div className={styles.statCell}>
            <span className={styles.statValue}>
              {(heatmap.totalCapacityMinutes / 60).toFixed(1)}h
            </span>
            <span className={styles.statLabel}>{dict.planner.capacityLabel}</span>
          </div>
          <div className={styles.statCell}>
            <span className={styles.statValue}>
              {(heatmap.unscheduledEffortMinutes / 60).toFixed(1)}h
            </span>
            <span className={styles.statLabel}>{dict.planner.unscheduledLabel}</span>
          </div>
          <div className={styles.statCell}>
            <span className={styles.statValue}>{heatmap.overloadedDaysCount}</span>
            <span className={styles.statLabel}>{dict.planner.overloadedLabel}</span>
          </div>
        </div>

        <div className={styles.heatmapGrid}>
          {heatmap.days.map((day) => (
            <div
              key={day.date}
              className={`${styles.heatmapCell} ${styles[`heatmap_${day.category}`]}`}
            >
              <div className={styles.sectionHeader}>
                <strong style={{ fontSize: "0.84rem" }}>{day.date}</strong>
                <span className={styles.statusBadge}>{day.category.toUpperCase()}</span>
              </div>
              <div className={styles.sectionSub}>
                Scheduled: {day.scheduledSessionMinutes}m · Est. load:{" "}
                {day.estimatedPressureMinutes}m
              </div>
              <div className={styles.sectionSub}>
                Capacity: {day.capacityMinutes}m
                {day.dueCount > 0 ? ` · ${day.dueCount} due` : ""}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Study Planner Controls & Preview */}
      <div className={styles.twoCol}>
        <section className={styles.panel}>
          <h3 className={styles.sectionTitle}>{dict.planner.smartPlannerTitle}</h3>
          <Alert variant="info">{dict.planner.preserveNotice}</Alert>

          <div className={styles.twoCol}>
            <NumberInput
              label={dict.planner.capacityPerDay}
              value={workspace.studyPreferences.dailyStudyMinutes}
              min={15}
              max={720}
              variant="compact"
              onChange={(e) => {
                const n = Number(e.target.value);
                if (Number.isFinite(n) && n > 0) {
                  onUpdateStudyPrefs({ dailyStudyMinutes: n });
                }
              }}
            />
            <CustomSelect
              label={dict.planner.preferredTimeLabel}
              layout="stacked"
              variant="compact"
              value={workspace.studyPreferences.preferredTimeWindow}
              onChange={(v) =>
                onUpdateStudyPrefs({
                  preferredTimeWindow: v as "morning" | "afternoon" | "evening",
                })
              }
              options={[
                { value: "morning", label: dict.planner.timeWindows.morning },
                { value: "afternoon", label: dict.planner.timeWindows.afternoon },
                { value: "evening", label: dict.planner.timeWindows.evening },
              ]}
            />
          </div>

          {hasClassSchedule && (
            <label
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                cursor: "pointer",
                fontSize: "0.85rem",
              }}
            >
              <Checkbox
                checked={workspace.studyPreferences.respectClassSchedule}
                onChange={(e) =>
                  onUpdateStudyPrefs({
                    respectClassSchedule: e.target.checked,
                  })
                }
              />
              <span>
                {dict.planner.classIntegration} ({classBusyWindows.length} blocks)
              </span>
            </label>
          )}

          <div className={styles.topbarGroup}>
            <ActionButton variant="primary" onClick={handlePreviewPlan}>
              <CalendarPlus size={15} aria-hidden="true" />
              {dict.planner.generatePlan}
            </ActionButton>
            {preview && (
              <ActionButton variant="secondary" onClick={handleApplyPlan}>
                <Check size={15} aria-hidden="true" />
                {dict.planner.applyPlan} ({preview.suggestedBlocks.length})
              </ActionButton>
            )}
          </div>

          {preview && (
            <div className={styles.root}>
              {preview.insufficientCapacity && (
                <Alert variant="warning">
                  {dict.planner.insufficientWarning}{" "}
                  {preview.unscheduledAssignments
                    .map((u) => `${u.title} (${(u.unscheduledMinutes / 60).toFixed(1)}h)`)
                    .join(", ")}
                </Alert>
              )}

              <div className={styles.listRows}>
                {preview.suggestedBlocks.map((blk) => (
                  <div key={blk.id} className={styles.listRow}>
                    <div>
                      <strong>{blk.label}</strong>
                      <div className={styles.sectionSub}>
                        {blk.date} · {blk.startTime}
                      </div>
                    </div>
                    <span className={styles.statusBadge}>{blk.durationMinutes} min</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Saved / Manual Study Sessions */}
        <section className={styles.panel}>
          <h3 className={styles.sectionTitle}>{dict.planner.scheduledSessionsTitle}</h3>

          {openAssignments.length > 0 && (
            <div className={styles.root}>
              <div className={styles.twoCol}>
                <CustomSelect
                  label={dict.planner.assignmentLabel}
                  layout="stacked"
                  variant="compact"
                  value={manualAsgId || openAssignments[0]?.id || ""}
                  onChange={setManualAsgId}
                  options={openAssignments.map((a) => ({
                    value: a.id,
                    label: a.title,
                  }))}
                />
                <DatePicker
                  label={dict.planner.dateLabel}
                  value={manualDate}
                  onChange={(v) => v && setManualDate(v)}
                  locale={lang}
                  variant="compact"
                />
              </div>
              <div className={styles.toolbar}>
                <TextField
                  label={dict.planner.startLabel}
                  value={manualTime}
                  onChange={(e) => setManualTime(e.target.value)}
                  variant="compact"
                />
                <NumberInput
                  label={dict.planner.minutesLabel}
                  value={manualDuration}
                  min={15}
                  max={240}
                  variant="compact"
                  onChange={(e) => setManualDuration(Number(e.target.value) || 60)}
                />
                <ActionButton
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    const target =
                      openAssignments.find((a) => a.id === manualAsgId) ??
                      openAssignments[0];
                    if (!target) return;
                    onAddManualBlock({
                      assignmentId: target.id,
                      subtaskId: null,
                      date: manualDate,
                      startTime: manualTime || "19:00",
                      durationMinutes: manualDuration,
                      label: target.title,
                      done: false,
                    });
                  }}
                >
                  <Plus size={14} aria-hidden="true" /> {dict.planner.addManualSession}
                </ActionButton>
              </div>
            </div>
          )}

          <div className={styles.listRows}>
            {workspace.plannedBlocks.length === 0 ? (
              <p className={styles.sectionSub}>{dict.planner.noSessions}</p>
            ) : (
              workspace.plannedBlocks.map((blk) => (
                <div key={blk.id} className={styles.listRow}>
                  <label
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "8px",
                      cursor: "pointer",
                      textDecoration: blk.done ? "line-through" : "none",
                    }}
                  >
                    <Checkbox
                      checked={blk.done}
                      onChange={() => onToggleBlockDone(blk.id)}
                    />
                    <span>
                      <strong>{blk.label}</strong> ({blk.date} · {blk.startTime} ·{" "}
                      {blk.durationMinutes}m)
                    </span>
                  </label>
                  <span className={styles.statusBadge}>
                    {blk.manual ? "Manual" : "Suggested"}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
