"use client";

import { useMemo, useState } from "react";
import { Copy, Download, GitBranch, RefreshCw, Trash2 } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomSelect } from "@/components/ui/custom-select";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { TextField } from "@/components/ui/text-field";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useI18n } from "@/lib/i18n/context";
import { downloadBlob } from "@/lib/browser/download";
import { PLATFORM_SPECS } from "../data/platform-specs";
import { exportCalendarCsv } from "../services/exports";
import {
  buildExternalAdaptationPrompt,
  buildRepurposedDrafts,
} from "../services/repurposing";
import type { ContentFormat, ContentItem, ContentWorkspace, PlatformId } from "../types";
import styles from "../styles.module.css";

interface LibraryTabProps {
  workspace: ContentWorkspace;
  onSelectContent: (itemId: string) => void;
  onDuplicateContent: (itemId: string, refreshDates?: boolean) => void;
  onDeleteContent: (itemId: string) => void;
  onCreateRepurposed: (items: ContentItem[]) => void;
}

const DEFAULT_FORMAT_FOR_PLATFORM: Record<PlatformId, ContentFormat> = {
  linkedin: "linkedin_carousel",
  instagram: "ig_image",
  tiktok: "short_video",
  youtube: "youtube_long",
  x: "x_thread",
  threads: "x_thread",
  blog: "educational",
  newsletter: "educational",
};

