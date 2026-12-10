"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { CustomSelect } from "@/components/ui/custom-select";
import { useI18n } from "@/lib/i18n/context";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import styles from "../styles.module.css";

type CsvStudioCopy = Dictionary["csvStudio"];

const colCopyByLocale = {
  en: { col: "Column", filter: "Filter" },
  id: { col: "Kolom", filter: "Filter" },
} as const;

type Props = {
  copy: CsvStudioCopy;
  headers: string[];
  rows: string[][];
};

export function CsvTablePreview({ copy, headers, rows }: Props) {
  const { locale } = useI18n();
  const colCopy = colCopyByLocale[locale];
  const formatCount = (n: number) =>
    locale === "id" ? n.toLocaleString("id-ID") : n.toLocaleString();
  const [search, setSearch] = useState("");
  const [columnFilters, setColumnFilters] = useState<Record<number, string>>({});
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const hasActiveFilters =
    search.trim().length > 0 ||
    Object.values(columnFilters).some((v) => v.trim().length > 0);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const activeColFilters = Object.entries(columnFilters)
      .map(([idx, val]) => [Number(idx), val.trim().toLowerCase()] as const)
      .filter(([, val]) => val.length > 0);

    if (!q && !activeColFilters.length) return rows;

    return rows.filter((row) => {
      if (q && !row.some((cell) => cell.toLowerCase().includes(q))) {
        return false;
      }
      for (const [colIdx, filterVal] of activeColFilters) {
        const cell = row[colIdx] ?? "";
        if (!cell.toLowerCase().includes(filterVal)) return false;
      }
      return true;
    });
  }, [rows, search, columnFilters]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const visibleRows = filteredRows.slice(startIdx, startIdx + pageSize);

  const clearAllFilters = () => {
    setSearch("");
    setColumnFilters({});
    setPage(1);
  };

  return (
    <div className={styles.tableSection}>
      <div className={styles.tableToolbar}>
        <div className={styles.searchWrap}>
          <Search size={14} className={styles.searchIcon} aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder={copy.searchPlaceholder}
            aria-label={copy.searchPlaceholder}
            className={styles.searchInput}
          />
        </div>

        <div className={styles.tableToolbarRight}>
          {hasActiveFilters && (
            <ActionButton variant="ghost" onClick={clearAllFilters}>
              <X size={14} />
              {copy.clearFilters}
            </ActionButton>
          )}
          <CustomSelect
            layout="side"
            label={copy.rowsPerPage}
            value={String(pageSize)}
            onChange={(v) => {
              setPageSize(Number(v));
              setPage(1);
            }}
            options={[
              { value: "25", label: "25" },
              { value: "50", label: "50" },
              { value: "100", label: "100" },
            ]}
          />
        </div>
      </div>

      <div
        tabIndex={0}
        role="region"
        aria-label={copy.title}
        className={styles.tableWrapper}
      >
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col" className={styles.rowNumCol}>
                #
              </th>
              {headers.map((header, colIdx) => (
                <th key={colIdx} scope="col">
                  <div className={styles.thInner}>
                    <span>{header.trim() ? header : `${colCopy.col} ${colIdx + 1}`}</span>
                    <input
                      type="text"
                      value={columnFilters[colIdx] ?? ""}
                      onChange={(e) => {
                        const val = e.target.value;
                        setColumnFilters((prev) => ({ ...prev, [colIdx]: val }));
                        setPage(1);
                      }}
                      placeholder={copy.filterColumnPlaceholder}
                      aria-label={`${colCopy.filter} ${header.trim() || `${colCopy.col} ${colIdx + 1}`}`}
                      className={styles.colFilterInput}
                    />
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {!visibleRows.length ? (
              <tr>
                <td colSpan={headers.length + 1} className={styles.emptyCell}>
                  {copy.noMatchingRows}
                </td>
              </tr>
            ) : (
              visibleRows.map((row, rIdx) => (
                <tr key={startIdx + rIdx}>
                  <th scope="row" className={styles.rowNumCol}>
                    {startIdx + rIdx + 1}
                  </th>
                  {headers.map((_, colIdx) => (
                    <td key={colIdx}>{row[colIdx] ?? ""}</td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className={styles.paginationBar}>
        <span className={styles.statsText}>
          {copy.statsSummary
            .replace("{shown}", formatCount(visibleRows.length))
            .replace("{filtered}", formatCount(filteredRows.length))
            .replace("{total}", formatCount(rows.length))
            .replace("{cols}", String(headers.length))}
        </span>
        <div className={styles.pageControls}>
          <ActionButton
            variant="secondary"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            aria-label={copy.prevPage}
          >
            <ChevronLeft size={14} />
            {copy.prevPage}
          </ActionButton>
          <span className={styles.pageIndicator}>
            {copy.pageOf
              .replace("{page}", String(safePage))
              .replace("{total}", String(totalPages))}
          </span>
          <ActionButton
            variant="secondary"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            aria-label={copy.nextPage}
          >
            {copy.nextPage}
            <ChevronRight size={14} />
          </ActionButton>
        </div>
      </div>
    </div>
  );
}
