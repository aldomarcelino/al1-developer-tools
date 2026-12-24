"use client";

import { useMemo, useState } from "react";
import { CalendarPlus, Download, Plus, X } from "lucide-react";
import { Accordion } from "@/components/ui/accordion";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { CustomSelect } from "@/components/ui/custom-select";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { StatTile } from "@/components/ui/stat-tile";
import { TextField } from "@/components/ui/text-field";
import { downloadBlob } from "@/lib/browser/download";
import { parseDate } from "@/lib/holidays/date-utils";
import type { WorkingDayOptions } from "@/lib/holidays/working-days";
import { exportCalendar, type CalendarEvent } from "../lib/calendar-export";
import {
  candidateRange,
  generateCandidates,
  inspectPlan,
  nonOverlappingAlternatives,
  optimizeCombined,
  planningDays,
  rangesOverlap,
  validRange,
  vacationLength,
  type Candidate,
  type DateRange,
  type PlanningDay,
  type Sort,
  type Strategy,
} from "../lib/planning";
import type { ImageSummary, ImageTone } from "../lib/share-image";
import {
  CheckField,
  holidayName,
  imageSource,
  RangeFields,
  ShareImageAction,
  usePlannerCopy,
  type CalendarData,
} from "./shared";
import styles from "../styles.module.css";

const strategies = ["longest", "efficient", "combined", "least"] as const;
const finderSorts = ["nearest", "longest", "least", "efficient"] as const;
const pageSize = 8;
export const MAX_LEAVE = 365;
export const emptyRange = { start: "", end: "" };

export interface VacationSettings {
  balance: number;
  perVacation: number;
  minimumDays: number;
  crossMonth: boolean;
  crossYear: boolean;
  blackouts: DateRange[];
}

function Numeric({
  label,
  value,
  min = 0,
  max = MAX_LEAVE,
  onChange,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
}) {
  return (
    <TextField
      label={label}
      variant="basic"
      type="number"
      min={min}
      max={max}
      step={1}
      value={value}
      onChange={(event) =>
        onChange(
          Math.max(min, Math.min(max, Math.trunc(Number(event.target.value) || 0)))
        )
      }
    />
  );
}

export function VacationControls({
  finder,
  settings,
  onChange,
  custom,
  setCustom,
  customRange,
  setCustomRange,
}: {
  finder: boolean;
  settings: VacationSettings;
  onChange: (value: VacationSettings) => void;
  custom: boolean;
  setCustom: (value: boolean) => void;
  customRange: DateRange;
  setCustomRange: (value: DateRange) => void;
}) {
  const { copy, format } = usePlannerCopy();
  const [blackout, setBlackout] = useState(emptyRange);
  function set<K extends keyof VacationSettings>(key: K, value: VacationSettings[K]) {
    onChange({ ...settings, [key]: value });
  }
  return (
    <section className={styles.panel} aria-label={copy.advanced}>
      {!finder && (
        <>
          <div className={styles.fields}>
            <Numeric
              label={copy.annualBalance}
              value={settings.balance}
              onChange={(value) => set("balance", value)}
            />
            <Numeric
              label={copy.perVacation}
              value={settings.perVacation}
              onChange={(value) => set("perVacation", value)}
            />
            <Numeric
              label={copy.minDays}
              min={1}
              max={731}
              value={settings.minimumDays}
              onChange={(value) => set("minimumDays", value)}
            />
          </div>
          <CheckField label={copy.customRange} checked={custom} onChange={setCustom} />
          {custom && <RangeFields range={customRange} onChange={setCustomRange} />}
        </>
      )}
      <Accordion title={copy.advanced} variant="inline">
        <div className={styles.settingsBody}>
          <div className={styles.checks}>
            <CheckField
              label={copy.crossMonth}
              checked={settings.crossMonth}
              onChange={(value) => set("crossMonth", value)}
            />
            {!finder && (
              <CheckField
                label={copy.crossYear}
                checked={settings.crossYear}
                onChange={(value) => set("crossYear", value)}
              />
            )}
          </div>
          <fieldset className={styles.fieldset}>
            <legend>{copy.blocked}</legend>
            <RangeFields blackout range={blackout} onChange={setBlackout} />
            <ActionButton
              size="sm"
              variant="secondary"
              disabled={!validRange(blackout)}
              onClick={() => {
                if (
                  !settings.blackouts.some(
                    ({ start, end }) => start === blackout.start && end === blackout.end
                  )
                ) {
                  set("blackouts", [...settings.blackouts, blackout]);
                }
                setBlackout(emptyRange);
              }}
            >
              <Plus size={16} />
              {copy.addBlackout}
            </ActionButton>
            {!!settings.blackouts.length && (
              <ul className={styles.blackouts}>
                {settings.blackouts.map((entry, index) => (
                  <li key={entry.start + entry.end}>
                    <span>{format.range(entry)}</span>
                    <ActionButton
                      size="sm"
                      variant="secondary"
                      aria-label={copy.removeRange.replace(
                        "{range}",
                        format.range(entry)
                      )}
                      onClick={() =>
                        set(
                          "blackouts",
                          settings.blackouts.filter((_, i) => i !== index)
                        )
                      }
                    >
                      <X size={14} />
                    </ActionButton>
                  </li>
                ))}
              </ul>
            )}
          </fieldset>
        </div>
      </Accordion>
    </section>
  );
}

