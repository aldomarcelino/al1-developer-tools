import type { Flashcard, ReviewItem, ReviewRating, StudyDirection } from "./types.ts";

const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 86_400_000;

export function makeReviewItemId(cardId: string, direction: StudyDirection): string {
  return `${cardId}::${direction}`;
}

export function createInitialReviewItem(
  cardId: string,
  deckId: string,
  direction: StudyDirection,
  now = Date.now()
): ReviewItem {
  return {
    id: makeReviewItemId(cardId, direction),
    cardId,
    deckId,
    direction,
    schedulingState: "new",
    algorithmVersion: "sm2-v1",
    nextReviewAt: now,
    intervalDays: 0,
    easeFactor: 2.5,
    reviewCount: 0,
    lapseCount: 0,
    suspended: false,
  };
}

const defaultIntervalUnits = { minute: "m", hour: "h", day: "d", month: "mo", year: "y" };

export function formatIntervalLabel(
  intervalDays: number,
  units = defaultIntervalUnits
): string {
  const mins = Math.round(intervalDays * 1440);
  if (mins < 60) return `${Math.max(1, mins)}${units.minute}`;
  const hours = Math.round(intervalDays * 24);
  if (hours < 24) return `${hours}${units.hour}`;
  const days = Math.round(intervalDays);
  if (days < 30) return `${days}${units.day}`;
  const months = Math.round(days / 30);
  if (months < 12) return `${months}${units.month}`;
  return `${(days / 365).toFixed(1)}${units.year}`;
}

/**
 * Deterministic SM-2-based spaced repetition scheduler.
 * Supports minute-level learning steps, lapse relearning, and day-level review intervals.
 */
export function scheduleNextReview(
  item: ReviewItem,
  rating: ReviewRating,
  now = Date.now()
): ReviewItem {
  if (item.suspended) return item;

  let ef = item.easeFactor;
  let intervalDays = item.intervalDays;
  let state = item.schedulingState;
  let lapseCount = item.lapseCount;

  if (rating === "again") {
    ef = Math.max(1.3, ef - 0.2);
    intervalDays = 10 / 1440; // 10 minutes
    state =
      item.schedulingState === "new" || item.schedulingState === "learning"
        ? "learning"
        : "relearning";
    if (item.schedulingState === "review") lapseCount += 1;
  } else if (rating === "hard") {
    ef = Math.max(1.3, ef - 0.15);
    if (state === "new" || state === "learning" || state === "relearning") {
      intervalDays = 0.5; // 12 hours
      state = "learning";
    } else {
      intervalDays = Math.max(1, intervalDays * 1.2);
      state = "review";
    }
  } else if (rating === "good") {
    if (state === "new") {
      intervalDays = 1;
      state = "review";
    } else if (state === "learning" || state === "relearning") {
      intervalDays = 1;
      state = "review";
    } else {
      intervalDays = intervalDays < 1 ? 1 : Math.round(intervalDays * ef);
      state = "review";
    }
  } else {
    // easy
    ef = Math.min(3.2, ef + 0.15);
    if (state === "new" || state === "learning" || state === "relearning") {
      intervalDays = 4;
      state = "review";
    } else {
      intervalDays = Math.max(4, Math.round(intervalDays * ef * 1.3));
      state = "review";
    }
  }

  const nextReviewAt =
    intervalDays < 1
      ? now + Math.round(intervalDays * 1440) * MS_PER_MINUTE
      : now + Math.round(intervalDays) * MS_PER_DAY;

  return {
    ...item,
    schedulingState: state,
    lastReviewedAt: now,
    nextReviewAt,
    intervalDays,
    easeFactor: Number(ef.toFixed(2)),
    reviewCount: item.reviewCount + 1,
    lapseCount,
  };
}

export function previewAllRatings(
  item: ReviewItem,
  now = Date.now(),
  units = defaultIntervalUnits
): Record<ReviewRating, string> {
  return {
    again: formatIntervalLabel(
      scheduleNextReview(item, "again", now).intervalDays,
      units
    ),
    hard: formatIntervalLabel(scheduleNextReview(item, "hard", now).intervalDays, units),
    good: formatIntervalLabel(scheduleNextReview(item, "good", now).intervalDays, units),
    easy: formatIntervalLabel(scheduleNextReview(item, "easy", now).intervalDays, units),
  };
}

export interface StudyQueueItem {
  card: Flashcard;
  reviewItem: ReviewItem;
  direction: StudyDirection;
}

export function buildReviewQueue(params: {
  cards: Flashcard[];
  reviewItems: ReviewItem[];
  direction: StudyDirection;
  mode: "spaced" | "free" | "cram" | "difficult";
  dailyNewLimit: number;
  shuffle?: boolean;
  now?: number;
}): StudyQueueItem[] {
  const now = params.now ?? Date.now();
  const reviewMap = new Map(params.reviewItems.map((r) => [r.id, r]));

  const allPaired: StudyQueueItem[] = params.cards.map((card) => {
    const id = makeReviewItemId(card.id, params.direction);
    const existing =
      reviewMap.get(id) ??
      createInitialReviewItem(card.id, card.deckId, params.direction, now);
    return { card, reviewItem: existing, direction: params.direction };
  });

  let selected: StudyQueueItem[] = [];
  if (params.mode === "free" || params.mode === "cram") {
    selected = allPaired.filter((x) => !x.reviewItem.suspended);
  } else if (params.mode === "difficult") {
    selected = allPaired.filter(
      (x) => !x.reviewItem.suspended && (x.card.bookmarked || x.reviewItem.lapseCount > 0)
    );
  } else {
    // Spaced repetition queue: relearning -> due review -> new (within dailyNewLimit)
    const active = allPaired.filter((x) => !x.reviewItem.suspended);
    const relearning = active.filter(
      (x) =>
        (x.reviewItem.schedulingState === "relearning" ||
          x.reviewItem.schedulingState === "learning") &&
        x.reviewItem.nextReviewAt <= now
    );
    const dueReview = active
      .filter(
        (x) =>
          x.reviewItem.schedulingState === "review" && x.reviewItem.nextReviewAt <= now
      )
      .sort((a, b) => a.reviewItem.nextReviewAt - b.reviewItem.nextReviewAt);
    const newCards = active
      .filter((x) => x.reviewItem.schedulingState === "new")
      .slice(0, Math.max(0, params.dailyNewLimit));

    selected = [...relearning, ...dueReview, ...newCards];
  }

  if (params.shuffle) {
    selected = [...selected];
    for (let i = selected.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [selected[i], selected[j]] = [selected[j], selected[i]];
    }
  }
  return selected;
}
