"use client";

import { useMemo, useState } from "react";
import { Archive, ArrowUpDown, Columns3 } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomSelect } from "@/components/ui/custom-select";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";

type TrackerCopy = Dictionary["jobApplicationTracker"];
import { getNextActionForApplication, parseLocalDate } from "../lib/attention";
import {
  APPLICATION_STAGES,
  type ApplicationStage,
  type JobApplication,
  type RecruitmentEvent,
} from "../types";
import styles from "../tracker.module.css";

interface ListViewProps {
  applications: JobApplication[];
  events: RecruitmentEvent[];
  visibleColumns: string[];
  showingArchived: boolean;
  copy: TrackerCopy;
  locale: Locale;
  onUpdateVisibleColumns: (cols: string[]) => void;
  onOpenApplication: (id: string) => void;
  onMoveStage: (id: string, toStage: ApplicationStage) => void;
  onBulkMoveStage: (ids: string[], toStage: ApplicationStage) => void;
  onBulkArchive: (ids: string[], archived: boolean) => void;
}

type SortKey =
  "company" | "position" | "stage" | "appliedDate" | "salary" | "priority" | "updatedAt";

const ALL_COLUMNS = [
  "company",
  "position",
  "stage",
  "appliedDate",
  "nextAction",
  "salary",
  "priority",
  "updatedAt",
] as const;

