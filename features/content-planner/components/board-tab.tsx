"use client";

import { useMemo, useState } from "react";
import { CheckSquare, Plus, Settings2, Trash2 } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomSelect } from "@/components/ui/custom-select";
import { DatePicker } from "@/components/ui/date-picker";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { NumberInput } from "@/components/ui/number-input";
import { TextField } from "@/components/ui/text-field";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useI18n } from "@/lib/i18n/context";
import { PLATFORM_SPECS } from "../data/platform-specs";
import { formatIsoDate } from "../services/scheduling-intelligence";
import type {
  ContentItem,
  ContentWorkspace,
  StatusCategory,
  WorkflowStatus,
} from "../types";
import styles from "../styles.module.css";

interface BoardTabProps {
  workspace: ContentWorkspace;
  onSelectContent: (itemId: string) => void;
  onUpdateContent: (itemId: string, patch: Partial<ContentItem>) => void;
  onQuickCreateInStage: (statusId: string, title: string) => void;
  onUpdateStatuses: (statuses: WorkflowStatus[]) => void;
}

type GroupMode = "none" | "platform" | "pillar" | "campaign";

export function BoardTab({
  workspace,
  onSelectContent,
  onUpdateContent,
  onQuickCreateInStage,
  onUpdateStatuses,
}: BoardTabProps) {
  const { t, locale } = useI18n();
  const dict = t.contentPlanner;
  const lang = locale === "id" ? "id" : "en";

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 200).trim().toLowerCase();
  const [groupBy, setGroupBy] = useState<GroupMode>("none");
  const [collapseEmpty, setCollapseEmpty] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [quickTitles, setQuickTitles] = useState<Record<string, string>>({});

  // Bulk select
  const [bulkMode, setBulkMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkTargetStatus, setBulkTargetStatus] = useState(
    workspace.statuses[0]?.id ?? "ideas"
  );

  // Publish Confirmation Modal (required when moving to a published stage)
  const [publishPending, setPublishPending] = useState<{
    itemIds: string[];
    targetStatusId: string;
  } | null>(null);
  const [publishDate, setPublishDate] = useState(() => formatIsoDate(new Date()));
  const [publishUrl, setPublishUrl] = useState("");

  // Stage Customization Modal
  const [stagesOpen, setStagesOpen] = useState(false);
  const [draftStages, setDraftStages] = useState<WorkflowStatus[]>([]);
  const [newStageLabel, setNewStageLabel] = useState("");

  const pillarMap = useMemo(
    () => new Map(workspace.pillars.map((p) => [p.id, p])),
    [workspace.pillars]
  );
  const campaignMap = useMemo(
    () => new Map(workspace.campaigns.map((c) => [c.id, c])),
    [workspace.campaigns]
  );

  const filteredItems = useMemo(() => {
    return workspace.items.filter((item) => {
      if (item.archived) return false;
      if (!debouncedSearch) return true;
      return (
        item.title.toLowerCase().includes(debouncedSearch) ||
        item.tags.some((t) => t.toLowerCase().includes(debouncedSearch))
      );
    });
  }, [workspace.items, debouncedSearch]);

  const requestMoveToStage = (itemIds: string[], targetStatusId: string) => {
    const targetStage = workspace.statuses.find((s) => s.id === targetStatusId);
    if (targetStage?.category === "published") {
      setPublishDate(formatIsoDate(new Date()));
      setPublishUrl("");
      setPublishPending({ itemIds, targetStatusId });
      return;
    }
    for (const id of itemIds) {
      onUpdateContent(id, { statusId: targetStatusId });
    }
  };

  const confirmPublish = () => {
    if (!publishPending) return;
    for (const id of publishPending.itemIds) {
      onUpdateContent(id, {
        statusId: publishPending.targetStatusId,
        actualPublishedDate: publishDate || formatIsoDate(new Date()),
        ...(publishUrl.trim() ? { publishedUrl: publishUrl.trim() } : {}),
      });
    }
    setPublishPending(null);
    setSelectedIds([]);
  };

  const toggleSelectCard = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const openStagesModal = () => {
    setDraftStages(workspace.statuses.map((s) => ({ ...s })));
    setNewStageLabel("");
    setStagesOpen(true);
  };

  const saveStages = () => {
    if (draftStages.length === 0) return;
    onUpdateStatuses(draftStages);
    setStagesOpen(false);
  };

  const getGroupLabel = (item: ContentItem): string | null => {
    if (groupBy === "platform") return PLATFORM_SPECS[item.platform].name;
    if (groupBy === "pillar")
      return item.pillarId ? (pillarMap.get(item.pillarId)?.name ?? "None") : "No Pillar";
    if (groupBy === "campaign")
      return item.campaignId
        ? (campaignMap.get(item.campaignId)?.name ?? "None")
        : "No Campaign";
    return null;
  };

  const visibleStatuses = collapseEmpty
    ? workspace.statuses.filter((s) =>
        filteredItems.some((item) => item.statusId === s.id)
      )
    : workspace.statuses;

  return (
    <div className={styles.root}>
      {/* Board Controls */}
      <div className={styles.panel}>
        <div className={styles.sectionHeader}>
          <div className={styles.toolbar}>
            <TextField
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={dict.library.searchPlaceholder}
              variant="compact"
              aria-label={dict.library.searchPlaceholder}
            />
            <CustomSelect
              value={groupBy}
              onChange={(v) => setGroupBy(v as GroupMode)}
              variant="compact"
              ariaLabel={dict.board.groupBy}
              options={[
                {
                  value: "none",
                  label: `${dict.board.groupBy}: ${dict.board.groupNone}`,
                },
                {
                  value: "platform",
                  label: `${dict.board.groupBy}: ${dict.board.groupPlatform}`,
                },
                {
                  value: "pillar",
                  label: `${dict.board.groupBy}: ${dict.board.groupPillar}`,
                },
                {
                  value: "campaign",
                  label: `${dict.board.groupBy}: ${dict.board.groupCampaign}`,
                },
              ]}
            />
            <label
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                cursor: "pointer",
                fontSize: "0.84rem",
                fontWeight: 600,
              }}
            >
              <Checkbox
                checked={collapseEmpty}
                onChange={(e) => setCollapseEmpty(e.target.checked)}
              />
              <span>{dict.board.collapseEmpty}</span>
            </label>
          </div>

          <div className={styles.topbarGroup}>
            <ActionButton
              variant={bulkMode ? "primary" : "secondary"}
              size="sm"
              onClick={() => {
                setBulkMode((v) => !v);
                setSelectedIds([]);
              }}
            >
              <CheckSquare size={15} aria-hidden="true" />
              {dict.board.bulkMode}
            </ActionButton>
            <ActionButton variant="secondary" size="sm" onClick={openStagesModal}>
              <Settings2 size={15} aria-hidden="true" />
              {dict.board.customizeStages}
            </ActionButton>
          </div>
        </div>

        {bulkMode && selectedIds.length > 0 && (
          <div className={styles.toolbar}>
            <span className={styles.statusBadge}>{selectedIds.length} selected</span>
            <CustomSelect
              value={bulkTargetStatus}
              onChange={setBulkTargetStatus}
              variant="compact"
              ariaLabel={dict.board.moveTo}
              options={workspace.statuses.map((s) => ({
                value: s.id,
                label: s.label,
              }))}
            />
            <ActionButton
              variant="primary"
              size="sm"
              onClick={() => requestMoveToStage(selectedIds, bulkTargetStatus)}
            >
              {dict.common.apply}
            </ActionButton>
          </div>
        )}
      </div>

      {/* Kanban Columns */}
      <div className={styles.kanbanScroll}>
        {visibleStatuses.map((stage) => {
          const cards = filteredItems.filter((item) => item.statusId === stage.id);
          const wipExceeded =
            typeof stage.wipLimit === "number" &&
            stage.wipLimit > 0 &&
            cards.length > stage.wipLimit;

          return (
            <section
              key={stage.id}
              className={styles.kanbanCol}
              aria-label={stage.label}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (draggedId) {
                  requestMoveToStage([draggedId], stage.id);
                  setDraggedId(null);
                }
              }}
            >
              <div className={styles.kanbanColHead}>
                <div className={styles.topbarGroup}>
                  <strong>{stage.label}</strong>
                  <span className={styles.statusBadge}>
                    {cards.length}
                    {stage.wipLimit ? `/${stage.wipLimit}` : ""}
                  </span>
                </div>
                {wipExceeded && (
                  <span className={`${styles.badge} ${styles.tone_orange}`}>
                    {dict.board.wipExceeded}
                  </span>
                )}
              </div>

              {cards.map((item) => {
                const pillar = item.pillarId ? pillarMap.get(item.pillarId) : null;
                const doneTasks = item.checklist.filter((t) => t.done).length;
                const groupTag = getGroupLabel(item);

                return (
                  <article
                    key={item.id}
                    className={styles.kanbanCard}
                    draggable
                    onDragStart={() => setDraggedId(item.id)}
                  >
                    <div className={styles.sectionHeader}>
                      <div className={styles.topbarGroup}>
                        {bulkMode && (
                          <Checkbox
                            aria-label={item.title}
                            checked={selectedIds.includes(item.id)}
                            onChange={() => toggleSelectCard(item.id)}
                          />
                        )}
                        <span className={styles.statusBadge}>
                          {PLATFORM_SPECS[item.platform].name}
                        </span>
                        {groupTag && (
                          <span className={styles.statusBadge}>{groupTag}</span>
                        )}
                      </div>
                      <span className={styles.statusBadge}>{item.priority}</span>
                    </div>

                    <button
                      type="button"
                      className={styles.kanbanCardTitle}
                      onClick={() => onSelectContent(item.id)}
                      style={{
                        background: "none",
                        border: "none",
                        padding: 0,
                        textAlign: "left",
                        color: "var(--text)",
                        cursor: "pointer",
                      }}
                    >
                      {item.title || "Untitled"}
                    </button>

                    <div className={styles.pillToggleGroup}>
                      {pillar && (
                        <span
                          className={`${styles.badge} ${
                            styles[`tone_${pillar.colorToken}`]
                          }`}
                        >
                          {pillar.name}
                        </span>
                      )}
                      <span className={styles.statusBadge}>
                        {doneTasks}/{item.checklist.length} tasks
                      </span>
                      {item.assets.length > 0 && (
                        <span className={styles.statusBadge}>
                          {item.assets.length} files
                        </span>
                      )}
                      {(item.productionDeadline || item.plannedDate) && (
                        <span className={styles.statusBadge}>
                          {item.productionDeadline || item.plannedDate}
                        </span>
                      )}
                    </div>

                    {/* Accessible keyboard/touch stage mover */}
                    <CustomSelect
                      value={item.statusId}
                      onChange={(nextStatusId) =>
                        requestMoveToStage([item.id], nextStatusId)
                      }
                      variant="compact"
                      ariaLabel={`${dict.board.moveTo}: ${item.title}`}
                      options={workspace.statuses.map((s) => ({
                        value: s.id,
                        label: s.label,
                      }))}
                    />
                  </article>
                );
              })}

              {/* Inline quick card create */}
              <div className={styles.inlineAddRow}>
                <TextField
                  value={quickTitles[stage.id] ?? ""}
                  onChange={(e) =>
                    setQuickTitles((prev) => ({
                      ...prev,
                      [stage.id]: e.target.value,
                    }))
                  }
                  placeholder={dict.board.addCard}
                  variant="compact"
                  aria-label={`${dict.board.addCard} (${stage.label})`}
                />
                <button
                  type="button"
                  className={styles.inlineAddBtn}
                  aria-label={`${dict.board.addCard} ${stage.label}`}
                  onClick={() => {
                    const text = (quickTitles[stage.id] ?? "").trim();
                    if (!text) return;
                    onQuickCreateInStage(stage.id, text);
                    setQuickTitles((prev) => ({ ...prev, [stage.id]: "" }));
                  }}
                >
                  <Plus size={16} aria-hidden="true" />
                </button>
              </div>
            </section>
          );
        })}
      </div>

      {/* Confirm Publication Modal */}
      <ModalDialog
        open={Boolean(publishPending)}
        onClose={() => setPublishPending(null)}
        title={dict.board.confirmPublishTitle}
        maxWidth={480}
        footer={
          <>
            <ActionButton variant="secondary" onClick={() => setPublishPending(null)}>
              {dict.common.cancel}
            </ActionButton>
            <ActionButton variant="primary" onClick={confirmPublish}>
              {dict.board.confirmPublishBtn}
            </ActionButton>
          </>
        }
      >
        <div className={styles.root}>
          <p className={styles.sectionSub}>{dict.board.confirmPublishDesc}</p>
          <DatePicker
            label={dict.board.actualPublishDate}
            value={publishDate}
            onChange={(val) => val && setPublishDate(val)}
            locale={lang}
            variant="compact"
          />
          <TextField
            label={dict.board.publishedUrl}
            value={publishUrl}
            onChange={(e) => setPublishUrl(e.target.value)}
            placeholder="https://..."
            variant="compact"
          />
        </div>
      </ModalDialog>

      {/* Customize Workflow Stages Modal */}
      <ModalDialog
        open={stagesOpen}
        onClose={() => setStagesOpen(false)}
        title={dict.board.stagesModalTitle}
        maxWidth={640}
        footer={
          <>
            <ActionButton variant="secondary" onClick={() => setStagesOpen(false)}>
              {dict.common.cancel}
            </ActionButton>
            <ActionButton variant="primary" onClick={saveStages}>
              {dict.common.save}
            </ActionButton>
          </>
        }
      >
        <div className={styles.root}>
          <div className={styles.listRows}>
            {draftStages.map((st, idx) => (
              <div key={st.id} className={styles.listRow}>
                <div className={styles.toolbar} style={{ flex: 1 }}>
                  <TextField
                    value={st.label}
                    onChange={(e) =>
                      setDraftStages((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, label: e.target.value } : x
                        )
                      )
                    }
                    variant="compact"
                    aria-label={dict.board.stageNameLabel}
                  />
                  <CustomSelect
                    value={st.category}
                    onChange={(v) =>
                      setDraftStages((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, category: v as StatusCategory } : x
                        )
                      )
                    }
                    variant="compact"
                    ariaLabel={dict.board.stageCategoryLabel}
                    options={[
                      { value: "idea", label: dict.board.categories.idea },
                      { value: "in_progress", label: dict.board.categories.in_progress },
                      { value: "ready", label: dict.board.categories.ready },
                      { value: "scheduled", label: dict.board.categories.scheduled },
                      { value: "published", label: dict.board.categories.published },
                    ]}
                  />
                  <NumberInput
                    value={st.wipLimit ?? 0}
                    min={0}
                    max={50}
                    variant="compact"
                    placeholder={dict.board.wipPlaceholder}
                    aria-label={dict.board.wipLimit}
                    onChange={(e) => {
                      const n = Number(e.target.value);
                      setDraftStages((prev) =>
                        prev.map((x, i) =>
                          i === idx
                            ? {
                                ...x,
                                wipLimit: Number.isFinite(n) && n > 0 ? n : undefined,
                              }
                            : x
                        )
                      );
                    }}
                  />
                </div>
                <ActionButton
                  variant="danger"
                  size="sm"
                  iconOnly
                  disabled={draftStages.length <= 2}
                  aria-label={dict.common.delete}
                  onClick={() =>
                    setDraftStages((prev) => prev.filter((_, i) => i !== idx))
                  }
                >
                  <Trash2 size={14} aria-hidden="true" />
                </ActionButton>
              </div>
            ))}
          </div>

          <div className={styles.inlineAddRow}>
            <TextField
              value={newStageLabel}
              onChange={(e) => setNewStageLabel(e.target.value)}
              placeholder={dict.board.stageLabelPlaceholder}
              variant="compact"
            />
            <button
              type="button"
              className={styles.inlineAddBtn}
              aria-label={dict.board.addStage}
              onClick={() => {
                if (!newStageLabel.trim()) return;
                setDraftStages((prev) => [
                  ...prev,
                  {
                    id: `stg-${Date.now()}`,
                    label: newStageLabel.trim(),
                    category: "in_progress",
                  },
                ]);
                setNewStageLabel("");
              }}
            >
              <Plus size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
