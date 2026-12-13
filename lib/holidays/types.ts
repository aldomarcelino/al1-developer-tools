export type HolidayType =
  "public" | "collective-leave" | "regional" | "observance" | "other";

export interface Holiday {
  id: string;
  date: string;
  name: string;
  localName?: string;
  countryCode: string;
  subdivisionCodes?: string[];
  type: HolidayType;
  nationwide: boolean;
  source: string;
}

export interface HolidayLocation {
  countryCode: string;
  subdivisionCode?: string;
}

export interface HolidayQuery extends HolidayLocation {
  year: number;
}

export interface HolidayCountry {
  code: string;
  name: string;
  firstYear: number;
  lastYear: number;
  collectiveLeave: boolean;
}

export interface HolidaySubdivision {
  code: string;
  name: string;
}

export interface HolidayYear {
  holidays: Holiday[];
  source: { name: string; url: string; kind: "official" | "rules" };
}

export interface Cached<T> {
  data: T;
  freshness: "fresh" | "stale";
  checkedAt: number;
}

export const holidayErrorCodes = [
  "unsupported-country",
  "unsupported-subdivision",
  "unsupported-year",
  "unavailable",
  "incomplete",
] as const;

export type HolidayErrorCode = (typeof holidayErrorCodes)[number];

export class HolidayDataError extends Error {
  readonly code: HolidayErrorCode;
  readonly year?: number;

  constructor(code: HolidayErrorCode, year?: number) {
    super(code);
    this.name = "HolidayDataError";
    this.code = code;
    this.year = year;
  }
}

export interface HolidayProvider {
  getSupportedCountries(): Promise<HolidayCountry[]>;
  getSubdivisions(countryCode: string): Promise<HolidaySubdivision[]>;
  getHolidays(options: HolidayQuery): Promise<HolidayYear>;
}
