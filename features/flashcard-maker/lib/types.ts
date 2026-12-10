export type CardType = "qa" | "term" | "vocab" | "image" | "cloze" | "code" | "math";

export type StudyDirection = "front-to-back" | "back-to-front";

export type SchedulingState = "new" | "learning" | "review" | "relearning" | "suspended";

export type ReviewRating = "again" | "hard" | "good" | "easy";

export type DeckCoverPattern =
  | "blocks"
  | "circles"
  | "grid"
  | "stripes"
  | "mono"
  | "editorial";

export interface DeckCoverStyle {
  color: string;
  pattern: DeckCoverPattern;
  subjectLabel?: string;
}

export interface Deck {
  id: string;
  title: string;
  description: string;
  subject: string;
  tags: string[];
  coverStyle: DeckCoverStyle;
  defaultStudyDirection: StudyDirection;
  dailyNewLimit: number;
  favorite?: boolean;
  archivedAt?: number;
  lastStudiedAt?: number;
  createdAt: number;
  updatedAt: number;
}

export interface Flashcard {
  id: string;
  deckId: string;
  type: CardType;
  front: string;
  back: string;
  hint?: string;
  explanation?: string;
  example?: string;
  pronunciation?: string;
  acceptedAnswers?: string[];
  frontImageDataUrl?: string;
  backImageDataUrl?: string;
  sourceReference?: string;
  tags: string[];
  bookmarked?: boolean;
  displayOrder: number;
  createdAt: number;
  updatedAt: number;
}

export interface ReviewItem {
  id: string; // `${cardId}::${direction}`
  cardId: string;
  deckId: string;
  direction: StudyDirection;
  schedulingState: SchedulingState;
  algorithmVersion: "sm2-v1";
  lastReviewedAt?: number;
  nextReviewAt: number; // epoch ms
  intervalDays: number; // fractional days for minute steps (e.g. 10m = 10/1440)
  easeFactor: number; // >= 1.3
  reviewCount: number;
  lapseCount: number;
  suspended?: boolean;
}

export interface ReviewLog {
  id: string;
  reviewItemId: string;
  deckId: string;
  rating: ReviewRating;
  reviewedAt: number;
  responseDurationMs?: number;
  previousState: SchedulingState;
  resultingState: SchedulingState;
}

export interface ExamPlan {
  id: string;
  title: string;
  examDate: string; // YYYY-MM-DD
  deckIds: string[];
  dailyMinutesAvailable: number;
  targetNewPerDay: number;
  targetReviewsPerDay: number;
}

export interface UserPreferences {
  dailyNewLimit: number;
  simpleAssessmentMode: boolean; // true = Still learning / Got it, false = Again / Hard / Good / Easy
  keyboardShortcuts: boolean;
  speechRate: number;
}

export interface FlashcardStoreState {
  version: 1;
  decks: Deck[];
  cards: Flashcard[];
  reviewItems: ReviewItem[];
  reviewLogs: ReviewLog[];
  examPlans: ExamPlan[];
  preferences: UserPreferences;
}
