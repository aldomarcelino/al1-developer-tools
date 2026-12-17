"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Copy,
  Plus,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { CustomSelect } from "@/components/ui/custom-select";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { useI18n } from "@/lib/i18n/context";
import { PLATFORM_SPECS } from "../data/platform-specs";
import {
  addDaysIso,
  analyzeSchedule,
  formatIsoDate,
  getWeekStartIso,
} from "../services/scheduling-intelligence";
import type { ContentItem, ContentWorkspace } from "../types";
import styles from "../styles.module.css";

interface CalendarTabProps {
  workspace: ContentWorkspace;
  onSelectContent: (itemId: string) => void;
  onUpdateContent: (itemId: string, patch: Partial<ContentItem>) => void;
  onDuplicateContent: (itemId: string) => void;
  onQuickCreateOnDate: (dateIso: string) => void;
}

type CalendarViewMode = "month" | "week" | "agenda" | "list";
type CalendarDateMode = "publish" | "deadlines";

export function CalendarTab({
  workspace,
  onSelectContent,
  onUpdateContent,
  onDuplicateContent,
  onQuickCreateOnDate,
}: CalendarTabProps) {
  const { t, locale } = useI18n();
  const dict = t.contentPlanner;
  const todayIso = formatIsoDate(new Date());

  const [viewMode, setViewMode] = useState<CalendarViewMode>("month");
  const [dateMode, setDateMode] = useState<CalendarDateMode>("publish");
  const [cursorIso, setCursorIso] = useState(todayIso);
  const [filterPlatform, setFilterPlatform] = useState("all");
  const [filterPillar, setFilterPillar] = useState("all");
  const [filterCampaign, setFilterCampaign] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null);

  const statusMap = useMemo(
    () => new Map(workspace.statuses.map((s) => [s.id, s])),
    [workspace.statuses]
  );
  const pillarMap = useMemo(
    () => new Map(workspace.pillars.map((p) => [p.id, p])),
    [workspace.pillars]
  );

  const filteredItems = useMemo(() => {
    return workspace.items.filter((item) => {
      if (item.archived) return false;
      if (filterPlatform !== "all" && item.platform !== filterPlatform) return false;
      if (filterPillar !== "all" && item.pillarId !== filterPillar) return false;
      if (filterCampaign !== "all" && item.campaignId !== filterCampaign) return false;
      if (filterStatus !== "all" && item.statusId !== filterStatus) return false;
      return true;
    });
  }, [workspace.items, filterPlatform, filterPillar, filterCampaign, filterStatus]);

  const unscheduled = useMemo(
    () => filteredItems.filter((item) => !item.plannedDate),
    [filteredItems]
  );

  const getItemDisplayDate = (item: ContentItem): string | null => {
    if (dateMode === "deadlines") {
      return (
        item.productionDeadline ||
        item.draftDeadline ||
        item.reviewDeadline ||
        item.plannedDate
      );
    }
    return item.plannedDate;
  };

  const notices = useMemo(
    () => analyzeSchedule(workspace, todayIso).slice(0, 6),
    [workspace, todayIso]
  );

  // Build month grid (Mon -> Sun, 35 or 42 cells)
  const monthDays = useMemo(() => {
    const [y, m] = cursorIso.split("-").map(Number);
    const first = new Date(y, (m || 1) - 1, 1);
    const firstDow = first.getDay(); // 0=Sun..6=Sat
    const mondayOffset = firstDow === 0 ? -6 : 1 - firstDow;
    const gridStart = new Date(y, (m || 1) - 1, 1 + mondayOffset);

    const cells: Array<{ iso: string; dayNum: number; inMonth: boolean }> = [];
    for (let i = 0; i < 42; i++) {
      const dt = new Date(
        gridStart.getFullYear(),
        gridStart.getMonth(),
        gridStart.getDate() + i
      );
      cells.push({
        iso: formatIsoDate(dt),
        dayNum: dt.getDate(),
        inMonth: dt.getMonth() === (m || 1) - 1,
      });
    }
    return cells;
  }, [cursorIso]);

  const weekDays = useMemo(() => {
    const start = getWeekStartIso(cursorIso);
    return Array.from({ length: 7 }, (_, i) => addDaysIso(start, i));
  }, [cursorIso]);

  const shiftPeriod = (direction: -1 | 1) => {
    if (viewMode === "month") {
      const [y, m] = cursorIso.split("-").map(Number);
      const next = new Date(y, (m || 1) - 1 + direction, 1);
      setCursorIso(formatIsoDate(next));
    } else if (viewMode === "week") {
      setCursorIso(addDaysIso(cursorIso, direction * 7));
    } else {
      setCursorIso(addDaysIso(cursorIso, direction));
    }
  };

  const periodHeading = useMemo(() => {
    const [y, m, d] = cursorIso.split("-").map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    if (viewMode === "month") {
      return dt.toLocaleDateString(locale === "id" ? "id-ID" : "en-US", {
        month: "long",
        year: "numeric",
      });
    }
    if (viewMode === "week") {
      return `${weekDays[0]} - ${weekDays[6]}`;
    }
    return cursorIso;
  }, [cursorIso, viewMode, weekDays, locale]);

  const handleDropOnDate = (dateIso: string) => {
    if (!draggedItemId) return;
    if (dateMode === "deadlines") {
      onUpdateContent(draggedItemId, { productionDeadline: dateIso });
    } else {
      onUpdateContent(draggedItemId, { plannedDate: dateIso });
    }
    setDraggedItemId(null);
  };

  const renderCard = (item: ContentItem) => {
    const pillar = item.pillarId ? pillarMap.get(item.pillarId) : null;
    const status = statusMap.get(item.statusId);
    const isActuallyPublished = Boolean(item.actualPublishedDate);

    return (
      <div
        key={item.id}
        className={styles.calendarCard}
        draggable
        onDragStart={() => setDraggedItemId(item.id)}
        onClick={() => onSelectContent(item.id)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSelectContent(item.id);
          }
        }}
        title={item.title}
      >
        <div className={styles.calendarCardMeta}>
          <span>
            {PLATFORM_SPECS[item.platform].name}
            {item.plannedTime ? ` · ${item.plannedTime}` : ""}
          </span>
          {pillar && (
            <span className={`${styles.badge} ${styles[`tone_${pillar.colorToken}`]}`}>
              {pillar.name}
            </span>
          )}
        </div>
        <span className={styles.calendarCardTitle}>{item.title || "Untitled"}</span>
        <div className={styles.calendarCardMeta}>
          <span>{status?.label ?? item.statusId}</span>
          <span>
            {isActuallyPublished
              ? `Published ${item.actualPublishedDate}`
              : dateMode === "deadlines" && item.productionDeadline
                ? "Prod due"
                : item.format.replace(/_/g, " ")}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className={styles.root}>
      {/* Controls & Filters */}
      <div className={styles.panel}>
        <div className={styles.sectionHeader}>
          <div className={styles.topbarGroup}>
            <ActionButton
              variant="secondary"
              size="sm"
              onClick={() => shiftPeriod(-1)}
              aria-label={dict.calendar.prev}
            >
              <ChevronLeft size={16} aria-hidden="true" />
            </ActionButton>
            <ActionButton
              variant="secondary"
              size="sm"
              onClick={() => setCursorIso(todayIso)}
            >
              {dict.calendar.today}
            </ActionButton>
            <ActionButton
              variant="secondary"
              size="sm"
              onClick={() => shiftPeriod(1)}
              aria-label={dict.calendar.next}
            >
              <ChevronRight size={16} aria-hidden="true" />
            </ActionButton>
            <h2 className={styles.sectionTitle} style={{ marginLeft: "6px" }}>
              {periodHeading}
            </h2>
          </div>

          <div className={styles.topbarGroup}>
            <SegmentedTabs
              value={dateMode}
              onChange={(v) => setDateMode(v as CalendarDateMode)}
              size="sm"
              options={[
                { value: "publish", label: dict.calendar.dateModePublish },
                { value: "deadlines", label: dict.calendar.dateModeDeadlines },
              ]}
            />
            <SegmentedTabs
              value={viewMode}
              onChange={(v) => setViewMode(v as CalendarViewMode)}
              size="sm"
              options={[
                { value: "month", label: dict.calendar.views.month },
                { value: "week", label: dict.calendar.views.week },
                { value: "agenda", label: dict.calendar.views.agenda },
                { value: "list", label: dict.calendar.views.list },
              ]}
            />
          </div>
        </div>

        <div className={styles.toolbar}>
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
        </div>
      </div>

      {/* Calendar Body + Right Unscheduled & Scheduling Checks */}
      <div className={styles.mainSideSplit}>
        <div>
          {viewMode === "month" && (
            <div className={styles.calendarMonthGrid}>
              {dict.calendar.weekdaysMonFirst.map((wd) => (
                <div key={wd} className={styles.calendarWeekday}>
                  {wd}
                </div>
              ))}
              {monthDays.map((cell) => {
                const dayItems = filteredItems.filter(
                  (item) => getItemDisplayDate(item) === cell.iso
                );
                return (
                  <div
                    key={cell.iso}
                    className={`${styles.calendarDayCell} ${
                      !cell.inMonth ? styles.calendarDayMuted : ""
                    } ${cell.iso === todayIso ? styles.calendarDayToday : ""}`}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDropOnDate(cell.iso)}
                  >
                    <div className={styles.calendarDayHead}>
                      <span className={styles.calendarDayNum}>{cell.dayNum}</span>
                      <ActionButton
                        size="sm"
                        variant="ghost"
                        iconOnly
                        aria-label={`${dict.topbar.newContent} ${cell.iso}`}
                        onClick={() => onQuickCreateOnDate(cell.iso)}
                      >
                        <Plus size={13} aria-hidden="true" />
                      </ActionButton>
                    </div>
                    {dayItems.map(renderCard)}
                  </div>
                );
              })}
            </div>
          )}

          {viewMode === "week" && (
            <div className={styles.panel}>
              <div className={styles.listRows}>
                {weekDays.map((iso) => {
                  const dayItems = filteredItems.filter(
                    (i) => getItemDisplayDate(i) === iso
                  );
                  return (
                    <div
                      key={iso}
                      className={styles.listRow}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => handleDropOnDate(iso)}
                    >
                      <div style={{ width: "100%", display: "grid", gap: "8px" }}>
                        <div className={styles.sectionHeader}>
                          <strong>
                            {iso} {iso === todayIso ? `(${dict.calendar.today})` : ""}
                          </strong>
                          <ActionButton
                            size="sm"
                            variant="secondary"
                            onClick={() => onQuickCreateOnDate(iso)}
                          >
                            <Plus size={14} aria-hidden="true" />
                            {dict.calendar.quickSchedule}
                          </ActionButton>
                        </div>
                        {dayItems.length > 0 && (
                          <div className={styles.twoCol}>{dayItems.map(renderCard)}</div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {viewMode === "agenda" && (
            <div className={styles.panel}>
              <div className={styles.sectionHeader}>
                <h3 className={styles.sectionTitle}>
                  {dict.calendar.views.agenda}: {cursorIso}
                </h3>
                <ActionButton
                  size="sm"
                  variant="primary"
                  onClick={() => onQuickCreateOnDate(cursorIso)}
                >
                  <Plus size={14} aria-hidden="true" />
                  {dict.topbar.newContent}
                </ActionButton>
              </div>
              {filteredItems.filter((i) => getItemDisplayDate(i) === cursorIso).length ===
              0 ? (
                <p className={styles.sectionSub}>{dict.calendar.noItemsForFilter}</p>
              ) : (
                <div className={styles.root}>
                  {filteredItems
                    .filter((i) => getItemDisplayDate(i) === cursorIso)
                    .map(renderCard)}
                </div>
              )}
            </div>
          )}

          {viewMode === "list" && (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>{dict.editor.metaTitle}</th>
                    <th>{dict.common.fields.platform}</th>
                    <th>{dict.calendar.dateModePublish}</th>
                    <th>{dict.calendar.dateModeDeadlines}</th>
                    <th>{dict.common.fields.stage}</th>
                    <th>{dict.common.duplicate}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.length === 0 ? (
                    <tr>
                      <td colSpan={6}>{dict.calendar.noItemsForFilter}</td>
                    </tr>
                  ) : (
                    filteredItems.map((item) => (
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
                            {item.title || "Untitled"}
                          </button>
                        </td>
                        <td>{PLATFORM_SPECS[item.platform].name}</td>
                        <td>{item.plannedDate || "-"}</td>
                        <td>{item.productionDeadline || "-"}</td>
                        <td>
                          <span className={styles.statusBadge}>
                            {statusMap.get(item.statusId)?.label ?? item.statusId}
                          </span>
                        </td>
                        <td>
                          <ActionButton
                            size="sm"
                            variant="ghost"
                            iconOnly
                            aria-label={dict.common.duplicate}
                            onClick={() => onDuplicateContent(item.id)}
                          >
                            <Copy size={14} aria-hidden="true" />
                          </ActionButton>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Side Column: Scheduling Intelligence & Unscheduled Tray */}
        <div className={styles.root}>
          <section className={styles.panel}>
            <div className={styles.sectionHeader}>
              <h3 className={styles.sectionTitle}>
                <AlertTriangle size={15} aria-hidden="true" />{" "}
                {dict.calendar.intelligenceTitle}
              </h3>
            </div>
            {notices.length === 0 ? (
              <p className={styles.sectionSub}>{dict.calendar.noNotices}</p>
            ) : (
              <div className={styles.listRows}>
                {notices.map((n) => {
                  let text = "";
                  if (n.kind === "overlap") {
                    text = dict.calendar.noticeOverlap
                      .replace("{platform}", PLATFORM_SPECS[n.platform!]?.name ?? "")
                      .replace("{date}", n.date ?? "")
                      .replace("{count}", String(n.meta?.count ?? 2));
                  } else if (n.kind === "overload") {
                    text = dict.calendar.noticeOverload
                      .replace("{date}", n.date ?? "")
                      .replace("{minutes}", String(n.meta?.minutes ?? 0))
                      .replace("{count}", String(n.meta?.count ?? 0));
                  } else if (n.kind === "gap") {
                    text = dict.calendar.noticeGap
                      .replace("{start}", String(n.meta?.startDate ?? ""))
                      .replace("{end}", String(n.meta?.endDate ?? ""))
                      .replace("{days}", String(n.meta?.days ?? 0));
                  } else if (n.kind === "missed_target") {
                    text = dict.calendar.noticeMissedTarget
                      .replace("{scheduled}", String(n.meta?.scheduled ?? 0))
                      .replace("{target}", String(n.meta?.target ?? 0));
                  } else {
                    text = dict.calendar.noticeSlot
                      .replace("{date}", n.date ?? "")
                      .replace("{time}", n.suggestedTime ?? "09:00");
                  }

                  return (
                    <div key={n.id} className={styles.listRow}>
                      <span
                        className={`${styles.badge} ${
                          n.severity === "warning"
                            ? styles.tone_orange
                            : styles.tone_neutral
                        }`}
                      >
                        {n.severity === "warning" ? "Check" : "Hint"}
                      </span>
                      <span className={styles.sectionSub}>{text}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className={styles.panel}>
            <div>
              <h3 className={styles.sectionTitle}>
                <CalendarIcon size={15} aria-hidden="true" />{" "}
                {dict.calendar.unscheduledTitle} ({unscheduled.length})
              </h3>
              <p className={styles.sectionSub}>{dict.calendar.unscheduledHint}</p>
            </div>
            {unscheduled.length === 0 ? (
              <p className={styles.sectionSub}>{dict.common.none}</p>
            ) : (
              <div className={styles.listRows}>
                {unscheduled.map((item) => (
                  <div
                    key={item.id}
                    className={styles.listRow}
                    draggable
                    onDragStart={() => setDraggedItemId(item.id)}
                  >
                    <div>
                      <button
                        type="button"
                        onClick={() => onSelectContent(item.id)}
                        style={{
                          background: "none",
                          border: "none",
                          padding: 0,
                          fontWeight: 700,
                          cursor: "pointer",
                          textAlign: "left",
                          color: "var(--text)",
                        }}
                      >
                        {item.title || "Untitled"}
                      </button>
                      <div className={styles.sectionSub}>
                        {PLATFORM_SPECS[item.platform].name}
                      </div>
                    </div>
                    <ActionButton
                      size="sm"
                      variant="secondary"
                      onClick={() => onUpdateContent(item.id, { plannedDate: cursorIso })}
                    >
                      {dict.calendar.quickSchedule} ({cursorIso})
                    </ActionButton>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
