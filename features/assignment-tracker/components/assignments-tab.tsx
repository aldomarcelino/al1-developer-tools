"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, CheckSquare, Plus } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomSelect } from "@/components/ui/custom-select";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { TextField } from "@/components/ui/text-field";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useI18n } from "@/lib/i18n/context";
import { ALL_STATUSES, BOARD_STATUSES } from "../constants/index";
import {
  evaluateAssignmentPriority,
  getProgressPercent,
  getRemainingEffortMinutes,
  isAssignmentOverdue,
} from "../services/priority-engine";
import type {
  AssignmentItem,
  AssignmentStatus,
  AssignmentWorkspace,
} from "../types/index";
import styles from "../styles.module.css";

interface AssignmentsTabProps {
  workspace: AssignmentWorkspace;
  onSelectAssignment: (id: string) => void;
  onUpdateStatus: (id: string, status: AssignmentStatus) => void;
  onQuickCreateInStatus: (status: AssignmentStatus, title: string) => void;
  onOpenQuickAdd: () => void;
}

type GroupKey = "deadline" | "subject" | "priority" | "status" | "type";

export function AssignmentsTab({
  workspace,
  onSelectAssignment,
  onUpdateStatus,
  onQuickCreateInStatus,
  onOpenQuickAdd,
}: AssignmentsTabProps) {
  const { t } = useI18n();
  const dict = t.assignmentTracker;

  const [view, setView] = useState<"list" | "board">("list");
  const [groupBy, setGroupBy] = useState<GroupKey>("deadline");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 200).trim().toLowerCase();
  const [filterSubject, setFilterSubject] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [activeSemOnly, setActiveSemOnly] = useState(true);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [quickColTitle, setQuickColTitle] = useState<Record<string, string>>({});

  // Bulk select
  const [bulkMode, setBulkMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkTarget, setBulkTarget] = useState<AssignmentStatus>("in_progress");

  const activeSemId = useMemo(
    () => workspace.semesters.find((s) => s.isActive && !s.archived)?.id ?? null,
    [workspace.semesters]
  );
  const subjectMap = useMemo(
    () => new Map(workspace.subjects.map((s) => [s.id, s])),
    [workspace.subjects]
  );

  const filtered = useMemo(() => {
    return workspace.assignments.filter((a) => {
      if (a.archived) return false;
      if (activeSemOnly && activeSemId && a.semesterId !== activeSemId) return false;
      if (filterSubject !== "all" && a.subjectId !== filterSubject) return false;
      if (filterStatus !== "all" && a.status !== filterStatus) return false;
      if (!debouncedSearch) return true;
      const subj = a.subjectId ? (subjectMap.get(a.subjectId)?.name ?? "") : "";
      return (
        a.title.toLowerCase().includes(debouncedSearch) ||
        subj.toLowerCase().includes(debouncedSearch) ||
        a.tags.some((tg) => tg.toLowerCase().includes(debouncedSearch))
      );
    });
  }, [
    workspace.assignments,
    activeSemOnly,
    activeSemId,
    filterSubject,
    filterStatus,
    debouncedSearch,
    subjectMap,
  ]);

  const evalMap = useMemo(() => {
    const m = new Map<string, ReturnType<typeof evaluateAssignmentPriority>>();
    const now = new Date();
    for (const a of filtered) {
      m.set(a.id, evaluateAssignmentPriority(a, workspace, now));
    }
    return m;
  }, [filtered, workspace]);

  const groupedList = useMemo(() => {
    const groups = new Map<string, AssignmentItem[]>();
    const sorted = [...filtered].sort((a, b) =>
      (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999")
    );

    for (const item of sorted) {
      let key = "";
      if (groupBy === "deadline") {
        key =
          item.hasDeadline && item.dueDate ? item.dueDate : dict.assignments.noDeadline;
      } else if (groupBy === "subject") {
        key = item.subjectId
          ? (subjectMap.get(item.subjectId)?.name ?? dict.quickAdd.noSubject)
          : dict.quickAdd.noSubject;
      } else if (groupBy === "priority") {
        const ev = evalMap.get(item.id);
        key = dict.priorities[ev?.effectivePriority ?? "medium"];
      } else if (groupBy === "status") {
        key = dict.statuses[item.status];
      } else {
        key = dict.types[item.assignmentType];
      }
      const list = groups.get(key) ?? [];
      list.push(item);
      groups.set(key, list);
    }
    return Array.from(groups.entries());
  }, [filtered, groupBy, subjectMap, evalMap, dict]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <div className={styles.root}>
      {/* Controls & Filters */}
      <div className={styles.panel}>
        <div className={styles.sectionHeader}>
          <SegmentedTabs
            value={view}
            onChange={(v) => setView(v as "list" | "board")}
            size="sm"
            options={[
              { value: "list", label: dict.assignments.views.list },
              { value: "board", label: dict.assignments.views.board },
            ]}
          />

          <div className={styles.topbarGroup}>
            <ActionButton
              variant={bulkMode ? "primary" : "secondary"}
              size="sm"
              onClick={() => {
                setBulkMode((v) => !v);
                setSelectedIds([]);
              }}
            >
              <CheckSquare size={14} aria-hidden="true" />
              {dict.assignments.bulkMode}
            </ActionButton>
            <ActionButton variant="primary" size="sm" onClick={onOpenQuickAdd}>
              <Plus size={14} aria-hidden="true" />
              {dict.topbar.quickAdd}
            </ActionButton>
          </div>
        </div>

        <div className={styles.toolbar}>
          <TextField
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={dict.assignments.searchPlaceholder}
            variant="compact"
          />
          {view === "list" && (
            <CustomSelect
              value={groupBy}
              onChange={(v) => setGroupBy(v as GroupKey)}
              variant="compact"
              ariaLabel={dict.assignments.groupBy}
              options={[
                {
                  value: "deadline",
                  label: `${dict.assignments.groupBy}: ${dict.assignments.groupDeadline}`,
                },
                {
                  value: "subject",
                  label: `${dict.assignments.groupBy}: ${dict.assignments.groupSubject}`,
                },
                {
                  value: "priority",
                  label: `${dict.assignments.groupBy}: ${dict.assignments.groupPriority}`,
                },
                {
                  value: "status",
                  label: `${dict.assignments.groupBy}: ${dict.assignments.groupStatus}`,
                },
                {
                  value: "type",
                  label: `${dict.assignments.groupBy}: ${dict.assignments.groupType}`,
                },
              ]}
            />
          )}
          <CustomSelect
            value={filterSubject}
            onChange={setFilterSubject}
            variant="compact"
            ariaLabel={dict.assignments.allSubjects}
            options={[
              { value: "all", label: dict.assignments.allSubjects },
              ...workspace.subjects.map((s) => ({
                value: s.id,
                label: s.code ? `${s.code} - ${s.name}` : s.name,
              })),
            ]}
          />
          <CustomSelect
            value={filterStatus}
            onChange={setFilterStatus}
            variant="compact"
            ariaLabel={dict.assignments.allStatuses}
            options={[
              { value: "all", label: dict.assignments.allStatuses },
              ...ALL_STATUSES.map((st) => ({
                value: st,
                label: dict.statuses[st],
              })),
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
              checked={activeSemOnly}
              onChange={(e) => setActiveSemOnly(e.target.checked)}
            />
            <span>{dict.assignments.activeSemesterOnly}</span>
          </label>
        </div>

        {bulkMode && selectedIds.length > 0 && (
          <div className={styles.toolbar}>
            <span className={styles.statusBadge}>
              {dict.assignments.selectedCount.replace(
                "{count}",
                String(selectedIds.length)
              )}
            </span>
            <CustomSelect
              value={bulkTarget}
              onChange={(v) => setBulkTarget(v as AssignmentStatus)}
              variant="compact"
              ariaLabel={dict.assignments.bulkStatusLabel}
              options={ALL_STATUSES.map((st) => ({
                value: st,
                label: dict.statuses[st],
              }))}
            />
            <ActionButton
              variant="primary"
              size="sm"
              onClick={() => {
                for (const id of selectedIds) {
                  onUpdateStatus(id, bulkTarget);
                }
                setSelectedIds([]);
              }}
            >
              Apply
            </ActionButton>
          </div>
        )}
      </div>

      {view === "list" ? (
        groupedList.length === 0 ? (
          <div className={styles.panel}>
            <p className={styles.sectionSub}>{dict.overview.noFocus}</p>
          </div>
        ) : (
          <div className={styles.root}>
            {groupedList.map(([groupLabel, items]) => (
              <section key={groupLabel} className={styles.panel}>
                <div className={styles.sectionHeader}>
                  <h3 className={styles.sectionTitle}>{groupLabel}</h3>
                  <span className={styles.statusBadge}>{items.length}</span>
                </div>
                <div className={styles.listRows}>
                  {items.map((item) => {
                    const subj = item.subjectId ? subjectMap.get(item.subjectId) : null;
                    const ev = evalMap.get(item.id);
                    const overdue = isAssignmentOverdue(item);
                    const pct = getProgressPercent(item);
                    const rem = getRemainingEffortMinutes(item);

                    return (
                      <div key={item.id} className={styles.listRow}>
                        <div
                          className={styles.topbarGroup}
                          style={{ flex: 1, minWidth: "240px" }}
                        >
                          {bulkMode && (
                            <Checkbox
                              aria-label={item.title}
                              checked={selectedIds.includes(item.id)}
                              onChange={() => toggleSelect(item.id)}
                            />
                          )}
                          <div style={{ display: "grid", gap: "5px" }}>
                            <button
                              type="button"
                              onClick={() => onSelectAssignment(item.id)}
                              style={{
                                background: "none",
                                border: "none",
                                padding: 0,
                                fontWeight: 800,
                                textAlign: "left",
                                cursor: "pointer",
                                color: "var(--text)",
                              }}
                            >
                              {item.title}
                            </button>
                            <div className={styles.pillToggleGroup}>
                              {subj && (
                                <span
                                  className={`${styles.badge} ${
                                    styles[`tone_${subj.colorToken}`]
                                  }`}
                                >
                                  {subj.code || subj.name}
                                </span>
                              )}
                              {overdue && (
                                <span className={styles.overdueBadge}>
                                  <AlertTriangle size={12} aria-hidden="true" />
                                  {dict.assignments.overdueTag}
                                </span>
                              )}
                              <span className={styles.statusBadge}>
                                {dict.priorities[ev?.effectivePriority ?? "medium"]}
                              </span>
                              <span className={styles.statusBadge}>{pct}%</span>
                              {rem !== null && (
                                <span className={styles.statusBadge}>
                                  {(rem / 60).toFixed(1)}h left
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className={styles.topbarGroup}>
                          <span className={styles.sectionSub}>
                            {item.hasDeadline && item.dueDate
                              ? `${item.dueDate}${item.dueTime ? ` ${item.dueTime}` : ""}`
                              : dict.assignments.noDeadline}
                          </span>
                          <CustomSelect
                            value={item.status}
                            onChange={(next) =>
                              onUpdateStatus(item.id, next as AssignmentStatus)
                            }
                            variant="compact"
                            ariaLabel={dict.assignments.statusForLabel.replace(
                              "{title}",
                              item.title
                            )}
                            options={ALL_STATUSES.map((st) => ({
                              value: st,
                              label: dict.statuses[st],
                            }))}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )
      ) : (
        <div className={styles.kanbanScroll}>
          {BOARD_STATUSES.map((statusKey) => {
            const colItems = filtered.filter((a) => a.status === statusKey);
            return (
              <section
                key={statusKey}
                className={styles.kanbanCol}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (draggedId) {
                    onUpdateStatus(draggedId, statusKey);
                    setDraggedId(null);
                  }
                }}
              >
                <div className={styles.sectionHeader}>
                  <strong>{dict.statuses[statusKey]}</strong>
                  <span className={styles.statusBadge}>{colItems.length}</span>
                </div>

                {colItems.map((item) => {
                  const subj = item.subjectId ? subjectMap.get(item.subjectId) : null;
                  const ev = evalMap.get(item.id);
                  const overdue = isAssignmentOverdue(item);
                  const pct = getProgressPercent(item);

                  return (
                    <article
                      key={item.id}
                      className={styles.kanbanCard}
                      draggable
                      onDragStart={() => setDraggedId(item.id)}
                    >
                      <div className={styles.sectionHeader}>
                        <span className={styles.statusBadge}>
                          {subj?.code || subj?.name || dict.types[item.assignmentType]}
                        </span>
                        <span className={styles.statusBadge}>
                          {dict.priorities[ev?.effectivePriority ?? "medium"]}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectAssignment(item.id)}
                        style={{
                          background: "none",
                          border: "none",
                          padding: 0,
                          fontWeight: 800,
                          textAlign: "left",
                          cursor: "pointer",
                          color: "var(--text)",
                        }}
                      >
                        {item.title}
                      </button>

                      <div className={styles.topbarGroup}>
                        {overdue && (
                          <span className={styles.overdueBadge}>
                            {dict.assignments.overdueTag}
                          </span>
                        )}
                        <span className={styles.statusBadge}>
                          {item.hasDeadline && item.dueDate
                            ? item.dueDate
                            : dict.assignments.noDeadline}
                        </span>
                        <span className={styles.statusBadge}>{pct}%</span>
                      </div>

                      <CustomSelect
                        value={item.status}
                        onChange={(next) =>
                          onUpdateStatus(item.id, next as AssignmentStatus)
                        }
                        variant="compact"
                        ariaLabel={dict.assignments.moveLabel.replace(
                          "{title}",
                          item.title
                        )}
                        options={ALL_STATUSES.map((st) => ({
                          value: st,
                          label: dict.statuses[st],
                        }))}
                      />
                    </article>
                  );
                })}

                <div className={styles.inlineAddRow}>
                  <TextField
                    value={quickColTitle[statusKey] ?? ""}
                    onChange={(e) =>
                      setQuickColTitle((p) => ({
                        ...p,
                        [statusKey]: e.target.value,
                      }))
                    }
                    placeholder={`${dict.topbar.quickAdd}...`}
                    variant="compact"
                  />
                  <button
                    type="button"
                    className={styles.inlineAddBtn}
                    aria-label={`${dict.topbar.quickAdd} ${dict.statuses[statusKey]}`}
                    onClick={() => {
                      const text = (quickColTitle[statusKey] ?? "").trim();
                      if (!text) return;
                      onQuickCreateInStatus(statusKey, text);
                      setQuickColTitle((p) => ({ ...p, [statusKey]: "" }));
                    }}
                  >
                    <Plus size={15} aria-hidden="true" />
                  </button>
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
