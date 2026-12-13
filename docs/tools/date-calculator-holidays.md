# Date Calculator and shared holiday service

The existing Date Calculator supports signed calendar differences, Monday–Friday counts by default, and signed day offsets. Working day settings add configurable weekdays, independent endpoint inclusion, and country or subdivision calendars. Business-day offsets use the same settings. Indonesia’s Cuti Bersama can be excluded independently of public holidays.

## Public contract

Import the browser service and date-only functions from `@/lib/holidays`. The data calls use the same-origin Ramupod API and return normalized dates. A holiday includes a stable source-relative ID, date, name, optional local name, country, optional subdivision codes, type, nationwide flag, and source URL.

| Function                                                                                 | Contract                                                                                                                                                  |
| ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `getSupportedCountries()`                                                                | Codes, display names, supported year bounds, and collective-leave availability.                                                                           |
| `getSubdivisions(countryCode)`                                                           | Provider-supported subdivision codes and names. An empty list means there are no selectable subdivisions.                                                 |
| `getHolidays({ countryCode, subdivisionCode?, year })`                                   | A full calendar year and its source. Omit the subdivision for nationwide rules.                                                                           |
| `getHolidaysForDateRange({ countryCode, subdivisionCode?, start, end })`                 | Holidays within both endpoints, inclusive. Loads all spanned years and returns source attribution and the oldest stale retrieval timestamp if applicable. |
| `isPublicHoliday(date, { holidays })`                                                    | True for a public or regional holiday on the selected date.                                                                                               |
| `isWorkingDay(date, options?)`                                                           | Applies the configured schedule and selected exclusions.                                                                                                  |
| `countWorkingDays(start, end, options?)`                                                 | Signed calendar, working, weekend, and holiday counts plus disjoint exclusion counts.                                                                     |
| `addWorkingDays(date, amount, options?)` / `subtractWorkingDays(date, amount, options?)` | Synchronous offsets using a supplied holiday list. The list must cover every traversed date when applying holiday exclusions.                             |
| `shiftWorkingDate(date, amount, options, location, signal?)`                             | Loads each needed year as a signed offset crosses it. Returns the resulting date, loaded holidays, sources and optional stale timestamp.                  |
| `listExcludedDates(start, end, options?)`                                                | Lazy iterator of excluded ISO dates in chronological order, with ISO weekday, primary exclusion reason and all holiday records for each date.             |

To use bundled data from server code, create a service with `createHolidayService(bundledHolidayProvider)` from `@/lib/holidays/service` and `@/lib/holidays/providers/bundled`. Inject a `HolidayProvider` at the same boundary for another source or a test fixture.

```typescript
import {
  countWorkingDays,
  getHolidaysForDateRange,
  shiftWorkingDate,
} from "@/lib/holidays";

const location = { countryCode: "ID" };
const policy = {
  workingWeekdays: [1, 2, 3, 4, 5],
  excludePublicHolidays: true,
  excludeCollectiveLeave: true,
};
const start = "2026-12-01";
const end = "2026-12-31";
const calendar = await getHolidaysForDateRange({ ...location, start, end });
const month = countWorkingDays(start, end, {
  ...policy,
  includeStart: true,
  includeEnd: true,
  holidays: calendar.holidays,
});

const deadline = await shiftWorkingDate("2026-12-23", 1, policy, location);
// deadline.date === "2026-12-28"
```

### Date and exclusion rules

- Use `YYYY-MM-DD` and ISO weekdays 1 (Monday) through 7 (Sunday). Date calculations use Temporal.PlainDate. The default working week is Monday through Friday and is independent of country selection. Set a different schedule for the workplace represented.
- Date Difference defaults to counting after the earlier date through the later date. Explicit endpoint options apply to the entered start and end, even when reversed. A same-day range counts one day when both endpoints are included. Reversed counts carry a minus sign.
- Offsets skip the starting day, count in the direction of travel, and return the start for zero. Calendar days support years 0001–9999 and offsets from −100,000 to 100,000. Holiday-aware operations also require coverage for the dates used.
- Holiday totals count distinct dates for each type, including holidays outside the working week. Deduction counts are disjoint. An enabled weekend exclusion takes precedence over a public holiday, then collective leave. Calendar days minus the three deduction counts equals effective working days. When weekend exclusion is off, a holiday can still exclude that date.
- Country/year/subdivision requests share a bounded, 128-entry in-memory cache per service instance. Successful entries stay fresh for 24 hours with a seven-day fallback on availability or completeness failures. Country and subdivision lists use the same policy. `checkedAt` records retrieval time. The rule release and decree links identify the underlying data. A browser reload starts a new in-memory cache.

### Same-origin API

`GET /api/holidays` returns the country catalog. Add `country=DE` for the subdivisions list, or `country=DE&year=2026&subdivision=DE-BY` for a full-year object containing `holidays` and `source`. The route accepts no credentials. Browser origin access uses the existing same-origin policy.