export function LibraryTab({
  workspace,
  onSelectContent,
  onDuplicateContent,
  onDeleteContent,
  onCreateRepurposed,
}: LibraryTabProps) {
  const { t, locale } = useI18n();
  const dict = t.contentPlanner;
  const lang = locale === "id" ? "id" : "en";

  const [view, setView] = useState<"table" | "cards" | "repurpose">("table");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 200).trim().toLowerCase();
  const [filterPlatform, setFilterPlatform] = useState("all");
  const [filterPillar, setFilterPillar] = useState("all");
  const [filterCampaign, setFilterCampaign] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [evergreenOnly, setEvergreenOnly] = useState(false);

  // Repurposing Studio state
  const activeItems = useMemo(
    () => workspace.items.filter((i) => !i.archived),
    [workspace.items]
  );
  const [selectedSourceId, setSelectedSourceId] = useState<string>(
    () => activeItems[0]?.id ?? ""
  );
  const [selectedTargets, setSelectedTargets] = useState<PlatformId[]>([
    "tiktok",
    "instagram",
  ]);
  const [promptPlatform, setPromptPlatform] = useState<PlatformId>("linkedin");
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const statusMap = useMemo(
    () => new Map(workspace.statuses.map((s) => [s.id, s])),
    [workspace.statuses]
  );
  const pillarMap = useMemo(
    () => new Map(workspace.pillars.map((p) => [p.id, p])),
    [workspace.pillars]
  );

  const filteredItems = useMemo(() => {
    return activeItems.filter((item) => {
      if (filterPlatform !== "all" && item.platform !== filterPlatform) return false;
      if (filterPillar !== "all" && item.pillarId !== filterPillar) return false;
      if (filterCampaign !== "all" && item.campaignId !== filterCampaign) return false;
      if (filterStatus !== "all" && item.statusId !== filterStatus) return false;
      if (evergreenOnly && !item.evergreen) return false;
      if (!debouncedSearch) return true;
      return (
        item.title.toLowerCase().includes(debouncedSearch) ||
        item.tags.some((t) => t.toLowerCase().includes(debouncedSearch)) ||
        Object.values(item.sections).some((s) =>
          s.toLowerCase().includes(debouncedSearch)
        )
      );
    });
  }, [
    activeItems,
    filterPlatform,
    filterPillar,
    filterCampaign,
    filterStatus,
    evergreenOnly,
    debouncedSearch,
  ]);

  const sourceItem =
    activeItems.find((i) => i.id === selectedSourceId) ?? activeItems[0] ?? null;
  const derivativeChildren = useMemo(() => {
    if (!sourceItem) return [];
    return activeItems.filter((i) => i.parentContentId === sourceItem.id);
  }, [activeItems, sourceItem]);

  const toggleTargetPlatform = (platform: PlatformId) => {
    setSelectedTargets((prev) =>
      prev.includes(platform) ? prev.filter((p) => p !== platform) : [...prev, platform]
    );
  };

  const handleCreateDerivatives = () => {
    if (!sourceItem || selectedTargets.length === 0) return;
    const defaultStatus =
      workspace.statuses.find((s) => s.category === "in_progress")?.id ??
      workspace.statuses[0]?.id ??
      "drafting";
    const drafts = buildRepurposedDrafts({
      workspaceId: workspace.id,
      defaultStatusId: defaultStatus,
      locale: lang,
      sourceContent: sourceItem,
      targets: selectedTargets.map((p) => ({
        platform: p,
        format: DEFAULT_FORMAT_FOR_PLATFORM[p],
      })),
      nowIso: new Date().toISOString(),
    });
    onCreateRepurposed(drafts);
  };

  const handleCopyExternalPrompt = async () => {
    if (!sourceItem) return;
    const prompt = buildExternalAdaptationPrompt({
      sourceTitle: sourceItem.title,
      hook:
        sourceItem.sections.hook ??
        sourceItem.sections.cover ??
        sourceItem.sections.opening ??
        "",
      coreMessage:
        sourceItem.sections.insight ??
        sourceItem.sections.slides ??
        sourceItem.sections.explanation ??
        "",
      researchNotes: sourceItem.researchNotes,
      targetPlatform: promptPlatform,
      targetFormat: DEFAULT_FORMAT_FOR_PLATFORM[promptPlatform],
      targetAudience: sourceItem.targetAudience || workspace.targetAudience,
      locale: lang,
    });
    await navigator.clipboard.writeText(prompt);
    setCopiedPrompt(true);
    window.setTimeout(() => setCopiedPrompt(false), 1800);
  };

  const handleBulkExportCsv = () => {
    const csv = exportCalendarCsv({ ...workspace, items: filteredItems });
    downloadBlob(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
      `${workspace.name.toLowerCase().replace(/\s+/g, "-")}-library.csv`
    );
  };

  return (
    <div className={styles.root}>
      {/* Library Toolbar */}
      <div className={styles.panel}>
        <div className={styles.sectionHeader}>
          <SegmentedTabs
            value={view}
            onChange={(v) => setView(v as "table" | "cards" | "repurpose")}
            size="sm"
            options={[
              { value: "table", label: dict.library.viewTable },
              { value: "cards", label: dict.library.viewCards },
              { value: "repurpose", label: dict.library.viewRepurpose },
            ]}
          />

          <ActionButton variant="secondary" size="sm" onClick={handleBulkExportCsv}>
            <Download size={14} aria-hidden="true" />
            CSV ({filteredItems.length})
          </ActionButton>
        </div>

        {view !== "repurpose" && (
          <div className={styles.toolbar}>
            <TextField
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={dict.library.searchPlaceholder}
              variant="compact"
            />
            <CustomSelect
              value={filterPlatform}
              onChange={setFilterPlatform}
              variant="compact"
              ariaLabel={dict.library.allPlatforms}
              options={[
                { value: "all", label: dict.library.allPlatforms },
                ...workspace.activePlatforms.map((p) => ({
                  value: p,
                  label: PLATFORM_SPECS[p].name,
                })),
              ]}
            />
            <CustomSelect
              value={filterPillar}
              onChange={setFilterPillar}
              variant="compact"
              ariaLabel={dict.library.allPillars}
              options={[
                { value: "all", label: dict.library.allPillars },
                ...workspace.pillars
                  .filter((p) => !p.archived)
                  .map((p) => ({ value: p.id, label: p.name })),
              ]}
            />
            <CustomSelect
              value={filterCampaign}
              onChange={setFilterCampaign}
              variant="compact"
              ariaLabel={dict.library.allCampaigns}
              options={[
                { value: "all", label: dict.library.allCampaigns },
                ...workspace.campaigns.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />
            <CustomSelect
              value={filterStatus}
              onChange={setFilterStatus}
              variant="compact"
              ariaLabel={dict.library.allStatuses}
              options={[
                { value: "all", label: dict.library.allStatuses },
                ...workspace.statuses.map((s) => ({ value: s.id, label: s.label })),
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
                checked={evergreenOnly}
                onChange={(e) => setEvergreenOnly(e.target.checked)}
              />
              <span>{dict.library.evergreenOnly}</span>
            </label>
          </div>
        )}
      </div>

      {view === "table" && (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>{dict.common.fields.title}</th>
                <th>{dict.common.fields.platform}</th>
                <th>{dict.common.fields.pillar}</th>
                <th>{dict.common.fields.stage}</th>
                <th>{dict.common.fields.planned}</th>
                <th>{dict.common.fields.published}</th>
                <th>{dict.common.fields.actions}</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={7}>{dict.calendar.noItemsForFilter}</td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const pillar = item.pillarId ? pillarMap.get(item.pillarId) : null;
                  return (
                    <tr key={item.id}>
                      <td>
                        <button
                          type="button"
                          onClick={() => onSelectContent(item.id)}
                          style={{
                            background: "none",
                            border: "none",
                            padding: 0,
                            fontWeight: 700,
                            cursor: "pointer",
                            color: "var(--text)",
                            textAlign: "left",
                          }}
                        >
                          {item.title || dict.common.untitled}
                        </button>
                        {item.evergreen && (
                          <span
                            className={`${styles.badge} ${styles.tone_green}`}
                            style={{ marginLeft: "6px" }}
                          >
                            {dict.library.evergreenBadge}
                          </span>
                        )}
                      </td>
                      <td>{PLATFORM_SPECS[item.platform].name}</td>
                      <td>{pillar?.name ?? "-"}</td>
                      <td>
                        <span className={styles.statusBadge}>
                          {statusMap.get(item.statusId)?.label ?? item.statusId}
                        </span>
                      </td>
                      <td>{item.plannedDate || "-"}</td>
                      <td>{item.actualPublishedDate || "-"}</td>
                      <td>
                        <div className={styles.topbarGroup}>
                          {item.evergreen && (
                            <ActionButton
                              size="sm"
                              variant="secondary"
                              iconOnly
                              aria-label={dict.library.refreshEvergreen}
                              tooltip={dict.library.refreshEvergreenTooltip}
                              onClick={() => onDuplicateContent(item.id, true)}
                            >
                              <RefreshCw size={14} aria-hidden="true" />
                            </ActionButton>
                          )}
                          <ActionButton
                            size="sm"
                            variant="ghost"
                            iconOnly
                            aria-label={dict.library.repurposeAction}
                            onClick={() => {
                              setSelectedSourceId(item.id);
                              setView("repurpose");
                            }}
                          >
                            <GitBranch size={14} aria-hidden="true" />
                          </ActionButton>
                          <ActionButton
                            size="sm"
                            variant="ghost"
                            iconOnly
                            aria-label={dict.common.duplicate}
                            onClick={() => onDuplicateContent(item.id, false)}
                          >
                            <Copy size={14} aria-hidden="true" />
                          </ActionButton>
                          <ActionButton
                            size="sm"
                            variant="ghost"
                            iconOnly
                            aria-label={dict.common.delete}
                            onClick={() => onDeleteContent(item.id)}
                          >
                            <Trash2 size={14} aria-hidden="true" />
                          </ActionButton>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {view === "cards" && (
        <div className={styles.twoCol}>
          {filteredItems.map((item) => {
            const pillar = item.pillarId ? pillarMap.get(item.pillarId) : null;
            return (
              <article key={item.id} className={styles.panel}>
                <div className={styles.sectionHeader}>
                  <span className={styles.statusBadge}>
                    {PLATFORM_SPECS[item.platform].name}
                  </span>
                  {pillar && (
                    <span
                      className={`${styles.badge} ${styles[`tone_${pillar.colorToken}`]}`}
                    >
                      {pillar.name}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onSelectContent(item.id)}
                  style={{
                    background: "none",
                    border: "none",
                    padding: 0,
                    fontWeight: 800,
                    fontSize: "1rem",
                    cursor: "pointer",
                    textAlign: "left",
                    color: "var(--text)",
                  }}
                >
                  {item.title}
                </button>
                <div className={styles.sectionHeader}>
                  <span className={styles.sectionSub}>
                    {statusMap.get(item.statusId)?.label ?? item.statusId}
                  </span>
                  <div className={styles.topbarGroup}>
                    <ActionButton
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setSelectedSourceId(item.id);
                        setView("repurpose");
                      }}
                    >
                      <GitBranch size={14} aria-hidden="true" />
                      Repurpose
                    </ActionButton>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {view === "repurpose" && (
        <div className={styles.mainSideSplit}>
          {/* Visual Relationship Tree & Derivative Generator */}
          <section className={styles.panel}>
            <div>
              <h2 className={styles.sectionTitle}>
                <GitBranch size={17} aria-hidden="true" /> {dict.library.repurpose.title}
              </h2>
              <p className={styles.sectionSub}>{dict.library.repurpose.subtitle}</p>
            </div>

            {activeItems.length === 0 ? (
              <p className={styles.sectionSub}>{dict.library.repurpose.noSource}</p>
            ) : (
              <>
                <CustomSelect
                  label={dict.library.repurpose.selectSource}
                  layout="stacked"
                  variant="compact"
                  value={sourceItem?.id ?? ""}
                  onChange={setSelectedSourceId}
                  options={activeItems.map((i) => ({
                    value: i.id,
                    label: `${i.title} (${PLATFORM_SPECS[i.platform].name})`,
                  }))}
                />

                <div>
                  <p className={styles.statLabel} style={{ marginBottom: "8px" }}>
                    {dict.library.repurpose.targetPlatforms}
                  </p>
                  <div className={styles.pillToggleGroup}>
                    {workspace.activePlatforms.map((p) => (
                      <button
                        key={p}
                        type="button"
                        className={`${styles.pillToggle} ${
                          selectedTargets.includes(p) ? styles.pillToggleActive : ""
                        }`}
                        onClick={() => toggleTargetPlatform(p)}
                      >
                        {PLATFORM_SPECS[p].name}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <ActionButton
                    variant="primary"
                    onClick={handleCreateDerivatives}
                    disabled={!sourceItem || selectedTargets.length === 0}
                  >
                    <GitBranch size={15} aria-hidden="true" />
                    {dict.library.repurpose.createDerivatives} ({selectedTargets.length})
                  </ActionButton>
                </div>

                {sourceItem && (
                  <div className={styles.root} style={{ marginTop: "8px" }}>
                    <h3 className={styles.sectionTitle}>
                      {dict.library.repurpose.treeTitle}
                    </h3>
                    <div className={styles.treeParent}>
                      <span className={styles.statusBadge}>
                        SOURCE · {PLATFORM_SPECS[sourceItem.platform].name}
                      </span>
                      <button
                        type="button"
                        onClick={() => onSelectContent(sourceItem.id)}
                        style={{
                          background: "none",
                          border: "none",
                          padding: 0,
                          fontWeight: 800,
                          cursor: "pointer",
                          textAlign: "left",
                          color: "inherit",
                        }}
                      >
                        {sourceItem.title}
                      </button>
                    </div>

                    <div className={styles.treeBranchList}>
                      {derivativeChildren.length === 0 ? (
                        <p className={styles.sectionSub}>
                          No derivative drafts linked yet. Select target platforms above
                          to spawn linked drafts.
                        </p>
                      ) : (
                        derivativeChildren.map((child) => (
                          <div key={child.id} className={styles.treeChild}>
                            <div>
                              <button
                                type="button"
                                onClick={() => onSelectContent(child.id)}
                                style={{
                                  background: "none",
                                  border: "none",
                                  padding: 0,
                                  fontWeight: 700,
                                  cursor: "pointer",
                                  color: "var(--text)",
                                  textAlign: "left",
                                }}
                              >
                                {child.title}
                              </button>
                              <div className={styles.sectionSub}>
                                {PLATFORM_SPECS[child.platform].name} ·{" "}
                                {statusMap.get(child.statusId)?.label ?? child.statusId}
                                {child.plannedDate ? ` · ${child.plannedDate}` : ""}
                              </div>
                            </div>
                            <ActionButton
                              size="sm"
                              variant="secondary"
                              onClick={() => onSelectContent(child.id)}
                            >
                              {dict.common.edit}
                            </ActionButton>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </section>

          {/* Optional External AI Prompt Helper */}
          <aside className={styles.panel}>
            <h3 className={styles.sectionTitle}>{dict.library.repurpose.promptTitle}</h3>
            <Alert variant="info">{dict.library.repurpose.promptNote}</Alert>
            <CustomSelect
              label={dict.library.repurpose.targetPlatformLabel}
              layout="stacked"
              variant="compact"
              value={promptPlatform}
              onChange={(v) => setPromptPlatform(v as PlatformId)}
              options={workspace.activePlatforms.map((p) => ({
                value: p,
                label: PLATFORM_SPECS[p].name,
              }))}
            />
            <ActionButton
              variant="primary"
              disabled={!sourceItem}
              onClick={handleCopyExternalPrompt}
            >
              <Copy size={15} aria-hidden="true" />
              {copiedPrompt ? dict.editor.copied : dict.library.repurpose.copyPrompt}
            </ActionButton>
          </aside>
        </div>
      )}
    </div>
  );
}
