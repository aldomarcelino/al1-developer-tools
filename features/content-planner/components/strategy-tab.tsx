"use client";

import { useMemo, useState } from "react";
import { Flag, Plus, Target, Trash2 } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { CustomSelect } from "@/components/ui/custom-select";
import { DatePicker } from "@/components/ui/date-picker";
import { NumberInput } from "@/components/ui/number-input";
import { TextAreaField, TextField } from "@/components/ui/text-field";
import { useI18n } from "@/lib/i18n/context";
import { PILLAR_COLORS } from "../constants";
import { PLATFORM_SPECS } from "../data/platform-specs";
import { computePillarMix } from "../services/analytics";
import { formatIsoDate, getWeekStartIso } from "../services/scheduling-intelligence";
import type {
  ContentCampaign,
  ContentPillar,
  ContentWorkspace,
  PillarColorToken,
  PlatformId,
  PublishingGoal,
  WeeklyReview,
} from "../types";
import styles from "../styles.module.css";

interface StrategyTabProps {
  workspace: ContentWorkspace;
  onSavePillar: (pillar: ContentPillar) => void;
  onDeletePillar: (id: string) => void;
  onSaveCampaign: (campaign: ContentCampaign) => void;
  onDeleteCampaign: (id: string) => void;
  onSaveGoal: (goal: PublishingGoal) => void;
  onDeleteGoal: (id: string) => void;
  onSaveReview: (review: WeeklyReview) => void;
}

