import {
  MOOD_IDS,
  type InsightsRange,
  type JournalEntry,
  type JournalTag,
  type JournalTemplate,
  type MoodCheckIn,
  type MoodId,
  type SecondaryEmotionId,
} from "../types/index.ts";
import {
  addDaysToKey,
  compareDateKeys,
  daysInMonth,
  getRangeStartDateKey,
  makeDateKey,
  todayDateKey,
} from "./dates.ts";

export interface DaySummary {
  dateKey: string;
  entries: JournalEntry[];
  checkIns: MoodCheckIn[];
  /** Latest primary mood recorded on this date (from check-ins or entries with mood) */
  primaryMood: MoodId | null;
  hasJournalWithoutMood: boolean;
}

export interface ActivityBucket {
  label: string;
  key: string;
  entries: number;
  words: number;
}

export interface MoodCountItem {
  mood: MoodId;
  count: number;
  percentage: number;
}

export interface MoodShiftBucket {
  label: string;
  key: string;
  counts: Record<MoodId, number>;
  total: number;
}

export interface JournalOverviewStats {
  totalEntries: number;
  draftCount: number;
  daysJournaled: number;
  currentStreak: number;
  longestStreak: number;
  totalWords: number;
  averageWords: number;
  recentMoodDays: Array<{ dateKey: string; mood: MoodId | null; entryCount: number }>;
}

export interface JournalInsightsSummary {
  range: InsightsRange;
  totalEntries: number;
  daysJournaled: number;
  totalWords: number;
  averageWords: number;
  currentStreak: number;
  longestStreak: number;
  trackedMoodDays: number;
  moodDistribution: MoodCountItem[];
  topMood: MoodCountItem | null;
  secondaryEmotions: Array<{ emotion: SecondaryEmotionId; count: number }>;
  topTemplates: Array<{ templateId: string; name: string; count: number }>;
  topTags: JournalTag[];
  favoriteEntries: JournalEntry[];
  activityTimeline: ActivityBucket[];
  moodOverTime: MoodShiftBucket[];
}

export function getActiveEntries(entries: readonly JournalEntry[]): JournalEntry[] {
  return entries.filter((entry) => entry.deletedAt === null);
}

export function getTrashedEntries(entries: readonly JournalEntry[]): JournalEntry[] {
  return entries
    .filter((entry) => entry.deletedAt !== null)
    .sort((a, b) => (b.deletedAt ?? "").localeCompare(a.deletedAt ?? ""));
}

/**
 * Builds an indexed map of calendar dates -> entries, mood check-ins, and
 * resolved primary mood (using the latest recorded primary mood for that date).
 */
export function buildDaySummaryMap(
  entries: readonly JournalEntry[],
  moodCheckIns: readonly MoodCheckIn[]
): Map<string, DaySummary> {
  const map = new Map<string, DaySummary>();

  const getOrCreate = (dateKey: string): DaySummary => {
    let summary = map.get(dateKey);
    if (!summary) {
      summary = {
        dateKey,
        entries: [],
        checkIns: [],
        primaryMood: null,
        hasJournalWithoutMood: false,
      };
      map.set(dateKey, summary);
    }
    return summary;
  };

  for (const entry of entries) {
    if (entry.deletedAt !== null) continue;
    const summary = getOrCreate(entry.journalDate);
    summary.entries.push(entry);
  }

  for (const checkIn of moodCheckIns) {
    const summary = getOrCreate(checkIn.date);
    summary.checkIns.push(checkIn);
  }

  for (const summary of map.values()) {
    summary.entries.sort((a, b) => {
      const timeCmp = b.journalTime.localeCompare(a.journalTime);
      return timeCmp !== 0 ? timeCmp : b.updatedAt.localeCompare(a.updatedAt);
    });
    summary.checkIns.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

    // Resolve latest primary mood: combine check-ins and mood-tagged entries by updatedAt
    let latestMood: MoodId | null = null;
    let latestTs = "";

    for (const c of summary.checkIns) {
      if (c.updatedAt >= latestTs) {
        latestTs = c.updatedAt;
        latestMood = c.mood;
      }
    }
    for (const e of summary.entries) {
      if (e.mood && e.updatedAt >= latestTs) {
        latestTs = e.updatedAt;
        latestMood = e.mood;
      }
    }

    summary.primaryMood = latestMood;
    summary.hasJournalWithoutMood = summary.entries.length > 0 && latestMood === null;
  }

  return map;
}