function tone(day: PlanningDay): ImageTone {
  if (day.kind === "working") return "leave";
  if (day.holidays.some(({ type }) => type === "public" || type === "regional"))
    return "public";
  return day.kind;
}

function VacationTimeline({ days }: { days: readonly PlanningDay[] }) {
  const { copy, format } = usePlannerCopy();
  const labels = {
    weekend: copy.weekend,
    public: copy.public,
    "collective-leave": copy["collective-leave"],
    leave: copy.leave,
    working: copy.working,
  };
  const codes = {
    weekend: copy.weekendCode,
    public: copy.publicCode,
    "collective-leave": copy.collectiveCode,
    leave: copy.leaveCode,
    working: copy.workdayCode,
  };
  const marks = days.map((day) => tone(day));
  return (
    <>
      <ol className={styles.timeline} aria-label={copy.timelineView} tabIndex={0}>
        {days.map(({ date, weekday }, i) => (
          <li
            key={date}
            data-kind={marks[i]}
            aria-label={`${format.full(date)} · ${labels[marks[i]]}`}
            title={labels[marks[i]]}
          >
            <span>{format.weekdays[weekday - 1]}</span>
            <strong>{Number(date.slice(-2))}</strong>
            <small>{codes[marks[i]]}</small>
          </li>
        ))}
      </ol>
      <ul className={styles.legend} aria-label={copy.holidayMarks}>
        {[...new Set(marks)].map((mark) => (
          <li key={mark}>
            <span className={styles.mark} data-kind={mark}>
              {codes[mark]}
            </span>
            {labels[mark]}
          </li>
        ))}
      </ul>
    </>
  );
}

function VacationCard({
  days,
  candidate,
  timeline,
  today,
  onSave,
  saved = false,
}: {
  days: readonly PlanningDay[];
  candidate: Candidate;
  timeline: boolean;
  today?: string;
  onSave?: () => void;
  saved?: boolean;
}) {
  const { copy, locale, format } = usePlannerCopy();
  const range = candidateRange(days, candidate);
  const slice = days.slice(candidate.start, candidate.end + 1);
  const leave = slice.filter(({ kind }) => kind === "working");
  const holidays = [
    ...new Set(
      slice.flatMap(({ kind, holidays }) =>
        holidays
          .filter(
            ({ type }) =>
              type === "public" ||
              type === "regional" ||
              (type === "collective-leave" && kind === "collective-leave")
          )
          .map((event) => holidayName(event, locale))
      )
    ),
  ];
  const vacationDays = vacationLength(candidate);
  const until = today ? parseDate(today).until(parseDate(range.start)).days : null;
  const scheduledDaysOff = slice.filter(({ kind }) => kind === "weekend").length;
  return (
    <article className={styles.vacationCard} data-compact={!timeline || undefined}>
      <div className={styles.sectionHead}>
        <div>
          <p className={styles.kicker}>{format.range(range)}</p>
          <h3>{copy.vacationLabel.replace("{days}", format.number(vacationDays))}</h3>
        </div>
        <span className={styles.leaveBadge} data-zero={!candidate.leave || undefined}>
          {candidate.leave
            ? copy.leaveUsed.replace("{days}", format.number(candidate.leave))
            : copy.noLeave}
        </span>
      </div>
      <div className={styles.vacationMetrics}>
        {candidate.leave > 0 && (
          <span>
            {copy.multiplier}{" "}
            <strong>{format.number(vacationDays / candidate.leave)}×</strong>
          </span>
        )}
        <span>
          {copy.weekend} <strong>{format.number(scheduledDaysOff)}</strong>
        </span>
        {until !== null && (
          <span>
            {until < 0
              ? copy.started
              : until === 0
                ? copy.today
                : until === 1
                  ? copy.tomorrow
                  : copy.countdown.replace("{days}", format.number(until))}
          </span>
        )}
      </div>
      {timeline && <VacationTimeline days={slice} />}
      {!!holidays.length && <p className={styles.small}>{holidays.join(" · ")}</p>}
      <p className={styles.small}>
        {vacationDays > candidate.leave
          ? copy.why.replace("{days}", format.number(vacationDays - candidate.leave))
          : copy.whyNone}
      </p>
      {!!leave.length && (
        <p>
          <strong>{copy.takeLeave}</strong>{" "}
          <span>{leave.map(({ date }) => format.short(date)).join(", ")}</span>
        </p>
      )}
      {onSave && (
        <ActionButton size="sm" variant="secondary" onClick={onSave} disabled={saved}>
          <CalendarPlus size={16} />
          {saved ? copy.saved : copy.save}
        </ActionButton>
      )}
    </article>
  );
}