Errors have the shape `{ error, year? }`. Malformed input returns 400. Unsupported country, subdivision or year returns 404 with a distinct error code. Incomplete provider data returns 502 and provider availability failure returns 503. The client keeps these conditions distinct and can use a recently cached result for 502 or 503. An actual date range without holiday events returns an empty list only after its year data is available.

Local verification with the app running uses the same contract:

```sh
curl --fail 'http://localhost:43187/api/holidays?country=DE&year=2026&subdivision=DE-BY'
curl -i 'http://localhost:43187/api/holidays?country=ID&year=2028'
node --test lib/holidays/holidays.test.ts
```

## Sources and coverage

Reviewed 12 December 2026. The international provider uses `date-holidays` 3.39.2, pinned for the project’s Node 24 target. The npm package exposes roughly 200 countries and territories and regional rules where contributors maintain them. Ramupod exposes 2020–2027 for rule-based calendars. Coverage, substitutions, dates based on lunar observations, and one-off closures depend on the installed rules. The package runs on the server with no upstream calls, credentials, CORS, request limits, or per-use charges. Updates ship with a release of Ramupod. [Package and release metadata](https://www.npmjs.com/package/date-holidays/v/3.39.2) · [Upstream source](https://github.com/commenthol/date-holidays)

The library code is copyright © commenthol and contributors, under ISC. Its holiday rules are CC BY-SA 4.0, with additional attributions in the upstream package. Ramupod identifies the source in the normalized data and UI. Rule-derived calendar data is offered under CC BY-SA 4.0, including normalization such as selecting full public days and identifying subdivision-specific results. Retain the upstream notices and attribution when redistributing those calendars and apply the same license to adaptations. [Upstream license and attribution](https://github.com/commenthol/date-holidays/blob/master/LICENSE) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)

Indonesia uses published national decrees for 2025–2027. The data includes the August 2025 amendment adding 18 August as Cuti Bersama. This adapter has national coverage. Add a year or amendment after verifying the published SKB and keep the decree URL beside the dates in `providers/indonesia.ts`. [2025 SKB amendment](https://www.kemenkopmk.go.id/pemerintah-tetapkan-cuti-bersama-18-agustus-2025-untuk-peringatan-hut-ke-80-ri) · [2026 SKB](https://jdih.menpan.go.id/dokumen-hukum/keputusan-bersama-menteri-agama-menteri-ketenagakerjaan-dan-menteri-pendayagunaan-aparatur-negara-2045) · [2027 SKB](https://data-jdih.menpan.go.id/dokumen/2026skb002.pdf)

| Alternative                                                                   | Findings                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Nager.Date](https://github.com/nager/Nager.Date/blob/main/README.md)         | Community v4 documents a keyless country/year endpoint and first-level subdivisions for 200+ countries. v3 is scheduled to retire on 31 January 2027. The repository has an MIT license. Hosted v4 commercial terms, CORS headers, year limits and rate limits could not be verified directly. Secondary SDK documentation reports a commercial sponsorship requirement. No Cuti Bersama feed was established. [API examples](https://github.com/nager/Nager.Date/blob/main/doc/examples/rest-api.md) · [SDK terms note](https://github.com/pontjs/nager-date#terms)                                                                                              |
| [OpenHolidays API](https://www.openholidaysapi.org/en/)                       | v1 documents keyless country, subdivision and public-holiday endpoints. Coverage begins in 2020 for listed countries and is concentrated in Europe, with some countries in Africa and the Americas. Commercial use is expressly allowed under ODbL with attribution and database share-alike obligations. Updates are ongoing via the provider changelog. Orbit confirmed the contract. Live CORS and a numeric request limit could not be confirmed, and the test call timed out. Indonesia is outside its documented country coverage. [API reference](https://www.openholidaysapi.org/en/api/) · [Commercial use FAQ](https://www.openholidaysapi.org/en/faq/) |
| [Indonesian Holidays API](https://github.com/ahrulsyamil/indonesian-holidays) | MIT repository, OpenAPI 3.1, keyless year endpoint and documented open CORS. The repository documents national holidays and Cuti Bersama from official sources for 2025 and 2026 with no subdivision support. The provider runs an edge cache and documents limits of 30 requests per 10 seconds and 600 per minute per IP. The live service and independent commercial hosting terms were not used for product coverage. [Coverage](https://github.com/ahrulsyamil/indonesian-holidays#data-coverage) · [Rate limits](https://github.com/ahrulsyamil/indonesian-holidays#rate-limits)                                                                            |

## Holiday & Leave Planner integration

Use the country/subdivision catalog for location controls. Fetch the visible range with `getHolidaysForDateRange` and render each record using its type and source. Build the working-week policy from the planner’s settings, then feed the calendar to `countWorkingDays` or `listExcludedDates` for workday summaries. Use `shiftWorkingDate` for deadlines that may cross a year boundary. Surface missing coverage and stale retrieval dates before presenting a summary.