export function calculateStreaks(
  uniqueDates: readonly string[],
  today = todayDateKey()
): { currentStreak: number; longestStreak: number } {
  if (uniqueDates.length === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  const sorted = Array.from(new Set(uniqueDates)).sort(compareDateKeys);

  let longestStreak = 1;
  let run = 1;
  for (let i = 1; i < sorted.length; i++) {
    const expectedNext = addDaysToKey(sorted[i - 1], 1);
    if (sorted[i] === expectedNext) {
      run += 1;
      if (run > longestStreak) longestStreak = run;
    } else {
      run = 1;
    }
  }

  // Current streak: counts backward from today if journaled today, or from yesterday
  // so an unfinished day never penalizes or resets an active streak.
  const dateSet = new Set(sorted);
  let cursor = dateSet.has(today) ? today : addDaysToKey(today, -1);
  let currentStreak = 0;
  while (dateSet.has(cursor)) {
    currentStreak += 1;
    cursor = addDaysToKey(cursor, -1);
  }

  return { currentStreak, longestStreak };
}

export function deriveAllTags(entries: readonly JournalEntry[]): JournalTag[] {
  const map = new Map<string, JournalTag>();
  for (const entry of entries) {
    if (entry.deletedAt !== null) continue;
    for (const tag of entry.tags) {
      const existing = map.get(tag);
      if (!existing) {
        map.set(tag, { name: tag, count: 1, lastUsedAt: entry.updatedAt });
      } else {
        existing.count += 1;
        if (entry.updatedAt > existing.lastUsedAt) {
          existing.lastUsedAt = entry.updatedAt;
        }
      }
    }
  }
  return Array.from(map.values()).sort(
    (a, b) => b.count - a.count || b.lastUsedAt.localeCompare(a.lastUsedAt)
  );
}

export function computeOverviewStats(
  entries: readonly JournalEntry[],
  moodCheckIns: readonly MoodCheckIn[],
  today = todayDateKey()
): JournalOverviewStats {
  const active = getActiveEntries(entries);
  const dayMap = buildDaySummaryMap(active, moodCheckIns);
  const journalDates = Array.from(new Set(active.map((e) => e.journalDate)));
  const { currentStreak, longestStreak } = calculateStreaks(journalDates, today);

  let totalWords = 0;
  let draftCount = 0;
  for (const entry of active) {
    totalWords += entry.wordCount;
    if (entry.isDraft) draftCount += 1;
  }

  const recentMoodDays: JournalOverviewStats["recentMoodDays"] = [];
  for (let offset = -6; offset <= 0; offset++) {
    const dateKey = addDaysToKey(today, offset);
    const summary = dayMap.get(dateKey);
    recentMoodDays.push({
      dateKey,
      mood: summary?.primaryMood ?? null,
      entryCount: summary?.entries.length ?? 0,
    });
  }

  return {
    totalEntries: active.length,
    draftCount,
    daysJournaled: journalDates.length,
    currentStreak,
    longestStreak,
    totalWords,
    averageWords: active.length > 0 ? Math.round(totalWords / active.length) : 0,
    recentMoodDays,
  };
}

export interface YearPixelCell {
  month: number; // 1..12
  day: number; // 1..31
  dateKey: string | null; // null for invalid dates like Feb 30
  valid: boolean;
  isToday: boolean;
  mood: MoodId | null;
  entryCount: number;
  checkInCount: number;
  hasJournalWithoutMood: boolean;
}

export interface YearPixelsData {
  year: number;
  months: YearPixelCell[][]; // 12 months, each 31 slots
  trackedMoodDays: number;
  journaledDays: number;
  totalValidDays: number;
}

export function buildYearPixelsData(
  year: number,
  dayMap: Map<string, DaySummary>,
  today = todayDateKey()
): YearPixelsData {
  const months: YearPixelCell[][] = [];
  let trackedMoodDays = 0;
  let journaledDays = 0;
  let totalValidDays = 0;

  for (let month = 1; month <= 12; month++) {
    const maxDay = daysInMonth(year, month);
    totalValidDays += maxDay;
    const row: YearPixelCell[] = [];
    for (let day = 1; day <= 31; day++) {
      if (day > maxDay) {
        row.push({
          month,
          day,
          dateKey: null,
          valid: false,
          isToday: false,
          mood: null,
          entryCount: 0,
          checkInCount: 0,
          hasJournalWithoutMood: false,
        });
        continue;
      }
      const dateKey = makeDateKey(year, month, day)!;
      const summary = dayMap.get(dateKey);
      const mood = summary?.primaryMood ?? null;
      const entryCount = summary?.entries.length ?? 0;
      const checkInCount = summary?.checkIns.length ?? 0;
      if (mood) trackedMoodDays += 1;
      if (entryCount > 0) journaledDays += 1;

      row.push({
        month,
        day,
        dateKey,
        valid: true,
        isToday: dateKey === today,
        mood,
        entryCount,
        checkInCount,
        hasJournalWithoutMood: Boolean(summary?.hasJournalWithoutMood),
      });
    }
    months.push(row);
  }

  return { year, months, trackedMoodDays, journaledDays, totalValidDays };
}

export function computeJournalInsights(params: {
  entries: readonly JournalEntry[];
  moodCheckIns: readonly MoodCheckIn[];
  templates: readonly JournalTemplate[];
  range: InsightsRange;
  today?: string;
}): JournalInsightsSummary {
  const { entries, moodCheckIns, templates, range, today = todayDateKey() } = params;
  const startKey = getRangeStartDateKey(range, today);

  const activeEntries = getActiveEntries(entries);
  const filteredEntries = startKey
    ? activeEntries.filter((e) => e.journalDate >= startKey && e.journalDate <= today)
    : activeEntries;

  const filteredCheckIns = startKey
    ? moodCheckIns.filter((c) => c.date >= startKey && c.date <= today)
    : moodCheckIns;

  const dayMap = buildDaySummaryMap(filteredEntries, filteredCheckIns);
  const allJournalDates = Array.from(new Set(activeEntries.map((e) => e.journalDate)));
  const rangeJournalDates = Array.from(
    new Set(filteredEntries.map((e) => e.journalDate))
  );
  const { currentStreak, longestStreak } = calculateStreaks(allJournalDates, today);

  let totalWords = 0;
  for (const entry of filteredEntries) {
    totalWords += entry.wordCount;
  }

  // Mood counts by tracked day (1 primary mood per tracked day)
  const moodCounts: Record<MoodId, number> = {
    amazing: 0,
    happy: 0,
    calm: 0,
    neutral: 0,
    sad: 0,
    anxious: 0,
    frustrated: 0,
  };

  let trackedMoodDays = 0;
  for (const summary of dayMap.values()) {
    if (summary.primaryMood) {
      moodCounts[summary.primaryMood] += 1;
      trackedMoodDays += 1;
    }
  }

  const moodDistribution: MoodCountItem[] = MOOD_IDS.map((mood) => ({
    mood,
    count: moodCounts[mood],
    percentage:
      trackedMoodDays > 0 ? Math.round((moodCounts[mood] / trackedMoodDays) * 100) : 0,
  })).sort((a, b) => b.count - a.count);

  const topMood =
    moodDistribution[0] && moodDistribution[0].count > 0 ? moodDistribution[0] : null;

  // Secondary emotion counts across check-ins and entries
  const emotionMap = new Map<SecondaryEmotionId, number>();
  for (const c of filteredCheckIns) {
    for (const em of c.secondaryEmotions) {
      emotionMap.set(em, (emotionMap.get(em) ?? 0) + 1);
    }
  }
  for (const e of filteredEntries) {
    for (const em of e.secondaryEmotions) {
      emotionMap.set(em, (emotionMap.get(em) ?? 0) + 1);
    }
  }
  const secondaryEmotions = Array.from(emotionMap.entries())
    .map(([emotion, count]) => ({ emotion, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  // Template frequency
  const templateNames = new Map(templates.map((t) => [t.id, t.name]));
  const tplCounts = new Map<string, number>();
  for (const e of filteredEntries) {
    if (!e.templateId) continue;
    tplCounts.set(e.templateId, (tplCounts.get(e.templateId) ?? 0) + 1);
  }
  const topTemplates = Array.from(tplCounts.entries())
    .map(([templateId, count]) => ({
      templateId,
      name: templateNames.get(templateId) ?? templateId,
      count,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  const topTags = deriveAllTags(filteredEntries).slice(0, 12);
  const favoriteEntries = filteredEntries
    .filter((e) => e.favorite)
    .sort((a, b) => b.journalDate.localeCompare(a.journalDate))
    .slice(0, 6);

  // Build timeline buckets: daily for 7d, weekly/monthly for larger ranges
  const activityTimeline = buildActivityTimeline(filteredEntries, range, today);
  const moodOverTime = buildMoodTimeline(dayMap, range, today);

  return {
    range,
    totalEntries: filteredEntries.length,
    daysJournaled: rangeJournalDates.length,
    totalWords,
    averageWords:
      filteredEntries.length > 0 ? Math.round(totalWords / filteredEntries.length) : 0,
    currentStreak,
    longestStreak,
    trackedMoodDays,
    moodDistribution,
    topMood,
    secondaryEmotions,
    topTemplates,
    topTags,
    favoriteEntries,
    activityTimeline,
    moodOverTime,
  };
}

function buildActivityTimeline(
  entries: readonly JournalEntry[],
  range: InsightsRange,
  today: string
): ActivityBucket[] {
  if (range === "7d") {
    const buckets: ActivityBucket[] = [];
    for (let i = 6; i >= 0; i--) {
      const dk = addDaysToKey(today, -i);
      const dayEntries = entries.filter((e) => e.journalDate === dk);
      buckets.push({
        key: dk,
        label: dk.slice(5),
        entries: dayEntries.length,
        words: dayEntries.reduce((sum, e) => sum + e.wordCount, 0),
      });
    }
    return buckets;
  }

  if (range === "30d") {
    // 6 five-day buckets
    const buckets: ActivityBucket[] = [];
    for (let i = 5; i >= 0; i--) {
      const end = addDaysToKey(today, -i * 5);
      const start = addDaysToKey(end, -4);
      const matching = entries.filter(
        (e) => e.journalDate >= start && e.journalDate <= end
      );
      buckets.push({
        key: `${start}:${end}`,
        label: `${start.slice(5)}`,
        entries: matching.length,
        words: matching.reduce((sum, e) => sum + e.wordCount, 0),
      });
    }
    return buckets;
  }

  // Monthly grouping for 90d, year, all
  const monthMap = new Map<string, { entries: number; words: number }>();
  for (const e of entries) {
    const mk = e.journalDate.slice(0, 7);
    const existing = monthMap.get(mk) ?? { entries: 0, words: 0 };
    existing.entries += 1;
    existing.words += e.wordCount;
    monthMap.set(mk, existing);
  }
  return Array.from(monthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-12)
    .map(([key, val]) => ({
      key,
      label: key.slice(2),
      entries: val.entries,
      words: val.words,
    }));
}

function buildMoodTimeline(
  dayMap: Map<string, DaySummary>,
  range: InsightsRange,
  today: string
): MoodShiftBucket[] {
  const emptyCounts = (): Record<MoodId, number> => ({
    amazing: 0,
    happy: 0,
    calm: 0,
    neutral: 0,
    sad: 0,
    anxious: 0,
    frustrated: 0,
  });

  if (range === "7d" || range === "30d") {
    const span = range === "7d" ? 7 : 30;
    const chunk = range === "7d" ? 1 : 7;
    const bucketCount = Math.ceil(span / chunk);
    const buckets: MoodShiftBucket[] = [];
    for (let i = bucketCount - 1; i >= 0; i--) {
      const end = addDaysToKey(today, -i * chunk);
      const start = addDaysToKey(end, -(chunk - 1));
      const counts = emptyCounts();
      let total = 0;
      for (const summary of dayMap.values()) {
        if (summary.dateKey >= start && summary.dateKey <= end && summary.primaryMood) {
          counts[summary.primaryMood] += 1;
          total += 1;
        }
      }
      buckets.push({
        key: `${start}:${end}`,
        label: start.slice(5),
        counts,
        total,
      });
    }
    return buckets;
  }

  const monthMap = new Map<string, { counts: Record<MoodId, number>; total: number }>();
  for (const summary of dayMap.values()) {
    if (!summary.primaryMood) continue;
    const mk = summary.dateKey.slice(0, 7);
    const existing = monthMap.get(mk) ?? { counts: emptyCounts(), total: 0 };
    existing.counts[summary.primaryMood] += 1;
    existing.total += 1;
    monthMap.set(mk, existing);
  }
  return Array.from(monthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-12)
    .map(([key, val]) => ({
      key,
      label: key.slice(2),
      counts: val.counts,
      total: val.total,
    }));
}
