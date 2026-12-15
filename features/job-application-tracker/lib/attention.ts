import {
  TERMINAL_STAGES,
  type AttentionItem,
  type JobApplication,
  type RecruitmentEvent,
  type UserPreferences,
} from "../types.ts";

export function parseLocalDate(dateStr: string): Date {
  // Handle YYYY-MM-DD as local midnight, full ISO strings as Date
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [y, m, d] = dateStr.split("-").map(Number);
    return new Date(y, m - 1, d, 0, 0, 0, 0);
  }
  return new Date(dateStr);
}

export function diffCalendarDays(from: Date, to: Date): number {
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const end = new Date(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
}

export function computeAttentionItems(
  applications: JobApplication[],
  events: RecruitmentEvent[],
  preferences: UserPreferences,
  now = new Date()
): AttentionItem[] {
  const items: AttentionItem[] = [];
  const activeApps = applications.filter((a) => !a.archived);
  const appMap = new Map(activeApps.map((a) => [a.id, a]));

  // 1. Recruitment events: upcoming interviews, assessment deadlines, offer deadlines
  for (const event of events) {
    if (event.completed) continue;
    const app = appMap.get(event.applicationId);
    if (!app) continue;

    const targetStr = event.deadline || event.dateTime;
    const targetDate = parseLocalDate(targetStr);
    if (Number.isNaN(targetDate.getTime())) continue;

    const daysUntil = diffCalendarDays(now, targetDate);
    const isPastDue = targetDate.getTime() < now.getTime();

    if (event.category === "assessment") {
      if (isPastDue) {
        items.push({
          id: `att_evt_${event.id}`,
          applicationId: app.id,
          companyName: app.companyName,
          jobTitle: app.jobTitle,
          stage: app.stage,
          kind: "overdue-assessment",
          isDeadline: true,
          isOverdue: true,
          dueAt: targetStr,
          eventId: event.id,
          title: event.title,
        });
      } else if (daysUntil <= 7) {
        items.push({
          id: `att_evt_${event.id}`,
          applicationId: app.id,
          companyName: app.companyName,
          jobTitle: app.jobTitle,
          stage: app.stage,
          kind: "assessment-deadline",
          isDeadline: true,
          isOverdue: false,
          dueAt: targetStr,
          eventId: event.id,
          title: event.title,
        });
      }
    } else if (event.category === "interview") {
      if (!isPastDue && daysUntil <= 7) {
        items.push({
          id: `att_evt_${event.id}`,
          applicationId: app.id,
          companyName: app.companyName,
          jobTitle: app.jobTitle,
          stage: app.stage,
          kind: "upcoming-interview",
          isDeadline: true,
          isOverdue: false,
          dueAt: targetStr,
          eventId: event.id,
          title: event.title,
        });
      }
    } else if (event.category === "deadline") {
      if (daysUntil <= 10) {
        items.push({
          id: `att_evt_${event.id}`,
          applicationId: app.id,
          companyName: app.companyName,
          jobTitle: app.jobTitle,
          stage: app.stage,
          kind: "offer-deadline",
          isDeadline: true,
          isOverdue: isPastDue,
          dueAt: targetStr,
          eventId: event.id,
          title: event.title,
        });
      }
    } else if (event.category === "follow-up" && daysUntil <= 2) {
      items.push({
        id: `att_evt_${event.id}`,
        applicationId: app.id,
        companyName: app.companyName,
        jobTitle: app.jobTitle,
        stage: app.stage,
        kind: "follow-up-due",
        isDeadline: false,
        isOverdue: isPastDue,
        dueAt: targetStr,
        eventId: event.id,
        title: event.title,
      });
    }
  }

  // 2. Offer expiration dates on OfferDetails
  for (const app of activeApps) {
    if (
      app.stage === "offer" &&
      app.offer?.expirationDate &&
      app.offer.decision === "pending"
    ) {
      const expDate = parseLocalDate(app.offer.expirationDate);
      if (!Number.isNaN(expDate.getTime())) {
        const daysUntil = diffCalendarDays(now, expDate);
        if (daysUntil <= 10) {
          items.push({
            id: `att_offer_${app.id}`,
            applicationId: app.id,
            companyName: app.companyName,
            jobTitle: app.jobTitle,
            stage: app.stage,
            kind: "offer-deadline",
            isDeadline: true,
            isOverdue: daysUntil < 0,
            dueAt: app.offer.expirationDate,
            title: "Offer response deadline",
          });
        }
      }
    }
  }

  // 3. Explicit nextFollowUpDate & suggested follow-ups (default 7 days after submission)
  for (const app of activeApps) {
    if (
      TERMINAL_STAGES.includes(app.stage) ||
      app.stage === "saved" ||
      app.stage === "offer"
    ) {
      continue;
    }

    if (app.nextFollowUpDate) {
      const followDate = parseLocalDate(app.nextFollowUpDate);
      if (!Number.isNaN(followDate.getTime())) {
        const daysUntil = diffCalendarDays(now, followDate);
        if (daysUntil <= 1) {
          items.push({
            id: `att_fu_explicit_${app.id}`,
            applicationId: app.id,
            companyName: app.companyName,
            jobTitle: app.jobTitle,
            stage: app.stage,
            kind: "follow-up-due",
            isDeadline: false,
            isOverdue: daysUntil < 0,
            dueAt: app.nextFollowUpDate,
            title: "Scheduled follow-up",
          });
          continue;
        }
      }
    }

    if (
      preferences.followUpRemindersEnabled &&
      app.stage === "applied" &&
      app.appliedDate &&
      !app.followUpDismissedAt
    ) {
      const hasUpcomingEvent = events.some(
        (e) =>
          e.applicationId === app.id &&
          !e.completed &&
          parseLocalDate(e.dateTime).getTime() >= now.getTime()
      );
      if (hasUpcomingEvent) continue;

      const applied = parseLocalDate(app.appliedDate);
      if (!Number.isNaN(applied.getTime())) {
        const daysSince = diffCalendarDays(applied, now);
        if (daysSince >= preferences.followUpDays) {
          const suggestedDate = new Date(applied);
          suggestedDate.setDate(suggestedDate.getDate() + preferences.followUpDays);
          items.push({
            id: `att_fu_suggest_${app.id}`,
            applicationId: app.id,
            companyName: app.companyName,
            jobTitle: app.jobTitle,
            stage: app.stage,
            kind: "follow-up-suggested",
            isDeadline: false,
            isOverdue: false,
            dueAt: suggestedDate.toISOString(),
            title: "Follow-up suggested",
            daysSinceApplied: daysSince,
          });
        }
      }
    }
  }

  // Sort: overdue first, then deadlines, then nearest dueAt
  return items.sort((a, b) => {
    if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
    if (a.isDeadline !== b.isDeadline) return a.isDeadline ? -1 : 1;
    return parseLocalDate(a.dueAt).getTime() - parseLocalDate(b.dueAt).getTime();
  });
}

export function getNextActionForApplication(
  application: JobApplication,
  events: RecruitmentEvent[],
  now = new Date()
): RecruitmentEvent | undefined {
  const upcoming = events
    .filter(
      (e) =>
        e.applicationId === application.id &&
        !e.completed &&
        parseLocalDate(e.deadline || e.dateTime).getTime() >=
          now.getTime() - 24 * 60 * 60 * 1000
    )
    .sort(
      (a, b) =>
        parseLocalDate(a.deadline || a.dateTime).getTime() -
        parseLocalDate(b.deadline || b.dateTime).getTime()
    );
  return upcoming[0];
}
