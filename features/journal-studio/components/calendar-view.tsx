"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  Grid3x3,
  PenLine,
  Share2,
  ShieldCheck,
  SmilePlus,
  Trash2,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Checkbox } from "@/components/ui/checkbox";
import { TextField } from "@/components/ui/text-field";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { useI18n } from "@/lib/i18n/context";
import { formatMessage } from "@/lib/i18n/format-message";
import {
  MOOD_IDS,
  type JournalEntry,
  type MoodCheckIn,
  type MoodId,
  type PixelGridStyle,
  type YearPixelAspect,
  type YearPixelBackground,
  type YearPixelExportConfig,
} from "../types";
import {
  buildDaySummaryMap,
  buildYearPixelsData,
  getActiveEntries,
  type YearPixelCell,
} from "../lib/analytics";
import {
  buildMonthGrid,
  formatLongDate,
  formatMonthYear,
  formatShortMonth,
  formatWeekdayHeaders,
  parsePlainDate,
  shiftYearMonth,
  todayDateKey,
} from "../lib/dates";
import {
  downloadCanvasAsPng,
  exportMoodCalendarPng,
  renderYearInPixelsCanvas,
} from "../lib/exports";
import { createMoodCheckIn } from "../lib/model";
import { MoodIcon } from "./mood-icon";
import styles from "../styles.module.css";

interface CalendarViewProps {
  entries: readonly JournalEntry[];
  moodCheckIns: readonly MoodCheckIn[];
  weekStartsOn: 0 | 1;
  pixelGridStyle: PixelGridStyle;
  initialSelectedDate: string | null;
  onChangePixelStyle: (style: PixelGridStyle) => void;
  onOpenEntry: (entryId: string) => void;
  onWriteForDate: (dateKey: string) => void;
  onSaveMoodCheckIn: (checkIn: MoodCheckIn) => void;
  onDeleteMoodCheckIn: (checkInId: string) => void;
}

