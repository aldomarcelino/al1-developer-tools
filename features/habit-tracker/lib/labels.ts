import type { CSSProperties } from "react";
import {
  BookOpen,
  Code2,
  Droplets,
  Footprints,
  Heart,
  Moon,
  Target,
  Wallet,
} from "lucide-react";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Habit, Plan } from "./model.ts";
import type { Status } from "./engine.ts";

export type HabitMessages = Dictionary["habitTracker"];

export const habitIcons = {
  book: BookOpen,
  drop: Droplets,
  move: Footprints,
  focus: Target,
  heart: Heart,
  code: Code2,
  moon: Moon,
  wallet: Wallet,
};

export const statusLabel = (state: Status, dict: Dictionary["habitTracker"]) =>
  dict.statuses[state];

export const categoryLabel = (id: string, dict: Dictionary["habitTracker"]) =>
  (dict.categories as Record<string, string>)[id] ?? id;

export const dayPeriods = (dict: Dictionary["habitTracker"]) => dict.dayPeriods;

export const percentLabel = (value: number | null) =>
  value === null ? "-" : Math.round(value * 100) + "%";

/** Map partial day completion rate (0..1) to GitHub-style green fill intensity and contrast tone. */
export function progressFillProps(rate: number | null | undefined): {
  style: CSSProperties;
  "data-tone"?: "strong";
} {
  const safe = rate && rate > 0 ? Math.min(0.99, rate) : 0.25;
  const pct = Math.round(18 + safe * 72);
  return {
    style: { "--progress-pct": `${pct}%` } as CSSProperties,
    ...(safe >= 0.55 ? { "data-tone": "strong" as const } : {}),
  };
}

export function scheduleLabel(plan: Plan, dict: Dictionary["habitTracker"]) {
  switch (plan.schedule.kind) {
    case "daily":
      return dict.schedules.daily;
    case "days":
      return dict.schedules.days;
    case "dates":
      return dict.schedules.dates;
    case "interval":
      return dict.schedules.interval.replace("{count}", String(plan.schedule.interval));
    case "weekly":
      return dict.schedules.weekly.replace("{count}", String(plan.schedule.target));
    case "monthly":
      return dict.schedules.monthly.replace("{count}", String(plan.schedule.target));
  }
}

export type TemplateMeta = {
  category: string;
  icon: Habit["icon"];
  color: Habit["color"];
  metric?: Plan["metric"];
};

export const templateMeta: TemplateMeta[] = [
  {
    category: "learning",
    icon: "book",
    color: "lilac",
    metric: { kind: "duration", target: 30 },
  },
  {
    category: "learning",
    icon: "book",
    color: "lime",
  },
  {
    category: "learning",
    icon: "book",
    color: "mint",
    metric: { kind: "quantity", target: 10, unit: "pages" },
  },
  {
    category: "learning",
    icon: "code",
    color: "orange",
    metric: { kind: "duration", target: 20 },
  },
  {
    category: "learning",
    icon: "code",
    color: "lilac",
  },
  {
    category: "health",
    icon: "drop",
    color: "mint",
    metric: { kind: "quantity", target: 1, unit: "glass" },
  },
  {
    category: "fitness",
    icon: "move",
    color: "orange",
  },
  {
    category: "fitness",
    icon: "move",
    color: "lime",
  },
  {
    category: "productivity",
    icon: "focus",
    color: "lime",
  },
  {
    category: "personal",
    icon: "book",
    color: "lilac",
  },
  {
    category: "finance",
    icon: "wallet",
    color: "mint",
  },
  {
    category: "spiritual",
    icon: "heart",
    color: "lilac",
  },
  {
    category: "digital",
    icon: "moon",
    color: "orange",
    metric: { kind: "avoidance" },
  },
  {
    category: "digital",
    icon: "moon",
    color: "mint",
  },
];
