# Holiday & Leave Planner

The planner is available at `/tools/holiday-leave-planner`.

| Mode                  | Behavior                                                                                                                                                                   |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Holiday Calendar      | Browse a year or a month, filter holiday types, inspect dates and sources, copy or download the list, print the annual overview, or export a PNG.                          |
| Smart Leave Optimizer | Set leave allowance, a maximum per vacation, a minimum duration, workdays, blackout periods and date boundaries. Save individual alternatives or a computed combined plan. |
| Long Weekend Finder   | Find breaks with zero, one, two or a custom number of leave days. Filter by month and upcoming dates, sort, and export a summary from the results.                         |
| Holiday Comparison    | Compare dates across two to four country or subdivision calendars. Switch between a matrix and monthly calendars.                                                          |

## Data and saved plans

The tool uses `getSupportedCountries`, `getSubdivisions`, `getHolidaysForDateRange`, `listExcludedDates` and `countWorkingDays` from the shared holiday service. Its asynchronous request hook is also shared with Date Calculator. The planner has no provider or cache of its own. Calendar rows show normalized holiday events. Summary counts deduplicate dates. The comparison marks dates shared by all selected calendars, shared by some, or present in only one.

Indonesia defaults to its national calendar and includes Cuti Bersama. The working schedule can change independently of location. Rule-based calendars and cached results retain source and freshness notices. A source error blocks affected results. Calendar availability and working schedules vary by location and employer. [Shared holiday contract](./date-calculator-holidays.md)

The browser stores country, subdivision, workweek, collective leave preference and annual allowance. Plans and their settings are stored by country, subdivision and planning year. Saved vacation intervals are re-evaluated when loaded data or constraints change. The UI flags invalid saved entries and blocks export if a plan is invalid or over budget.

## Optimization and exports

The planner enumerates date ranges bounded by blackouts and the selected month and year rules. It uses the shared exclusions to count dates requiring leave. It keeps full contiguous stretches of scheduled days off at candidate boundaries. Individual rankings are deterministic and use only distinct, non-overlapping date ranges.

The combined strategy considers leave-consuming candidates together. A dynamic-programming table tracks the best score by ending date and leave budget. It maximizes the sum of vacation dates, spends less leave when that does not reduce the total, and then prefers fewer trips. A gap of at least one unscheduled date keeps separate vacations distinct. Zero-leave breaks appear in the individual results and Long Weekend Finder.

Custom optimizer ranges span up to 731 days. The comparison is limited by shared provider coverage. PNG summaries for vacations show the first three timelines and a count of additional results. Full saved plans are in the interface and iCalendar export. Calendar exports use date-only all-day events with an exclusive end date. [iCalendar event semantics](https://www.rfc-editor.org/rfc/rfc5545.html#section-3.6.1)

## Verification

```sh
node --test features/holiday-leave-planner/lib/planner.test.ts lib/holidays/holidays.test.ts
npm run typecheck
npm run build
```