export function ListView({
  applications,
  events,
  visibleColumns,
  showingArchived,
  copy,
  locale,
  onUpdateVisibleColumns,
  onOpenApplication,
  onMoveStage,
  onBulkMoveStage,
  onBulkArchive,
}: ListViewProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [sortKey, setSortKey] = useState<SortKey>("updatedAt");
  const [sortAsc, setSortAsc] = useState(false);
  const [colsOpen, setColsOpen] = useState(false);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((a) => !a);
    else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const sorted = useMemo(() => {
    const priorityRank = { high: 3, medium: 2, low: 1 };
    return [...applications].sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case "company":
          cmp = a.companyName.localeCompare(b.companyName);
          break;
        case "position":
          cmp = a.jobTitle.localeCompare(b.jobTitle);
          break;
        case "stage":
          cmp = APPLICATION_STAGES.indexOf(a.stage) - APPLICATION_STAGES.indexOf(b.stage);
          break;
        case "appliedDate":
          cmp = (a.appliedDate ?? "").localeCompare(b.appliedDate ?? "");
          break;
        case "salary":
          cmp =
            (a.offeredSalary ?? a.expectedSalary ?? 0) -
            (b.offeredSalary ?? b.expectedSalary ?? 0);
          break;
        case "priority":
          cmp = priorityRank[a.priority] - priorityRank[b.priority];
          break;
        case "updatedAt":
          cmp = a.updatedAt.localeCompare(b.updatedAt);
          break;
      }
      return sortAsc ? cmp : -cmp;
    });
  }, [applications, sortKey, sortAsc]);

  const allSelected =
    sorted.length > 0 && sorted.every((a) => selectedIds.includes(a.id));

  const toggleAll = () => {
    if (allSelected) setSelectedIds([]);
    else setSelectedIds(sorted.map((a) => a.id));
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleColumn = (col: string) => {
    if (visibleColumns.includes(col) && visibleColumns.length > 1) {
      onUpdateVisibleColumns(visibleColumns.filter((c) => c !== col));
    } else if (!visibleColumns.includes(col)) {
      onUpdateVisibleColumns([...visibleColumns, col]);
    }
  };

  const formatMoney = (app: JobApplication) => {
    const val = app.offeredSalary ?? app.expectedSalary;
    if (!val) return "-";
    try {
      return new Intl.NumberFormat(locale === "id" ? "id-ID" : "en-US", {
        style: "currency",
        currency: app.currency || "IDR",
        maximumFractionDigits: 0,
      }).format(val);
    } catch {
      return `${app.currency || "IDR"} ${val.toLocaleString()}`;
    }
  };

  const formatDate = (iso?: string) => {
    if (!iso) return "-";
    const d = parseLocalDate(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return new Intl.DateTimeFormat(locale === "id" ? "id-ID" : "en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(d);
  };

  const isCol = (c: string) => visibleColumns.includes(c);

  return (
    <section className={styles.listWrap} aria-label={copy.views.list}>
      <div className={styles.listToolbar}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
          {selectedIds.length > 0 && (
            <>
              <span style={{ fontSize: 12, fontWeight: 800 }}>
                {copy.list.selectedCount.replace("{count}", String(selectedIds.length))}
              </span>
              <CustomSelect
                ariaLabel={copy.list.bulkMove}
                value=""
                onChange={(val) => {
                  if (!val) return;
                  onBulkMoveStage(selectedIds, val as ApplicationStage);
                  setSelectedIds([]);
                }}
                options={[
                  { value: "", label: copy.list.bulkMove },
                  ...APPLICATION_STAGES.map((s) => ({
                    value: s,
                    label: copy.stages[s],
                  })),
                ]}
              />
              <button
                type="button"
                className={styles.miniBtn}
                onClick={() => {
                  onBulkArchive(selectedIds, !showingArchived);
                  setSelectedIds([]);
                }}
              >
                <Archive size={12} />
                {showingArchived ? copy.list.bulkUnarchive : copy.list.bulkArchive}
              </button>
            </>
          )}
        </div>

        <div style={{ position: "relative" }}>
          <button
            type="button"
            className={styles.miniBtn}
            onClick={() => setColsOpen((o) => !o)}
          >
            <Columns3 size={13} />
            {copy.list.configureColumns}
          </button>
          {colsOpen && (
            <div
              style={{
                position: "absolute",
                right: 0,
                top: "100%",
                marginTop: 6,
                zIndex: 20,
                padding: 10,
                borderRadius: 12,
                border: "1px solid var(--outline)",
                background: "var(--surface)",
                boxShadow: "var(--shadow-md)",
                display: "flex",
                flexDirection: "column",
                gap: 6,
                minWidth: 160,
              }}
            >
              {ALL_COLUMNS.map((col) => (
                <label
                  key={col}
                  style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12 }}
                >
                  <Checkbox checked={isCol(col)} onChange={() => toggleColumn(col)} />
                  {copy.list.columns[col]}
                </label>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className={styles.tableScroll}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th style={{ width: 36 }}>
                <Checkbox
                  aria-label={copy.detail.selectAllAria}
                  checked={allSelected}
                  onChange={toggleAll}
                />
              </th>
              {isCol("company") && (
                <th>
                  <button
                    type="button"
                    className={styles.sortBtn}
                    onClick={() => toggleSort("company")}
                  >
                    {copy.list.columns.company} <ArrowUpDown size={12} />
                  </button>
                </th>
              )}
              {isCol("position") && (
                <th>
                  <button
                    type="button"
                    className={styles.sortBtn}
                    onClick={() => toggleSort("position")}
                  >
                    {copy.list.columns.position} <ArrowUpDown size={12} />
                  </button>
                </th>
              )}
              {isCol("stage") && (
                <th>
                  <button
                    type="button"
                    className={styles.sortBtn}
                    onClick={() => toggleSort("stage")}
                  >
                    {copy.list.columns.stage} <ArrowUpDown size={12} />
                  </button>
                </th>
              )}
              {isCol("appliedDate") && (
                <th>
                  <button
                    type="button"
                    className={styles.sortBtn}
                    onClick={() => toggleSort("appliedDate")}
                  >
                    {copy.list.columns.appliedDate} <ArrowUpDown size={12} />
                  </button>
                </th>
              )}
              {isCol("nextAction") && <th>{copy.list.columns.nextAction}</th>}
              {isCol("salary") && (
                <th>
                  <button
                    type="button"
                    className={styles.sortBtn}
                    onClick={() => toggleSort("salary")}
                  >
                    {copy.list.columns.salary} <ArrowUpDown size={12} />
                  </button>
                </th>
              )}
              {isCol("priority") && (
                <th>
                  <button
                    type="button"
                    className={styles.sortBtn}
                    onClick={() => toggleSort("priority")}
                  >
                    {copy.list.columns.priority} <ArrowUpDown size={12} />
                  </button>
                </th>
              )}
              {isCol("updatedAt") && (
                <th>
                  <button
                    type="button"
                    className={styles.sortBtn}
                    onClick={() => toggleSort("updatedAt")}
                  >
                    {copy.list.columns.updatedAt} <ArrowUpDown size={12} />
                  </button>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {sorted.length === 0 ? (
              <tr>
                <td
                  colSpan={visibleColumns.length + 1}
                  style={{ textAlign: "center", padding: 28 }}
                >
                  {copy.list.noResults}
                </td>
              </tr>
            ) : (
              sorted.map((app) => {
                const next = getNextActionForApplication(app, events);
                return (
                  <tr key={app.id}>
                    <td>
                      <Checkbox
                        aria-label={copy.detail.selectCompanyAria.replace(
                          "{company}",
                          app.companyName
                        )}
                        checked={selectedIds.includes(app.id)}
                        onChange={() => toggleOne(app.id)}
                      />
                    </td>
                    {isCol("company") && (
                      <td>
                        <button
                          type="button"
                          className={styles.attentionCompanyBtn}
                          onClick={() => onOpenApplication(app.id)}
                        >
                          {app.companyName}
                        </button>
                      </td>
                    )}
                    {isCol("position") && <td>{app.jobTitle}</td>}
                    {isCol("stage") && (
                      <td>
                        <CustomSelect
                          ariaLabel={`${copy.board.moveToStage} (${app.companyName})`}
                          value={app.stage}
                          onChange={(val) => onMoveStage(app.id, val as ApplicationStage)}
                          options={APPLICATION_STAGES.map((s) => ({
                            value: s,
                            label: copy.stages[s],
                          }))}
                        />
                      </td>
                    )}
                    {isCol("appliedDate") && <td>{formatDate(app.appliedDate)}</td>}
                    {isCol("nextAction") && (
                      <td>
                        {next
                          ? `${next.title} (${formatDate(next.deadline || next.dateTime)})`
                          : "-"}
                      </td>
                    )}
                    {isCol("salary") && <td>{formatMoney(app)}</td>}
                    {isCol("priority") && (
                      <td>
                        <span
                          className={`${styles.priorityBadge} ${styles[`priority_${app.priority}`]}`}
                        >
                          {copy.priorities[app.priority]}
                        </span>
                      </td>
                    )}
                    {isCol("updatedAt") && <td>{formatDate(app.updatedAt)}</td>}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