export function StrategyTab({
  workspace,
  onSavePillar,
  onDeletePillar,
  onSaveCampaign,
  onDeleteCampaign,
  onSaveGoal,
  onDeleteGoal,
  onSaveReview,
}: StrategyTabProps) {
  const { t, locale } = useI18n();
  const dict = t.contentPlanner;
  const lang = locale === "id" ? "id" : "en";
  const todayIso = formatIsoDate(new Date());
  const currentWeek = getWeekStartIso(todayIso);

  // Add Pillar state
  const [pillarName, setPillarName] = useState("");
  const [pillarPercent, setPillarPercent] = useState<number>(20);
  const [pillarColor, setPillarColor] = useState<PillarColorToken>("orange");

  // Add Campaign state
  const [campName, setCampName] = useState("");
  const [campObjective, setCampObjective] = useState("");
  const [campStart, setCampStart] = useState(todayIso);
  const [campEnd, setCampEnd] = useState(todayIso);
  const [campTarget, setCampTarget] = useState<number>(5);

  // Add Goal state
  const [goalTitle, setGoalTitle] = useState("");
  const [goalKind, setGoalKind] = useState<"activity" | "outcome">("activity");
  const [goalTarget, setGoalTarget] = useState<number>(3);
  const [goalPlatform, setGoalPlatform] = useState<PlatformId | "all">("all");

  // Weekly review state
  const existingReview = workspace.weeklyReviews[currentWeek];
  const [reviewForm, setReviewForm] = useState<WeeklyReview>(() => ({
    weekStart: currentWeek,
    plannedSummary: existingReview?.plannedSummary ?? "",
    publishedSummary: existingReview?.publishedSummary ?? "",
    wentWell: existingReview?.wentWell ?? "",
    needsWork: existingReview?.needsWork ?? "",
    improveNext: existingReview?.improveNext ?? "",
    updatedAt: new Date().toISOString(),
  }));

  const pillarMix = useMemo(() => computePillarMix(workspace), [workspace]);
  const statusMap = useMemo(
    () => new Map(workspace.statuses.map((s) => [s.id, s])),
    [workspace.statuses]
  );

  const handleAddPillar = () => {
    if (!pillarName.trim()) return;
    onSavePillar({
      id: `pil-${Date.now()}`,
      name: pillarName.trim(),
      description: "",
      targetAudience: workspace.targetAudience,
      objective: "",
      exampleTopics: "",
      targetPercent: Number.isFinite(pillarPercent) ? pillarPercent : 20,
      colorToken: pillarColor,
      archived: false,
    });
    setPillarName("");
  };

  const handleAddCampaign = () => {
    if (!campName.trim()) return;
    onSaveCampaign({
      id: `camp-${Date.now()}`,
      name: campName.trim(),
      objective: campObjective.trim(),
      startDate: campStart || todayIso,
      endDate: campEnd || todayIso,
      targetAudience: workspace.targetAudience,
      keyMessage: "",
      platforms: workspace.activePlatforms,
      publishingTarget: Number.isFinite(campTarget) ? campTarget : 5,
      notes: "",
    });
    setCampName("");
    setCampObjective("");
  };

  const handleAddGoal = () => {
    if (!goalTitle.trim()) return;
    onSaveGoal({
      id: `goal-${Date.now()}`,
      title: goalTitle.trim(),
      kind: goalKind,
      period: "weekly",
      platform: goalPlatform,
      targetCount: Number.isFinite(goalTarget) && goalTarget > 0 ? goalTarget : 1,
      currentOutcomeValue: goalKind === "outcome" ? 0 : undefined,
    });
    setGoalTitle("");
  };

  return (
    <div className={styles.root}>
      {/* Pillars + Mix */}
      <section className={styles.panel}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>{dict.strategy.pillarsTitle}</h2>
        </div>

        <div className={styles.toolbar}>
          <TextField
            value={pillarName}
            onChange={(e) => setPillarName(e.target.value)}
            placeholder={dict.strategy.pillarNamePlaceholder}
            variant="compact"
          />
          <NumberInput
            value={pillarPercent}
            min={5}
            max={100}
            variant="compact"
            aria-label={dict.strategy.targetShare}
            onChange={(e) => {
              const n = Number(e.target.value);
              setPillarPercent(Number.isFinite(n) ? n : 20);
            }}
          />
          <CustomSelect
            value={pillarColor}
            onChange={(v) => setPillarColor(v as PillarColorToken)}
            variant="compact"
            ariaLabel={dict.strategy.colorTokenLabel}
            options={PILLAR_COLORS.map((c) => ({ value: c, label: c }))}
          />
          <ActionButton variant="primary" size="sm" onClick={handleAddPillar}>
            <Plus size={15} aria-hidden="true" />
            {dict.strategy.addPillar}
          </ActionButton>
        </div>

        <div className={styles.listRows}>
          {pillarMix.map((row) => (
            <div key={row.pillar.id} className={styles.listRow}>
              <div style={{ flex: 1, minWidth: "240px", display: "grid", gap: "6px" }}>
                <div className={styles.topbarGroup}>
                  <span
                    className={`${styles.badge} ${
                      styles[`tone_${row.pillar.colorToken}`]
                    }`}
                  >
                    {row.pillar.name}
                  </span>
                  {row.underrepresented && (
                    <span className={`${styles.badge} ${styles.tone_orange}`}>
                      {dict.strategy.underrepresented}
                    </span>
                  )}
                </div>
                <div className={styles.sectionSub}>
                  {dict.strategy.targetShare}: {row.targetPercent}% ·{" "}
                  {dict.strategy.plannedShare}: {row.plannedPercent}% ({row.plannedCount})
                  · {dict.strategy.publishedShare}: {row.publishedPercent}% (
                  {row.publishedCount})
                </div>
                <div className={styles.progressTrack}>
                  <div
                    className={styles.progressFill}
                    style={{
                      width: `${Math.min(
                        100,
                        row.publishedCount > 0 ? row.publishedPercent : row.plannedPercent
                      )}%`,
                    }}
                  />
                </div>
              </div>
              <ActionButton
                variant="ghost"
                size="sm"
                iconOnly
                aria-label={dict.common.delete}
                onClick={() => onDeletePillar(row.pillar.id)}
              >
                <Trash2 size={14} aria-hidden="true" />
              </ActionButton>
            </div>
          ))}
        </div>
      </section>

      {/* Campaigns + Visual Timeline */}
      <section className={styles.panel}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>
            <Flag size={16} aria-hidden="true" /> {dict.strategy.campaignsTitle}
          </h2>
        </div>

        <div className={styles.twoCol}>
          <TextField
            value={campName}
            onChange={(e) => setCampName(e.target.value)}
            placeholder={dict.strategy.campaignNamePlaceholder}
            variant="compact"
          />
          <TextField
            value={campObjective}
            onChange={(e) => setCampObjective(e.target.value)}
            placeholder={dict.setupModal.objectivesPlaceholder}
            variant="compact"
          />
        </div>

        <div className={styles.toolbar}>
          <DatePicker
            label={dict.strategy.campaignStart}
            value={campStart}
            onChange={(v) => v && setCampStart(v)}
            locale={lang}
            variant="compact"
          />
          <DatePicker
            label={dict.strategy.campaignEnd}
            value={campEnd}
            onChange={(v) => v && setCampEnd(v)}
            locale={lang}
            variant="compact"
          />
          <NumberInput
            label={dict.strategy.campaignTargetPosts}
            value={campTarget}
            min={1}
            max={100}
            variant="compact"
            onChange={(e) => {
              const n = Number(e.target.value);
              setCampTarget(Number.isFinite(n) ? n : 5);
            }}
          />
          <ActionButton variant="primary" size="sm" onClick={handleAddCampaign}>
            <Plus size={15} aria-hidden="true" />
            {dict.strategy.addCampaign}
          </ActionButton>
        </div>

        <div className={styles.listRows}>
          {workspace.campaigns.map((camp) => {
            const linked = workspace.items.filter(
              (i) => !i.archived && i.campaignId === camp.id
            );
            const publishedCount = linked.filter(
              (i) =>
                statusMap.get(i.statusId)?.category === "published" ||
                Boolean(i.actualPublishedDate)
            ).length;
            const pct =
              camp.publishingTarget > 0
                ? Math.min(
                    100,
                    Math.round((publishedCount / camp.publishingTarget) * 100)
                  )
                : 0;

            return (
              <div key={camp.id} className={styles.listRow}>
                <div style={{ flex: 1, display: "grid", gap: "6px" }}>
                  <div className={styles.topbarGroup}>
                    <strong>{camp.name}</strong>
                    <span className={styles.statusBadge}>
                      {camp.startDate} to {camp.endDate}
                    </span>
                    <span className={styles.statusBadge}>
                      {publishedCount}/{camp.publishingTarget} published · {linked.length}{" "}
                      linked
                    </span>
                  </div>
                  {camp.objective && (
                    <span className={styles.sectionSub}>{camp.objective}</span>
                  )}
                  <div className={styles.progressTrack}>
                    <div className={styles.progressFill} style={{ width: `${pct}%` }} />
                  </div>
                </div>
                <ActionButton
                  variant="ghost"
                  size="sm"
                  iconOnly
                  aria-label={dict.common.delete}
                  onClick={() => onDeleteCampaign(camp.id)}
                >
                  <Trash2 size={14} aria-hidden="true" />
                </ActionButton>
              </div>
            );
          })}
        </div>
      </section>

      <div className={styles.twoCol}>
        {/* Publishing Goals */}
        <section className={styles.panel}>
          <h2 className={styles.sectionTitle}>
            <Target size={16} aria-hidden="true" /> {dict.strategy.goalsTitle}
          </h2>
          <div className={styles.toolbar}>
            <TextField
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
              placeholder={dict.strategy.goalPlaceholder}
              variant="compact"
            />
            <CustomSelect
              value={goalKind}
              onChange={(v) => setGoalKind(v as "activity" | "outcome")}
              variant="compact"
              ariaLabel={dict.strategy.goalKindLabel}
              options={[
                { value: "activity", label: dict.strategy.goalActivity },
                { value: "outcome", label: dict.strategy.goalOutcome },
              ]}
            />
            <CustomSelect
              value={goalPlatform}
              onChange={(v) => setGoalPlatform(v as PlatformId | "all")}
              variant="compact"
              ariaLabel={dict.common.fields.platform}
              options={[
                { value: "all", label: dict.common.all },
                ...workspace.activePlatforms.map((p) => ({
                  value: p,
                  label: PLATFORM_SPECS[p].name,
                })),
              ]}
            />
            <NumberInput
              value={goalTarget}
              min={1}
              max={1000000}
              variant="compact"
              aria-label={dict.strategy.goalTargetLabel}
              onChange={(e) => {
                const n = Number(e.target.value);
                setGoalTarget(Number.isFinite(n) && n > 0 ? n : 1);
              }}
            />
            <ActionButton variant="primary" size="sm" onClick={handleAddGoal}>
              <Plus size={15} aria-hidden="true" />
              {dict.strategy.addGoal}
            </ActionButton>
          </div>

          <div className={styles.listRows}>
            {workspace.goals.map((goal) => (
              <div key={goal.id} className={styles.listRow}>
                <div>
                  <strong>{goal.title}</strong>
                  <div className={styles.sectionSub}>
                    {goal.kind === "activity"
                      ? dict.strategy.goalActivityNote
                      : dict.strategy.goalOutcomeNote}
                  </div>
                </div>
                <div className={styles.topbarGroup}>
                  {goal.kind === "outcome" && (
                    <NumberInput
                      value={goal.currentOutcomeValue ?? 0}
                      min={0}
                      max={10000000}
                      variant="compact"
                      aria-label={dict.strategy.goalCurrentOutcomeLabel}
                      onChange={(e) => {
                        const n = Number(e.target.value);
                        onSaveGoal({
                          ...goal,
                          currentOutcomeValue: Number.isFinite(n) ? n : 0,
                        });
                      }}
                    />
                  )}
                  <span className={styles.statusBadge}>
                    {dict.strategy.goalTargetBadge.replace(
                      "{count}",
                      String(goal.targetCount)
                    )}
                  </span>
                  <ActionButton
                    variant="ghost"
                    size="sm"
                    iconOnly
                    aria-label={dict.common.delete}
                    onClick={() => onDeleteGoal(goal.id)}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </ActionButton>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Weekly Review */}
        <section className={styles.panel}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              {dict.strategy.weeklyReviewTitle} ({currentWeek})
            </h2>
            <ActionButton
              variant="primary"
              size="sm"
              onClick={() =>
                onSaveReview({
                  ...reviewForm,
                  updatedAt: new Date().toISOString(),
                })
              }
            >
              {dict.strategy.saveReview}
            </ActionButton>
          </div>
          <TextAreaField
            label={dict.strategy.reviewPrompts.plannedSummary}
            value={reviewForm.plannedSummary}
            onChange={(e) =>
              setReviewForm((p) => ({ ...p, plannedSummary: e.target.value }))
            }
            rows={2}
          />
          <TextAreaField
            label={dict.strategy.reviewPrompts.publishedSummary}
            value={reviewForm.publishedSummary}
            onChange={(e) =>
              setReviewForm((p) => ({ ...p, publishedSummary: e.target.value }))
            }
            rows={2}
          />
          <TextAreaField
            label={dict.strategy.reviewPrompts.wentWell}
            value={reviewForm.wentWell}
            onChange={(e) => setReviewForm((p) => ({ ...p, wentWell: e.target.value }))}
            rows={2}
          />
          <TextAreaField
            label={dict.strategy.reviewPrompts.improveNext}
            value={reviewForm.improveNext}
            onChange={(e) =>
              setReviewForm((p) => ({ ...p, improveNext: e.target.value }))
            }
            rows={2}
          />
        </section>
      </div>
    </div>
  );
}
