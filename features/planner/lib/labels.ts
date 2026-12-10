import type { Category, Priority, TaskStatus } from "./model.ts";

export type Translate = (en: string, id: string) => string;

export function categoryLabel(cat: Category, locale: "en" | "id"): string {
  if (locale === "id" && cat.nameId) return cat.nameId;
  return cat.name;
}

export function priorityLabel(priority: Priority, t: Translate): string {
  switch (priority) {
    case "urgent":
      return t("Urgent", "Mendesak");
    case "high":
      return t("High", "Tinggi");
    case "medium":
      return t("Medium", "Sedang");
    case "low":
      return t("Low", "Rendah");
    default:
      return t("None", "Tidak ada");
  }
}

export function statusLabel(status: TaskStatus, t: Translate): string {
  switch (status) {
    case "todo":
      return t("To do", "Belum dikerjakan");
    case "in_progress":
      return t("In progress", "Sedang dikerjakan");
    case "completed":
      return t("Completed", "Selesai");
    case "cancelled":
      return t("Cancelled", "Dibatalkan");
  }
}
