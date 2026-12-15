"use client";

import { useEffect, useState } from "react";
import { CalendarPlus } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Checkbox } from "@/components/ui/checkbox";
import { DatePicker } from "@/components/ui/date-picker";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { NumberInput } from "@/components/ui/number-input";
import { useI18n } from "@/lib/i18n/context";
import { PLATFORM_SPECS } from "../data/platform-specs";
import { formatIsoDate, getWeekStartIso } from "../services/scheduling-intelligence";
import {
  generateWeeklyPlan,
  type PlannedSlotSuggestion,
} from "../services/weekly-planner";
import { makeDefaultChecklist } from "../store/storage";
import type { ContentItem, ContentWorkspace, PlatformId } from "../types";
import styles from "../styles.module.css";

interface WeeklyPlannerModalProps {
  open: boolean;
  workspace: ContentWorkspace;
  onClose: () => void;
  onApplySlots: (items: ContentItem[]) => void;
}

export function WeeklyPlannerModal({
  open,
  workspace,
  onClose,
  onApplySlots,
}: WeeklyPlannerModalProps) {
  const { t, locale } = useI18n();
  const dict = t.contentPlanner;
  const lang = locale === "id" ? "id" : "en";

  const [weekStartDate, setWeekStartDate] = useState(() =>
    getWeekStartIso(formatIsoDate(new Date()))
  );
  const [weeklyMinutes, setWeeklyMinutes] = useState<number>(240);
  const [reuseIdeas, setReuseIdeas] = useState(true);
  const [postsPerPlatform, setPostsPerPlatform] = useState<Record<PlatformId, number>>(
    () => {
      const map = {} as Record<PlatformId, number>;
      for (const p of workspace.activePlatforms) {
        map[p] = 2;
      }
      return map;
    }
  );
  const [preview, setPreview] = useState<PlannedSlotSuggestion[] | null>(null);

  useEffect(() => {
    if (!open) return;
    setPreview(null);
    const map = {} as Record<PlatformId, number>;
    for (const p of workspace.activePlatforms) {
      map[p] = 2;
    }
    setPostsPerPlatform(map);
  }, [open, workspace.id, workspace.activePlatforms]);

  const handleGenerate = () => {
    const result = generateWeeklyPlan(workspace, {
      weekStartDate,
      platforms: workspace.activePlatforms,
      postsPerPlatform,
      preferredDays: workspace.preferredDays,
      availableMinutesPerWeek: Number.isFinite(weeklyMinutes) ? weeklyMinutes : 240,
      campaignId: workspace.campaigns[0]?.id ?? null,
      reuseExistingIdeas: reuseIdeas,
    });
    setPreview(result);
  };

  const toggleSlot = (id: string) => {
    setPreview((prev) =>
      prev
        ? prev.map((slot) =>
            slot.id === id ? { ...slot, included: !slot.included } : slot
          )
        : prev
    );
  };

  const handleApply = () => {
    if (!preview) return;
    const selected = preview.filter((s) => s.included);
    if (selected.length === 0) return;

    const nowIso = new Date().toISOString();
    const defaultStatus =
      workspace.statuses.find((s) => s.category === "in_progress")?.id ??
      workspace.statuses[0]?.id ??
      "drafting";

    const newItems: ContentItem[] = selected.map((slot, idx) => {
      const id = `cnt-wk-${Date.now()}-${idx}`;
      const matchedIdea = slot.sourceIdeaId
        ? workspace.ideas.find((d) => d.id === slot.sourceIdeaId)
        : null;
      const sections: Record<string, string> = matchedIdea
        ? { hook: matchedIdea.hook, insight: matchedIdea.description }
        : {};
      return {
        id,
        workspaceId: workspace.id,
        title: slot.isEmptySlot
          ? `[${PLATFORM_SPECS[slot.platform].name}] ${dict.weeklyPlanner.emptySlot}`
          : slot.title,
        platform: slot.platform,
        format: slot.format,
        statusId: defaultStatus,
        pillarId: slot.pillarId,
        campaignId: slot.campaignId,
        parentContentId: null,
        sourceIdeaId: slot.sourceIdeaId,
        plannedDate: slot.date,
        plannedTime: slot.time,
        draftDeadline: null,
        productionDeadline: null,
        reviewDeadline: null,
        actualPublishedDate: null,
        publishedUrl: "",
        priority: matchedIdea?.priority ?? "medium",
        estimatedEffort: matchedIdea?.estimatedEffort ?? "medium",
        estimatedMinutes: slot.estimatedMinutes,
        targetAudience: matchedIdea?.targetAudience ?? workspace.targetAudience,
        objective: "",
        tags: matchedIdea?.tags ?? [],
        evergreen: false,
        evergreenReviewMonths: 6,
        archived: false,
        sections,
        scenes: [],
        checklist: makeDefaultChecklist(slot.format, lang, id),
        assets: [],
        snapshots: [],
        researchNotes: matchedIdea?.inspirationNotes ?? "",
        sourceLinks: matchedIdea?.referenceUrl ?? "",
        visualDirection: "",
        productionNotes: "",
        postPubNotes: "",
        createdAt: nowIso,
        updatedAt: nowIso,
      };
    });

    onApplySlots(newItems);
    onClose();
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={dict.weeklyPlanner.title}
      maxWidth={720}
      footer={
        <>
          <ActionButton variant="secondary" onClick={onClose}>
            {dict.common.cancel}
          </ActionButton>
          {preview ? (
            <ActionButton
              variant="primary"
              onClick={handleApply}
              disabled={!preview.some((s) => s.included)}
            >
              <CalendarPlus size={15} aria-hidden="true" />
              {dict.weeklyPlanner.applySelected}
            </ActionButton>
          ) : (
            <ActionButton variant="primary" onClick={handleGenerate}>
              <CalendarPlus size={15} aria-hidden="true" />
              {dict.weeklyPlanner.generate}
            </ActionButton>
          )}
        </>
      }
    >
      <div className={styles.root}>
        <p className={styles.sectionSub}>{dict.weeklyPlanner.subtitle}</p>

        <div className={styles.twoCol}>
          <DatePicker
            label={dict.weeklyPlanner.weekStart}
            value={weekStartDate}
            onChange={(val) => val && setWeekStartDate(val)}
            locale={lang}
            variant="compact"
          />
          <NumberInput
            label={dict.weeklyPlanner.weeklyMinutes}
            value={weeklyMinutes}
            min={30}
            max={2400}
            variant="compact"
            onChange={(e) => {
              const v = Number(e.target.value);
              setWeeklyMinutes(Number.isFinite(v) ? v : 240);
            }}
          />
        </div>

        <div>
          <p className={styles.statLabel} style={{ marginBottom: "8px" }}>
            {dict.setupModal.platformsLabel}
          </p>
          <div className={styles.twoCol}>
            {workspace.activePlatforms.map((platform) => (
              <NumberInput
                key={platform}
                label={PLATFORM_SPECS[platform].name}
                value={postsPerPlatform[platform] ?? 0}
                min={0}
                max={14}
                variant="compact"
                onChange={(e) => {
                  const n = Number(e.target.value);
                  setPostsPerPlatform((prev) => ({
                    ...prev,
                    [platform]: Number.isFinite(n) && n >= 0 ? n : 0,
                  }));
                }}
              />
            ))}
          </div>
        </div>

        <label
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            cursor: "pointer",
            fontSize: "0.88rem",
            fontWeight: 600,
          }}
        >
          <Checkbox
            checked={reuseIdeas}
            onChange={(e) => setReuseIdeas(e.target.checked)}
          />
          <span>{dict.weeklyPlanner.reuseIdeas}</span>
        </label>

        {preview && (
          <div className={styles.panel}>
            <div className={styles.sectionHeader}>
              <h3 className={styles.sectionTitle}>
                {dict.weeklyPlanner.generate} ({preview.length})
              </h3>
              <ActionButton variant="secondary" size="sm" onClick={handleGenerate}>
                Refresh
              </ActionButton>
            </div>
            <div className={styles.listRows}>
              {preview.map((slot) => {
                const pillarName =
                  workspace.pillars.find((p) => p.id === slot.pillarId)?.name ?? "";
                return (
                  <div key={slot.id} className={styles.listRow}>
                    <label
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "8px",
                        cursor: "pointer",
                        fontSize: "0.86rem",
                      }}
                    >
                      <Checkbox
                        checked={slot.included}
                        onChange={() => toggleSlot(slot.id)}
                      />
                      <span>
                        {slot.isEmptySlot
                          ? `${slot.date} · ${PLATFORM_SPECS[slot.platform].name} · ${dict.weeklyPlanner.emptySlot}`
                          : `${slot.date} · ${PLATFORM_SPECS[slot.platform].name} · ${slot.title}`}
                      </span>
                    </label>
                    <div className={styles.topbarGroup}>
                      {pillarName && (
                        <span className={styles.statusBadge}>{pillarName}</span>
                      )}
                      <span className={styles.statusBadge}>
                        ~{slot.estimatedMinutes}m
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </ModalDialog>
  );
}