export function CalendarView({
  entries,
  moodCheckIns,
  weekStartsOn,
  pixelGridStyle,
  initialSelectedDate,
  onChangePixelStyle,
  onOpenEntry,
  onWriteForDate,
  onSaveMoodCheckIn,
  onDeleteMoodCheckIn,
}: CalendarViewProps) {
  const { locale, t } = useI18n();
  const c = t.journalStudio;
  const cc = c.calendar;
  const pc = cc.pixels;

  const today = todayDateKey();
  const todayParts = parsePlainDate(today);

  const [subView, setSubView] = useState<"monthly" | "pixels">("monthly");
  const [viewYear, setViewYear] = useState(todayParts.year);
  const [viewMonth, setViewMonth] = useState(todayParts.month);
  const [pixelsYear, setPixelsYear] = useState(todayParts.year);
  const [selectedDate, setSelectedDate] = useState<string>(initialSelectedDate ?? today);
  const [quickMoodOpen, setQuickMoodOpen] = useState(false);
  const [quickMood, setQuickMood] = useState<MoodId>("calm");
  const [quickMoodNote, setQuickMoodNote] = useState("");

  // Sync external selected date
  const [prevInitialDate, setPrevInitialDate] = useState(initialSelectedDate);
  if (initialSelectedDate && initialSelectedDate !== prevInitialDate) {
    setPrevInitialDate(initialSelectedDate);
    setSelectedDate(initialSelectedDate);
    const parsed = parsePlainDate(initialSelectedDate);
    setViewYear(parsed.year);
    setViewMonth(parsed.month);
  }

  // Year in Pixels Export Modal State
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportConfig, setExportConfig] = useState<YearPixelExportConfig>({
    aspect: "portrait",
    title: `${todayParts.year} Year in Pixels`,
    year: todayParts.year,
    gridStyle: pixelGridStyle,
    showLegend: true,
    background: "surface",
    showBranding: true,
  });
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);

  const activeEntries = useMemo(() => getActiveEntries(entries), [entries]);
  const dayMap = useMemo(
    () => buildDaySummaryMap(activeEntries, moodCheckIns),
    [activeEntries, moodCheckIns]
  );

  const monthCells = useMemo(
    () => buildMonthGrid(viewYear, viewMonth, weekStartsOn),
    [viewYear, viewMonth, weekStartsOn]
  );
  const weekdayHeaders = useMemo(
    () => formatWeekdayHeaders(locale, weekStartsOn),
    [locale, weekStartsOn]
  );

  const yearPixels = useMemo(
    () => buildYearPixelsData(pixelsYear, dayMap, today),
    [pixelsYear, dayMap, today]
  );

  const exportYearPixels = useMemo(
    () => buildYearPixelsData(exportConfig.year, dayMap, today),
    [exportConfig.year, dayMap, today]
  );

  const selectedSummary = dayMap.get(selectedDate) ?? null;

  // Render live canvas preview whenever export modal is open or settings change
  useEffect(() => {
    if (!exportModalOpen) return;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    renderYearInPixelsCanvas({
      canvas,
      data: exportYearPixels,
      config: exportConfig,
      locale,
      moodLabels: c.moods,
      trackedLabel: formatMessage(pc.trackedSummary, {
        tracked: exportYearPixels.trackedMoodDays,
        journaled: exportYearPixels.journaledDays,
        year: exportConfig.year,
      }),
    });
  }, [
    c.moods,
    exportConfig,
    exportModalOpen,
    exportYearPixels,
    locale,
    pc.trackedSummary,
  ]);

  const handleOpenExportPixels = () => {
    setExportConfig((prev) => ({
      ...prev,
      year: pixelsYear,
      gridStyle: pixelGridStyle,
      title: `${pixelsYear} ${pc.title}`,
    }));
    setExportModalOpen(true);
  };

  const handleDownloadPixelsPng = async () => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    await downloadCanvasAsPng(
      canvas,
      `ramupod-year-in-pixels-${exportConfig.year}-${exportConfig.aspect}.png`
    );
  };

  const handleSaveQuickMood = () => {
    const created = createMoodCheckIn({
      date: selectedDate,
      mood: quickMood,
      note: quickMoodNote,
    });
    onSaveMoodCheckIn(created);
    setQuickMoodNote("");
    setQuickMoodOpen(false);
  };

  const handlePixelClick = (cell: YearPixelCell) => {
    if (!cell.valid || !cell.dateKey) return;
    setSelectedDate(cell.dateKey);
  };

  return (
    <section className={styles.calendarShell}>
      {/* Sub-navigation between Mood Calendar & Year in Pixels */}
      <div className={styles.calendarTopBar}>
        <div className={styles.subTabsRow} role="tablist" aria-label="Calendar views">
          <button
            type="button"
            role="tab"
            aria-selected={subView === "monthly"}
            className={`${styles.subTabBtn} ${subView === "monthly" ? styles.subTabActive : ""}`}
            onClick={() => setSubView("monthly")}
          >
            <CalendarDays size={15} aria-hidden="true" />
            {cc.monthlyTab}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subView === "pixels"}
            className={`${styles.subTabBtn} ${subView === "pixels" ? styles.subTabActive : ""}`}
            onClick={() => setSubView("pixels")}
          >
            <Grid3x3 size={15} aria-hidden="true" />
            {cc.pixelsTab}
          </button>
        </div>

        {subView === "monthly" ? (
          <div className={styles.calendarControls}>
            <ActionButton
              variant="ghost"
              size="sm"
              iconOnly
              aria-label={cc.prevMonth}
              onClick={() => {
                const next = shiftYearMonth(viewYear, viewMonth, -1);
                setViewYear(next.year);
                setViewMonth(next.month);
              }}
            >
              <ChevronLeft size={16} />
            </ActionButton>
            <strong className={styles.monthLabel}>
              {formatMonthYear(viewYear, viewMonth, locale)}
            </strong>
            <ActionButton
              variant="ghost"
              size="sm"
              iconOnly
              aria-label={cc.nextMonth}
              onClick={() => {
                const next = shiftYearMonth(viewYear, viewMonth, 1);
                setViewYear(next.year);
                setViewMonth(next.month);
              }}
            >
              <ChevronRight size={16} />
            </ActionButton>
            <ActionButton
              variant="secondary"
              size="sm"
              onClick={() => {
                setViewYear(todayParts.year);
                setViewMonth(todayParts.month);
                setSelectedDate(today);
              }}
            >
              {cc.today}
            </ActionButton>
            <ActionButton
              variant="ghost"
              size="sm"
              onClick={() =>
                void exportMoodCalendarPng({
                  year: viewYear,
                  month: viewMonth,
                  weekStartsOn,
                  dayMap,
                  locale,
                  moodLabels: c.moods,
                })
              }
            >
              <Download size={14} aria-hidden="true" />
              <span className={styles.hideOnNarrow}>{cc.exportMonthPng}</span>
            </ActionButton>
          </div>
        ) : (
          <div className={styles.calendarControls}>
            <ActionButton
              variant="ghost"
              size="sm"
              iconOnly
              aria-label="Previous year"
              onClick={() => setPixelsYear((y) => y - 1)}
            >
              <ChevronLeft size={16} />
            </ActionButton>
            <strong className={styles.monthLabel}>{pixelsYear}</strong>
            <ActionButton
              variant="ghost"
              size="sm"
              iconOnly
              aria-label="Next year"
              onClick={() => setPixelsYear((y) => y + 1)}
            >
              <ChevronRight size={16} />
            </ActionButton>
            <ActionButton variant="primary" size="sm" onClick={handleOpenExportPixels}>
              <Share2 size={14} aria-hidden="true" />
              {pc.shareExport}
            </ActionButton>
          </div>
        )}
      </div>

      <div className={styles.calendarSplitLayout}>
        {/* Left / Main Visual Calendar or Year in Pixels */}
        <div className={styles.calendarMainPanel}>
          {subView === "monthly" ? (
            <div className={styles.monthCalendarCard}>
              <div className={styles.weekdayHeaderGrid}>
                {weekdayHeaders.map((day) => (
                  <span key={day} className={styles.weekdayHeaderCell}>
                    {day}
                  </span>
                ))}
              </div>

              <div className={styles.monthGrid}>
                {monthCells.map((cell) => {
                  const summary = dayMap.get(cell.dateKey);
                  const isSelected = cell.dateKey === selectedDate;
                  const isToday = cell.dateKey === today;
                  const entryCount = summary?.entries.length ?? 0;

                  return (
                    <button
                      key={cell.dateKey}
                      type="button"
                      className={`${styles.calendarDayCell} ${
                        !cell.inCurrentMonth ? styles.calendarDayOutside : ""
                      } ${isSelected ? styles.calendarDaySelected : ""} ${
                        isToday ? styles.calendarDayToday : ""
                      }`}
                      onClick={() => setSelectedDate(cell.dateKey)}
                      aria-label={`${formatLongDate(cell.dateKey, locale)}${
                        summary?.primaryMood ? `, ${c.moods[summary.primaryMood]}` : ""
                      }`}
                    >
                      <div className={styles.calendarDayTop}>
                        <span className={styles.calendarDayNum}>{cell.day}</span>
                        {entryCount > 1 && (
                          <span className={styles.multiEntryBadge}>{entryCount}</span>
                        )}
                      </div>

                      <div className={styles.calendarDayCenter}>
                        {summary?.primaryMood ? (
                          <span
                            className={styles.calendarDayMoodChip}
                            data-mood={summary.primaryMood}
                          >
                            <MoodIcon mood={summary.primaryMood} size={34} />
                          </span>
                        ) : summary?.hasJournalWithoutMood ? (
                          <span
                            className={styles.entryOnlyIndicator}
                            title={cc.legendEntryOnly}
                          >
                            <BookOpen size={14} aria-hidden="true" />
                          </span>
                        ) : null}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Clear visual legend */}
              <div className={styles.calendarLegendBar}>
                <span className={styles.legendItem}>
                  <MoodIcon mood="calm" size={22} /> {cc.legendMood}
                </span>
                <span className={styles.legendItem}>
                  <span className={styles.entryOnlyIndicatorSm}>
                    <BookOpen size={11} aria-hidden="true" />
                  </span>
                  {cc.legendEntryOnly}
                </span>
                <span className={styles.legendItem}>
                  <span className={styles.emptyLegendBox} aria-hidden="true" />
                  {cc.legendEmpty}
                </span>
              </div>
            </div>
          ) : (
            <div className={styles.yearPixelsCard}>
              <div className={styles.pixelsHeaderRow}>
                <div>
                  <h3 className={styles.sectionTitle}>
                    {pixelsYear} · {pc.title}
                  </h3>
                  <p className={styles.sectionSub}>
                    {formatMessage(pc.trackedSummary, {
                      tracked: yearPixels.trackedMoodDays,
                      journaled: yearPixels.journaledDays,
                      year: pixelsYear,
                    })}
                  </p>
                </div>

                <div
                  className={styles.pixelStyleToggle}
                  role="group"
                  aria-label="Grid style"
                >
                  {(["classic", "rounded", "mosaic"] as const).map((styleId) => (
                    <button
                      key={styleId}
                      type="button"
                      aria-pressed={pixelGridStyle === styleId}
                      className={`${styles.displayToggleBtn} ${
                        pixelGridStyle === styleId ? styles.displayToggleActive : ""
                      }`}
                      onClick={() => onChangePixelStyle(styleId)}
                    >
                      {styleId === "classic"
                        ? pc.styleClassic
                        : styleId === "rounded"
                          ? pc.styleRounded
                          : pc.styleMosaic}
                    </button>
                  ))}
                </div>
              </div>

              <p className={styles.gentleNote}>{pc.latestRuleNote}</p>

              {/* 12 Months x 31 Days Matrix */}
              <div className={styles.pixelsMatrixScroll}>
                <div className={styles.pixelsMatrix} data-style={pixelGridStyle}>
                  <div className={styles.pixelsMonthHeaderRow}>
                    <span className={styles.pixelDayHeaderCorner} />
                    {Array.from({ length: 12 }, (_, idx) => (
                      <span key={idx} className={styles.pixelMonthColLabel}>
                        {formatShortMonth(idx + 1, locale).slice(0, 3)}
                      </span>
                    ))}
                  </div>

                  {Array.from({ length: 31 }, (_, dayIdx) => (
                    <div key={dayIdx} className={styles.pixelsDayRow}>
                      <span className={styles.pixelDayNumLabel}>{dayIdx + 1}</span>
                      {Array.from({ length: 12 }, (_, monthIdx) => {
                        const cell = yearPixels.months[monthIdx][dayIdx];
                        if (!cell.valid || !cell.dateKey) {
                          return (
                            <span
                              key={`${monthIdx}-${dayIdx}`}
                              className={styles.pixelInvalidSlot}
                              aria-hidden="true"
                            />
                          );
                        }
                        const isSelected = cell.dateKey === selectedDate;
                        return (
                          <button
                            key={cell.dateKey}
                            type="button"
                            className={`${styles.pixelCellBtn} ${
                              cell.mood ? styles.pixelCellFilled : ""
                            } ${cell.isToday ? styles.pixelCellToday : ""} ${
                              isSelected ? styles.pixelCellSelected : ""
                            }`}
                            data-mood={cell.mood ?? "none"}
                            data-style={pixelGridStyle}
                            onClick={() => handlePixelClick(cell)}
                            title={`${formatLongDate(cell.dateKey, locale)}${
                              cell.mood ? ` · ${c.moods[cell.mood]}` : ""
                            }`}
                            aria-label={`${formatLongDate(cell.dateKey, locale)}${
                              cell.mood ? `, ${c.moods[cell.mood]}` : ""
                            }`}
                          >
                            {pixelGridStyle === "mosaic" && cell.mood ? (
                              <MoodIcon mood={cell.mood} size={24} showSymbol={false} />
                            ) : cell.hasJournalWithoutMood ? (
                              <span
                                className={styles.pixelJournalDot}
                                aria-hidden="true"
                              />
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>

              {/* Mood Legend */}
              <div className={styles.pixelLegendGrid}>
                {MOOD_IDS.map((mood) => (
                  <span key={mood} className={styles.pixelLegendPill} data-mood={mood}>
                    <MoodIcon mood={mood} size={28} />
                    <span className={styles.pixelLegendLabel}>{c.moods[mood]}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Day Inspector Panel */}
        <aside className={styles.dayInspectorPanel} aria-label="Selected day details">
          <div className={styles.dayInspectorHeader}>
            <span className={styles.eyebrowPill}>{selectedDate}</span>
            <h3 className={styles.dayInspectorDate}>
              {formatLongDate(selectedDate, locale)}
            </h3>
          </div>

          <div className={styles.dayInspectorActions}>
            <ActionButton
              variant="primary"
              size="sm"
              onClick={() => onWriteForDate(selectedDate)}
            >
              <PenLine size={14} aria-hidden="true" />
              {cc.writeForDate}
            </ActionButton>
            <ActionButton
              variant="secondary"
              size="sm"
              onClick={() => setQuickMoodOpen((prev) => !prev)}
            >
              <SmilePlus size={14} aria-hidden="true" />
              {cc.logMoodForDate}
            </ActionButton>
          </div>

          {quickMoodOpen && (
            <div className={styles.quickBackfillBox}>
              <div className={styles.compactMoodGrid}>
                {MOOD_IDS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={quickMood === m}
                    data-mood={m}
                    className={`${styles.compactMoodBtn} ${
                      quickMood === m ? styles.compactMoodBtnActive : ""
                    }`}
                    onClick={() => setQuickMood(m)}
                  >
                    <MoodIcon mood={m} size={30} />
                    <span>{c.moods[m]}</span>
                  </button>
                ))}
              </div>
              <TextField
                standalone
                aria-label={c.overview.moodNotePlaceholder}
                variant="compact"
                type="text"
                value={quickMoodNote}
                onChange={(e) => setQuickMoodNote(e.target.value)}
                placeholder={c.overview.moodNotePlaceholder}
              />
              <ActionButton variant="primary" size="sm" onClick={handleSaveQuickMood}>
                {c.overview.saveMood}
              </ActionButton>
            </div>
          )}

          {!selectedSummary ||
          (selectedSummary.entries.length === 0 &&
            selectedSummary.checkIns.length === 0) ? (
            <div className={styles.emptyStateBox}>
              <p className={styles.sectionSub}>{cc.dayInspectorEmpty}</p>
            </div>
          ) : (
            <div className={styles.dayInspectorContent}>
              {selectedSummary.checkIns.length > 0 && (
                <div className={styles.inspectorSection}>
                  <span className={styles.microLabel}>{cc.checkInsHeading}</span>
                  <div className={styles.inspectorList}>
                    {selectedSummary.checkIns.map((ci) => (
                      <div key={ci.id} className={styles.inspectorMoodCard}>
                        <MoodIcon mood={ci.mood} size={34} />
                        <div className={styles.inspectorMoodText}>
                          <strong>{c.moods[ci.mood]}</strong>
                          {ci.note && <p>{ci.note}</p>}
                        </div>
                        <button
                          type="button"
                          className={styles.iconGhostBtn}
                          onClick={() => onDeleteMoodCheckIn(ci.id)}
                          aria-label="Delete check-in"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedSummary.entries.length > 0 && (
                <div className={styles.inspectorSection}>
                  <span className={styles.microLabel}>{cc.entriesHeading}</span>
                  <div className={styles.inspectorList}>
                    {selectedSummary.entries.map((entry) => (
                      <button
                        key={entry.id}
                        type="button"
                        className={styles.inspectorEntryCard}
                        onClick={() => onOpenEntry(entry.id)}
                      >
                        <div className={styles.inspectorEntryTop}>
                          <strong>{entry.title.trim() || c.entries.untitled}</strong>
                          <span>{entry.journalTime}</span>
                        </div>
                        {entry.mood && (
                          <span className={styles.inspectorMoodTag}>
                            <MoodIcon mood={entry.mood} size={16} />
                            {c.moods[entry.mood]}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </aside>
      </div>

      {/* Shareable Year in Pixels Export Modal with Explicit Live Preview */}
      <ModalDialog
        open={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        title={pc.exportModalTitle}
        eyebrow={pc.exportModalEyebrow}
        maxWidth={900}
      >
        <div className={styles.exportStudioLayout}>
          <div className={styles.exportStudioControls}>
            <div className={styles.privacyCallout}>
              <ShieldCheck size={15} aria-hidden="true" />
              <span>{pc.privacyNotice}</span>
            </div>

            <TextField
              label={pc.customTitleLabel}
              type="text"
              value={exportConfig.title}
              onChange={(e) =>
                setExportConfig((prev) => ({ ...prev, title: e.target.value }))
              }
              maxLength={40}
            />

            <div className={styles.formField}>
              <span className={styles.microLabel}>Format</span>
              <div className={styles.chipWrap}>
                {(
                  [
                    ["square", pc.aspectSquare],
                    ["portrait", pc.aspectPortrait],
                    ["story", pc.aspectStory],
                  ] as Array<[YearPixelAspect, string]>
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    aria-pressed={exportConfig.aspect === val}
                    className={`${styles.chipBtn} ${
                      exportConfig.aspect === val ? styles.chipBtnActive : ""
                    }`}
                    onClick={() => setExportConfig((prev) => ({ ...prev, aspect: val }))}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.formField}>
              <span className={styles.microLabel}>Grid style</span>
              <div className={styles.chipWrap}>
                {(
                  [
                    ["classic", pc.styleClassic],
                    ["rounded", pc.styleRounded],
                    ["mosaic", pc.styleMosaic],
                  ] as Array<[PixelGridStyle, string]>
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    aria-pressed={exportConfig.gridStyle === val}
                    className={`${styles.chipBtn} ${
                      exportConfig.gridStyle === val ? styles.chipBtnActive : ""
                    }`}
                    onClick={() =>
                      setExportConfig((prev) => ({ ...prev, gridStyle: val }))
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.formField}>
              <span className={styles.microLabel}>{pc.backgroundLabel}</span>
              <div className={styles.chipWrap}>
                {(
                  [
                    ["surface", pc.bgSurface],
                    ["soft", pc.bgSoft],
                    ["ink", pc.bgInk],
                    ["limeTint", pc.bgLimeTint],
                  ] as Array<[YearPixelBackground, string]>
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    aria-pressed={exportConfig.background === val}
                    className={`${styles.chipBtn} ${
                      exportConfig.background === val ? styles.chipBtnActive : ""
                    }`}
                    onClick={() =>
                      setExportConfig((prev) => ({ ...prev, background: val }))
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <label className={styles.toggleRow}>
              <Checkbox
                checked={exportConfig.showLegend}
                onChange={(e) =>
                  setExportConfig((prev) => ({ ...prev, showLegend: e.target.checked }))
                }
              />
              <span>{pc.showLegendLabel}</span>
            </label>

            <label className={styles.toggleRow}>
              <Checkbox
                checked={exportConfig.showBranding}
                onChange={(e) =>
                  setExportConfig((prev) => ({ ...prev, showBranding: e.target.checked }))
                }
              />
              <span>{pc.showBrandingLabel}</span>
            </label>

            <ActionButton
              variant="primary"
              onClick={() => void handleDownloadPixelsPng()}
            >
              <Download size={15} aria-hidden="true" />
              {pc.downloadPng}
            </ActionButton>
          </div>

          <div className={styles.exportStudioPreview}>
            <canvas ref={previewCanvasRef} className={styles.exportPreviewCanvas} />
          </div>
        </div>
      </ModalDialog>
    </section>
  );
}
