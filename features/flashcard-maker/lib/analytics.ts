import type { FlashcardStoreState, SchedulingState } from "./types.ts";

const MS_PER_DAY = 86_400_000;

export interface LearningProgressSummary {
  totalDecks: number;
  totalCards: number;
  dueToday: number;
  dueTomorrow: number;
  dueNext7Days: number;
  dueNext30Days: number;
  totalReviewsLogged: number;
  recentRecallSuccessRate: number | null;
  stateDistribution: Record<SchedulingState, number>;
  difficultCardCount: number;
  dailyActivityLast14Days: Array<{ dateKey: string; count: number }>;
}

export function computeLearningProgress(
  state: FlashcardStoreState,
  now = Date.now()
): LearningProgressSummary {
  const activeDecks = state.decks.filter((d) => !d.archivedAt);
  const activeDeckIds = new Set(activeDecks.map((d) => d.id));
  const activeCards = state.cards.filter((c) => activeDeckIds.has(c.deckId));
  const reviewMap = new Map(state.reviewItems.map((r) => [r.cardId, r]));

  const dist: Record<SchedulingState, number> = {
    new: 0,
    learning: 0,
    review: 0,
    relearning: 0,
    suspended: 0,
  };

  let dueToday = 0;
  let dueTomorrow = 0;
  let dueNext7Days = 0;
  let dueNext30Days = 0;
  let difficultCardCount = 0;

  for (const card of activeCards) {
    const rev = reviewMap.get(card.id);
    if (!rev) {
      dist.new++;
      continue;
    }
    dist[rev.schedulingState]++;
    if (card.bookmarked || rev.lapseCount > 0) difficultCardCount++;

    if (!rev.suspended && rev.schedulingState !== "new") {
      if (rev.nextReviewAt <= now) dueToday++;
      else if (rev.nextReviewAt <= now + MS_PER_DAY) dueTomorrow++;
      if (rev.nextReviewAt <= now + 7 * MS_PER_DAY) dueNext7Days++;
      if (rev.nextReviewAt <= now + 30 * MS_PER_DAY) dueNext30Days++;
    }
  }

  const recentLogs = state.reviewLogs.slice(-100);
  const successful = recentLogs.filter((l) => l.rating !== "again").length;
  const recentRecallSuccessRate =
    recentLogs.length > 0 ? Math.round((successful / recentLogs.length) * 100) : null;

  const countsByDay = new Map<string, number>();
  for (const log of state.reviewLogs) {
    const key = new Date(log.reviewedAt).toISOString().slice(0, 10);
    countsByDay.set(key, (countsByDay.get(key) ?? 0) + 1);
  }

  const dailyActivityLast14Days: Array<{ dateKey: string; count: number }> = [];
  for (let i = 13; i >= 0; i--) {
    const dt = new Date(now - i * MS_PER_DAY);
    const dateKey = dt.toISOString().slice(0, 10);
    dailyActivityLast14Days.push({ dateKey, count: countsByDay.get(dateKey) ?? 0 });
  }

  return {
    totalDecks: activeDecks.length,
    totalCards: activeCards.length,
    dueToday,
    dueTomorrow,
    dueNext7Days,
    dueNext30Days,
    totalReviewsLogged: state.reviewLogs.length,
    recentRecallSuccessRate,
    stateDistribution: dist,
    difficultCardCount,
    dailyActivityLast14Days,
  };
}
