import type { Category, Priority, TaskStatus } from "./model.ts";

import type { Dictionary } from "@/lib/i18n/dictionaries";

export type PlannerMessages = Dictionary["planner"];

export function categoryLabel(cat: Category, locale: "en" | "id"): string {
  if (locale === "id" && cat.nameId) return cat.nameId;
  return cat.name;
}

export function priorityLabel(priority: Priority, t: PlannerMessages): string {
  switch (priority) {
    case "urgent":
      return t.urgent;
    case "high":
      return t.high;
    case "medium":
      return t.medium;
    case "low":
      return t.low;
    default:
      return t.none;
  }
}

export function statusLabel(status: TaskStatus, t: PlannerMessages): string {
  switch (status) {
    case "todo":
      return t.toDo;
    case "in_progress":
      return t.inProgress;
    case "completed":
      return t.completed;
    case "cancelled":
      return t.cancelled;
  }
}