export function VacationResults({
  data,
  year,
  range,
  policy,
  settings,
  saved,
  save,
  today,
  locationName,
  finder,
  allowSave = true,
}: {
  data: CalendarData;
  year: number;
  range: DateRange;
  policy: WorkingDayOptions;
  settings: VacationSettings;
  saved: DateRange[];
  save: (plan: DateRange[]) => void;
  today: string;
  locationName: string;
  finder: boolean;
  allowSave?: boolean;
}) {
  const { copy, format } = usePlannerCopy();
  const [strategy, setStrategy] = useState<Strategy>("longest");
  const [sort, setSort] = useState<Sort>("nearest");
  const [timeline, setTimeline] = useState<"timeline" | "list">("timeline");
  const [allowance, setAllowance] = useState("0");
  const [custom, setCustom] = useState(3);
  const [minimum, setMinimum] = useState(3);
  const [month, setMonth] = useState("");
  const [upcoming, setUpcoming] = useState(true);
  const [limit, setLimit] = useState(pageSize);
  const [error, setError] = useState<"overlap" | "budget">();
  const maxLeave = finder
    ? allowance === "custom"
      ? custom
      : Number(allowance)
    : Math.min(settings.balance, settings.perVacation);
  const minimumDays = finder ? minimum : settings.minimumDays;
  const constraints = useMemo(
    () => ({
      maxLeave,
      minimumDays,
      crossMonth: settings.crossMonth,
      crossYear: settings.crossYear,
      blackouts: settings.blackouts,
    }),
    [maxLeave, minimumDays, settings.crossMonth, settings.crossYear, settings.blackouts]
  );
  const days = useMemo(
    () => planningDays(range, { ...policy, holidays: data.holidays }),
    [data, policy, range]
  );
  const combined = !finder && strategy === "combined";
  const earliest = finder && !upcoming ? undefined : today;
  const available = useMemo(() => {
    const options = generateCandidates(days, constraints, earliest);
    return combined ? options.filter(({ leave }) => leave > 0) : options;
  }, [days, constraints, earliest, combined]);
  const months = useMemo(() => {
    const values = new Set<string>();
    for (const { start } of available) values.add(days[start].date.slice(0, 7));
    return Array.from(values);
  }, [available, days]);
  const selectedMonth = months.includes(month) ? month : "";
  const candidates = useMemo(
    () =>
      selectedMonth
        ? available.filter(({ start }) => days[start].date.startsWith(selectedMonth))
        : available,
    [available, days, selectedMonth]
  );
  const monthFilter = (
    <CustomSelect
      layout="stacked"
      variant="basic"
      label={copy.startMonth}
      value={selectedMonth}
      disabled={!months.length}
      options={[
        { value: "", label: copy.allMonths },
        ...months.map((value) => ({
          value,
          label: format.month(value + "-01") + " " + value.slice(0, 4),
        })),
      ]}
      onChange={(value) => {
        setMonth(value);
        setLimit(pageSize);
      }}
    />
  );
  const results = useMemo(
    () =>
      combined
        ? optimizeCombined(candidates, days.length, settings.balance)
        : nonOverlappingAlternatives(candidates, finder ? sort : strategy, limit + 1),
    [candidates, combined, days.length, finder, sort, strategy, settings.balance, limit]
  );
  const plan = useMemo(
    () => inspectPlan(days, saved, { ...constraints, maxLeave: settings.perVacation }),
    [days, saved, constraints, settings.perVacation]
  );
  const invalid = plan.entries.some(({ candidate }) => !candidate);
  const remaining = settings.balance - plan.used;
  const title = finder
    ? copy.longWeekends
    : combined
      ? copy.combinedTitle
      : copy.alternatives;
  const planned = plan.entries.flatMap(({ candidate }) => (candidate ? [candidate] : []));

  function summary(
    caption: string,
    options: readonly Candidate[],
    dayTotal?: number
  ): ImageSummary {
    const leading = options[0];
    return {
      title: caption,
      location: `${locationName} · ${range.start.slice(0, 4) === range.end.slice(0, 4) ? range.start.slice(0, 4) : `${range.start.slice(0, 4)}–${range.end.slice(0, 4)}`}`,
      value: format.number(dayTotal ?? (leading ? vacationLength(leading) : 0)),
      caption:
        dayTotal === undefined
          ? copy.calendarDays
          : `${copy.calendarDays} · ${copy.leaveUsed.replace("{days}", format.number(options.reduce((total, entry) => total + entry.leave, 0)))}`,
      rows: [
        ...options.slice(0, 3).map((entry) => ({
          title: format.range(candidateRange(days, entry)),
          value: entry.leave
            ? copy.leaveUsed.replace("{days}", format.number(entry.leave))
            : copy.noLeave,
          marks: days.slice(entry.start, entry.end + 1).map(tone),
        })),
        ...(options.length > 3
          ? [
              {
                title: copy.moreItems.replace(
                  "{count}",
                  format.number(options.length - 3)
                ),
                value: "",
              },
            ]
          : []),
      ],
      legend: {
        weekend: copy.weekend,
        public: copy.public,
        "collective-leave": copy["collective-leave"],
        leave: copy.leave,
      },
      source: imageSource(data, copy.stale),
    };
  }

  function add(candidatesToSave: readonly Candidate[]) {
    const selections = candidatesToSave.map((candidate) =>
      candidateRange(days, candidate)
    );
    if (selections.some((range) => saved.some((entry) => rangesOverlap(range, entry)))) {
      setError("overlap");
      return;
    }
    const total = candidatesToSave.reduce((sum, item) => sum + item.leave, 0);
    if (total > remaining) {
      setError("budget");
      return;
    }
    setError(undefined);
    save([...saved, ...selections].sort((a, b) => a.start.localeCompare(b.start)));
  }

  function downloadPlan() {
    const events: CalendarEvent[] = planned.flatMap((entry) => {
      const range = candidateRange(days, entry);
      const leaveDays = days
        .slice(entry.start, entry.end + 1)
        .filter(({ kind }) => kind === "working");
      return [
        {
          ...range,
          id: `ramupod-vacation-${range.start}-${range.end}`,
          title: copy.vacationLabel.replace("{days}", String(vacationLength(entry))),
          description: `${locationName} · ${imageSource(data, copy.stale)}`,
        },
        ...leaveDays.map(({ date }) => ({
          start: date,
          end: date,
          id: `ramupod-annual-leave-${date}`,
          title: copy.leave,
        })),
      ];
    });
    downloadBlob(
      new Blob([exportCalendar(events, copy.annualPlan)], {
        type: "text/calendar;charset=utf-8",
      }),
      `ramupod-leave-plan-${year}.ics`
    );
  }

  return (
    <div className={styles.stack}>
      <section className={styles.panel}>
        <div className={styles.sectionHead}>
          <h2>{title}</h2>
          {finder && (
            <SegmentedTabs
              ariaLabel={copy.view}
              value={timeline}
              onChange={setTimeline}
              size="sm"
              options={[
                { value: "timeline", label: copy.timelineView },
                { value: "list", label: copy.listView },
              ]}
            />
          )}
        </div>
        {finder ? (
          <>
            <div className={styles.fields}>
              <CustomSelect
                layout="stacked"
                variant="basic"
                label={copy.maxAllowance}
                value={allowance}
                options={[
                  { value: "0", label: copy.noLeave },
                  { value: "1", label: copy.oneLeave },
                  { value: "2", label: copy.twoLeave },
                  { value: "custom", label: copy.custom },
                ]}
                onChange={(value) => {
                  setAllowance(value);
                  setLimit(pageSize);
                }}
              />
              {allowance === "custom" && (
                <Numeric label={copy.custom} value={custom} onChange={setCustom} />
              )}
              <Numeric
                label={copy.minDays}
                value={minimum}
                min={2}
                max={366}
                onChange={setMinimum}
              />
              {monthFilter}
              <CustomSelect
                layout="stacked"
                variant="basic"
                label={copy.sort}
                value={sort}
                options={finderSorts.map((value) => ({ value, label: copy[value] }))}
                onChange={(value) => setSort(value as Sort)}
              />
            </div>
            <CheckField
              label={copy.upcomingOnly}
              checked={upcoming}
              onChange={setUpcoming}
            />
          </>
        ) : (
          <>
            <div className={styles.fields}>
              <CustomSelect
                layout="stacked"
                variant="basic"
                label={copy.strategy}
                value={strategy}
                options={strategies.map((value) => ({ value, label: copy[value] }))}
                onChange={(value) => {
                  setStrategy(value as Strategy);
                  setLimit(pageSize);
                }}
              />
              {monthFilter}
            </div>
            <p className={styles.small}>
              {combined ? copy.combinedHint : copy.alternativeHint}
            </p>
          </>
        )}
        {!results.length ? (
          <div className={styles.empty} role="status">
            {earliest && range.end < earliest ? copy.pastRange : copy.noVacations}
          </div>
        ) : (
          <>
            {combined && (
              <div className={styles.actions}>
                <StatTile
                  tone="lime"
                  label={copy.calendarDays}
                  value={results.reduce((sum, result) => sum + vacationLength(result), 0)}
                />
                <StatTile
                  label={copy.used}
                  value={results.reduce((sum, result) => sum + result.leave, 0)}
                />
                <ActionButton
                  size="sm"
                  variant="primary"
                  onClick={() => add(results)}
                  disabled={!allowSave}
                >
                  {copy.addCombined}
                </ActionButton>
              </div>
            )}
            <div className={styles.vacationGrid}>
              {results.slice(0, limit).map((candidate) => {
                const range = candidateRange(days, candidate);
                return (
                  <VacationCard
                    key={`${range.start}-${range.end}`}
                    days={days}
                    candidate={candidate}
                    timeline={!finder || timeline === "timeline"}
                    today={today}
                    onSave={finder || !allowSave ? undefined : () => add([candidate])}
                    saved={saved.some(
                      (entry) => entry.start === range.start && entry.end === range.end
                    )}
                  />
                );
              })}
            </div>
            {results.length > limit && (
              <ActionButton
                size="sm"
                variant="secondary"
                onClick={() => setLimit(limit + pageSize)}
              >
                {copy.showMore}
              </ActionButton>
            )}
            <ShareImageAction
              summary={summary(
                title,
                results,
                combined
                  ? results.reduce((sum, entry) => sum + vacationLength(entry), 0)
                  : undefined
              )}
              filename={finder ? "ramupod-long-weekends" : "ramupod-leave-ideas"}
            />
          </>
        )}
        {error && (
          <Alert variant="warning">
            {error === "budget" ? copy.planBudget : copy.planConflict}
          </Alert>
        )}
      </section>

      {!finder && (
        <section className={styles.panel}>
          <h2>{copy.annualPlan}</h2>
          <div className={styles.stats}>
            <StatTile label={copy.annualBalance} value={settings.balance} />
            <StatTile label={copy.used} value={plan.used} />
            <StatTile
              label={copy.remaining}
              value={remaining}
              tone={remaining >= 0 ? "lime" : "orange"}
            />
            <StatTile label={copy.calendarDays} value={plan.total} />
            <StatTile label={copy.vacations} value={planned.length} />
          </div>
          {invalid && <Alert variant="warning">{copy.planInvalid}</Alert>}
          {remaining < 0 && <Alert variant="warning">{copy.planBudget}</Alert>}
          {!saved.length ? (
            <p className={styles.small}>{copy.emptyPlan}</p>
          ) : (
            <ul className={styles.savedList}>
              {plan.entries.map(({ range, candidate }, index) => (
                <li key={range.start + range.end}>
                  <div>
                    <strong>{format.range(range)}</strong>
                    <p className={styles.small}>
                      {!candidate
                        ? copy.invalidSaved
                        : candidate.leave
                          ? copy.leaveUsed.replace(
                              "{days}",
                              format.number(candidate.leave)
                            )
                          : copy.noLeave}
                    </p>
                  </div>
                  <ActionButton
                    size="sm"
                    variant="secondary"
                    aria-label={copy.removeRange.replace("{range}", format.range(range))}
                    onClick={() => {
                      save(saved.filter((_, i) => i !== index));
                      setError(undefined);
                    }}
                  >
                    <X size={16} />
                  </ActionButton>
                </li>
              ))}
            </ul>
          )}
          {!!planned.length && !invalid && remaining >= 0 && (
            <div className={styles.exportBar}>
              <div className={styles.exportActions}>
                <ActionButton
                  size="sm"
                  variant="primary"
                  className={styles.exportButton}
                  onClick={downloadPlan}
                >
                  <Download size={16} aria-hidden="true" />
                  {copy.downloadIcs}
                </ActionButton>
              </div>
              <ShareImageAction
                summary={summary(copy.annualPlan, planned, plan.total)}
                filename={`ramupod-leave-plan-${year}`}
              />
            </div>
          )}
        </section>
      )}
    </div>
  );
}
