import { useState } from "react";
import { Accordion } from "@/components/ui/accordion";
import { ActionButton } from "@/components/ui/action-button";
import { useI18n } from "@/lib/i18n/context";
import { listExcludedDates, type RangeOptions } from "@/lib/holidays/working-days";
import styles from "../styles.module.css";

const PAGE_SIZE = 25;

export function ExcludedDates({
  start,
  end,
  options,
  total,
  weekdayLabels,
}: {
  start: string;
  end: string;
  options: RangeOptions;
  total: number;
  weekdayLabels: string[];
}) {
  const { locale, t } = useI18n();
  const copy = t.dateCalculator;
  const [hasOpened, setHasOpened] = useState(false);
  const [limit, setLimit] = useState(PAGE_SIZE);
  if (!total) return null;

  const rows = [];
  if (hasOpened) {
    for (const row of listExcludedDates(start, end, options)) {
      rows.push(row);
      if (rows.length >= limit) break;
    }
  }
  return (
    <Accordion
      variant="inline"
      className={styles.accordion}
      title={
        <span className={styles.accordionTitle}>
          {copy.excludedDates} ({total.toLocaleString(locale)})
        </span>
      }
      onToggle={(event) => {
        if (event.currentTarget.open) setHasOpened(true);
      }}
    >
      {hasOpened && (
        <>
          <ul className={styles.excludedDates}>
            {rows.map(({ date, weekday, reason, holidays }) => (
              <li key={date}>
                <span>
                  <time dateTime={date}>{date}</time> · {weekdayLabels[weekday - 1]}
                </span>
                <span>
                  {copy.reasons[reason]}
                  {holidays.length > 0 &&
                    ` · ${[...new Set(holidays.map((holiday) => (locale === "id" ? (holiday.localName ?? holiday.name) : holiday.name)))].join(", ")}`}
                </span>
              </li>
            ))}
          </ul>
          {limit < total && (
            <ActionButton
              variant="secondary"
              size="sm"
              onClick={() => setLimit(limit + PAGE_SIZE)}
            >
              {copy.showMore}
            </ActionButton>
          )}
        </>
      )}
    </Accordion>
  );
}
