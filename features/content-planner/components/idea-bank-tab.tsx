"use client";

import { useMemo, useState } from "react";
import { ArrowRightCircle, Copy, Lightbulb, Plus, Star, Trash2 } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { CustomSelect } from "@/components/ui/custom-select";
import { NumberInput } from "@/components/ui/number-input";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { TextField } from "@/components/ui/text-field";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useI18n } from "@/lib/i18n/context";
import { CONTENT_FORMATS } from "../constants";
import { PLATFORM_SPECS } from "../data/platform-specs";
import type {
  ContentFormat,
  ContentWorkspace,
  IdeaBucket,
  IdeaItem,
  PlatformId,
} from "../types";
import styles from "../styles.module.css";

interface IdeaBankTabProps {
  workspace: ContentWorkspace;
  onAddIdea: (partial: Partial<IdeaItem> & { title: string }) => void;
  onUpdateIdea: (ideaId: string, patch: Partial<IdeaItem>) => void;
  onDeleteIdea: (ideaId: string) => void;
  onConvertIdea: (ideaId: string) => void;
}

export function IdeaBankTab({
  workspace,
  onAddIdea,
  onUpdateIdea,
  onDeleteIdea,
  onConvertIdea,
}: IdeaBankTabProps) {
  const { t } = useI18n();
  const dict = t.contentPlanner;

  const [quickTitle, setQuickTitle] = useState("");
  const [quickHook, setQuickHook] = useState("");
  const [quickPlatform, setQuickPlatform] = useState<PlatformId>(
    workspace.activePlatforms[0] ?? "linkedin"
  );
  const [quickFormat, setQuickFormat] = useState<ContentFormat>("linkedin_text");
  const [quickPillarId, setQuickPillarId] = useState<string>("none");

  const [view, setView] = useState<"cards" | "matrix">("cards");
  const [bucketFilter, setBucketFilter] = useState<IdeaBucket | "all">("all");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 200).trim().toLowerCase();

  const pillarMap = useMemo(
    () => new Map(workspace.pillars.map((p) => [p.id, p])),
    [workspace.pillars]
  );

  const filteredIdeas = useMemo(() => {
    return workspace.ideas.filter((idea) => {
      if (bucketFilter !== "all" && idea.bucket !== bucketFilter) return false;
      if (!debouncedSearch) return true;
      return (
        idea.title.toLowerCase().includes(debouncedSearch) ||
        idea.hook.toLowerCase().includes(debouncedSearch) ||
        idea.description.toLowerCase().includes(debouncedSearch)
      );
    });
  }, [workspace.ideas, bucketFilter, debouncedSearch]);

  const handleQuickCapture = () => {
    if (!quickTitle.trim()) return;
    onAddIdea({
      title: quickTitle.trim(),
      hook: quickHook.trim(),
      platforms: [quickPlatform],
      format: quickFormat,
      pillarId: quickPillarId === "none" ? null : quickPillarId,
      bucket: "inbox",
    });
    setQuickTitle("");
    setQuickHook("");
  };

  const renderIdeaCard = (idea: IdeaItem) => {
    const pillar = idea.pillarId ? pillarMap.get(idea.pillarId) : null;
    return (
      <article key={idea.id} className={styles.panel}>
        <div className={styles.sectionHeader}>
          <div className={styles.pillToggleGroup}>
            {idea.platforms.map((p) => (
              <span key={p} className={styles.statusBadge}>
                {PLATFORM_SPECS[p].name}
              </span>
            ))}
            {pillar && (
              <span className={`${styles.badge} ${styles[`tone_${pillar.colorToken}`]}`}>
                {pillar.name}
              </span>
            )}
          </div>
          <div className={styles.topbarGroup}>
            <ActionButton
              size="sm"
              variant="ghost"
              iconOnly
              aria-label={dict.ideas.favoriteIdea}
              onClick={() => onUpdateIdea(idea.id, { favorite: !idea.favorite })}
            >
              <Star
                size={15}
                fill={idea.favorite ? "currentColor" : "none"}
                aria-hidden="true"
              />
            </ActionButton>
            <ActionButton
              size="sm"
              variant="ghost"
              iconOnly
              aria-label={dict.ideas.duplicateIdea}
              onClick={() =>
                onAddIdea({
                  ...idea,
                  title: `${idea.title} (${dict.common.copySuffix})`,
                  convertedContentId: null,
                })
              }
            >
              <Copy size={14} aria-hidden="true" />
            </ActionButton>
            <ActionButton
              size="sm"
              variant="ghost"
              iconOnly
              aria-label={dict.common.delete}
              onClick={() => onDeleteIdea(idea.id)}
            >
              <Trash2 size={14} aria-hidden="true" />
            </ActionButton>
          </div>
        </div>

        <h3 className={styles.sectionTitle}>{idea.title}</h3>
        {idea.hook && <p className={styles.sectionSub}>{idea.hook}</p>}

        {/* Transparent Manual Scores */}
        <div className={styles.toolbar}>
          <NumberInput
            label={dict.ideas.scores.impact}
            value={idea.scores.impact}
            min={1}
            max={5}
            variant="compact"
            onChange={(e) => {
              const v = Math.min(5, Math.max(1, Number(e.target.value) || 3));
              onUpdateIdea(idea.id, { scores: { ...idea.scores, impact: v } });
            }}
          />
          <NumberInput
            label={dict.ideas.scores.effort}
            value={idea.scores.effort}
            min={1}
            max={5}
            variant="compact"
            onChange={(e) => {
              const v = Math.min(5, Math.max(1, Number(e.target.value) || 3));
              onUpdateIdea(idea.id, { scores: { ...idea.scores, effort: v } });
            }}
          />
          <NumberInput
            label={dict.ideas.scores.relevance}
            value={idea.scores.relevance}
            min={1}
            max={5}
            variant="compact"
            onChange={(e) => {
              const v = Math.min(5, Math.max(1, Number(e.target.value) || 3));
              onUpdateIdea(idea.id, { scores: { ...idea.scores, relevance: v } });
            }}
          />
        </div>

        <div className={styles.sectionHeader}>
          <CustomSelect
            value={idea.bucket}
            onChange={(b) => onUpdateIdea(idea.id, { bucket: b as IdeaBucket })}
            variant="compact"
            ariaLabel={dict.ideas.bucketLabel}
            options={[
              { value: "inbox", label: dict.ideas.buckets.inbox },
              { value: "saved", label: dict.ideas.buckets.saved },
              { value: "shortlisted", label: dict.ideas.buckets.shortlisted },
              { value: "in_production", label: dict.ideas.buckets.in_production },
              { value: "archived", label: dict.ideas.buckets.archived },
            ]}
          />
          <ActionButton
            size="sm"
            variant="primary"
            onClick={() => onConvertIdea(idea.id)}
          >
            <ArrowRightCircle size={15} aria-hidden="true" />
            {dict.ideas.convertToContent}
          </ActionButton>
        </div>
      </article>
    );
  };

  // Quadrants based on manual impact (>=3.5 vs <3.5) and effort (<=2.5 vs >2.5)
  const matrixQuadrants = useMemo(() => {
    const active = filteredIdeas.filter((i) => i.bucket !== "archived");
    return {
      quickWins: active.filter((i) => i.scores.impact >= 4 && i.scores.effort <= 2),
      highImpact: active.filter((i) => i.scores.impact >= 4 && i.scores.effort >= 3),
      lowPriority: active.filter((i) => i.scores.impact <= 3 && i.scores.effort <= 2),
      reconsider: active.filter((i) => i.scores.impact <= 3 && i.scores.effort >= 3),
    };
  }, [filteredIdeas]);

  return (
    <div className={styles.root}>
      {/* Low-friction Fast Capture */}
      <section className={styles.panel}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>
            <Lightbulb size={16} aria-hidden="true" /> {dict.ideas.quickCaptureTitle}
          </h2>
        </div>

        <div className={styles.twoCol}>
          <TextField
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            placeholder={dict.ideas.titlePlaceholder}
            variant="compact"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleQuickCapture();
              }
            }}
          />
          <TextField
            value={quickHook}
            onChange={(e) => setQuickHook(e.target.value)}
            placeholder={dict.ideas.hookPlaceholder}
            variant="compact"
          />
        </div>

        <div className={styles.toolbar}>
          <CustomSelect
            value={quickPlatform}
            onChange={(v) => setQuickPlatform(v as PlatformId)}
            variant="compact"
            ariaLabel={dict.common.fields.platform}
            options={workspace.activePlatforms.map((p) => ({
              value: p,
              label: PLATFORM_SPECS[p].name,
            }))}
          />
          <CustomSelect
            value={quickFormat}
            onChange={(v) => setQuickFormat(v as ContentFormat)}
            variant="compact"
            ariaLabel={dict.common.fields.format}
            options={CONTENT_FORMATS.map((f) => ({
              value: f,
              label: f.replace(/_/g, " "),
            }))}
          />
          <CustomSelect
            value={quickPillarId}
            onChange={setQuickPillarId}
            variant="compact"
            ariaLabel={dict.common.fields.pillar}
            options={[
              { value: "none", label: dict.library.allPillars },
              ...workspace.pillars
                .filter((p) => !p.archived)
                .map((p) => ({ value: p.id, label: p.name })),
            ]}
          />
          <ActionButton variant="primary" size="sm" onClick={handleQuickCapture}>
            <Plus size={15} aria-hidden="true" />
            {dict.ideas.addIdeaBtn}
          </ActionButton>
        </div>
      </section>

      {/* Filters & View Switch */}
      <div className={styles.panel}>
        <div className={styles.sectionHeader}>
          <div className={styles.toolbar}>
            <TextField
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={dict.library.searchPlaceholder}
              variant="compact"
            />
            <SegmentedTabs
              value={bucketFilter}
              onChange={(v) => setBucketFilter(v as IdeaBucket | "all")}
              size="sm"
              options={[
                { value: "all", label: dict.ideas.buckets.all },
                { value: "inbox", label: dict.ideas.buckets.inbox },
                { value: "saved", label: dict.ideas.buckets.saved },
                { value: "shortlisted", label: dict.ideas.buckets.shortlisted },
                { value: "in_production", label: dict.ideas.buckets.in_production },
                { value: "archived", label: dict.ideas.buckets.archived },
              ]}
            />
          </div>
          <SegmentedTabs
            value={view}
            onChange={(v) => setView(v as "cards" | "matrix")}
            size="sm"
            options={[
              { value: "cards", label: dict.ideas.viewList },
              { value: "matrix", label: dict.ideas.viewMatrix },
            ]}
          />
        </div>
      </div>

      {view === "cards" ? (
        filteredIdeas.length === 0 ? (
          <div className={styles.panel}>
            <p className={styles.sectionSub}>{dict.calendar.noItemsForFilter}</p>
          </div>
        ) : (
          <div className={styles.twoCol}>{filteredIdeas.map(renderIdeaCard)}</div>
        )
      ) : (
        <div className={styles.root}>
          <Alert variant="info">{dict.ideas.matrixDisclaimer}</Alert>
          <div className={styles.matrixGrid}>
            <section className={`${styles.matrixQuadrant} ${styles.matrixQuickWins}`}>
              <h3 className={styles.sectionTitle}>
                {dict.ideas.quadrants.quick_wins} ({matrixQuadrants.quickWins.length})
              </h3>
              {matrixQuadrants.quickWins.map(renderIdeaCard)}
            </section>
            <section className={`${styles.matrixQuadrant} ${styles.matrixBigProjects}`}>
              <h3 className={styles.sectionTitle}>
                {dict.ideas.quadrants.high_impact} ({matrixQuadrants.highImpact.length})
              </h3>
              {matrixQuadrants.highImpact.map(renderIdeaCard)}
            </section>
            <section className={`${styles.matrixQuadrant} ${styles.matrixFillers}`}>
              <h3 className={styles.sectionTitle}>
                {dict.ideas.quadrants.low_priority} ({matrixQuadrants.lowPriority.length})
              </h3>
              {matrixQuadrants.lowPriority.map(renderIdeaCard)}
            </section>
            <section className={`${styles.matrixQuadrant} ${styles.matrixReconsider}`}>
              <h3 className={styles.sectionTitle}>
                {dict.ideas.quadrants.reconsider} ({matrixQuadrants.reconsider.length})
              </h3>
              {matrixQuadrants.reconsider.map(renderIdeaCard)}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
