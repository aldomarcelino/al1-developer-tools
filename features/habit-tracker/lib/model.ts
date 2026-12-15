import { z } from "zod";
import { validDay, validZone } from "./dates.ts";

const day = z.string().refine(validDay);
const identifier = z.string().regex(/^[a-zA-Z0-9-]{1,64}$/);
const name = z.string().trim().min(1).max(70);
const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
const target = z.number().finite().positive().max(100_000_000);
const metric = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("binary") }),
  z.object({ kind: z.literal("avoidance") }),
  z.object({
    kind: z.literal("quantity"),
    target,
    unit: z.string().trim().min(1).max(24),
  }),
  z.object({ kind: z.literal("duration"), target }),
  z.object({
    kind: z.literal("limit"),
    target: target.nonnegative().or(z.literal(0)),
    unit: z.string().trim().min(1).max(24),
  }),
  z.object({ kind: z.literal("frequency") }),
]);
const schedule = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("daily") }),
  z.object({
    kind: z.literal("days"),
    days: z
      .array(z.number().int().min(0).max(6))
      .min(1)
      .max(7)
      .refine((a) => new Set(a).size === a.length),
  }),
  z.object({ kind: z.literal("interval"), interval: z.number().int().min(2).max(365) }),
  z.object({
    kind: z.literal("dates"),
    dates: z
      .array(day)
      .min(1)
      .max(366)
      .refine((a) => new Set(a).size === a.length),
  }),
  z.object({
    kind: z.literal("weekly"),
    target: z.number().int().min(1).max(7),
    weekStart: z.number().int().min(0).max(6),
  }),
  z.object({ kind: z.literal("monthly"), target: z.number().int().min(1).max(31) }),
]);
export const periods = ["morning", "afternoon", "evening", "anytime"] as const;
export const icons = [
  "book",
  "drop",
  "move",
  "focus",
  "heart",
  "code",
  "moon",
  "wallet",
] as const;
export const colors = ["lime", "orange", "lilac", "mint"] as const;
export const categoryIds = [
  "health",
  "fitness",
  "learning",
  "productivity",
  "personal",
  "finance",
  "spiritual",
  "digital",
] as const;

export const planSchema = z
  .object({
    from: day,
    start: day,
    end: day.or(z.literal("")),
    state: z.enum(["active", "paused", "archived"]),
    period: z.enum(periods),
    time: time.or(z.literal("")),
    metric,
    schedule,
  })
  .refine(
    (p) =>
      (!p.end || p.end >= p.start) &&
      (p.metric.kind === "frequency") ===
        (p.schedule.kind === "weekly" || p.schedule.kind === "monthly")
  );

export const habitSchema = z.object({
  id: identifier,
  name,
  description: z.string().max(400),
  icon: z.enum(icons),
  color: z.enum(colors),
  category: z.string().trim().max(70),
  routine: z.string().trim().max(70),
  cue: z.string().max(180),
  reminder: time.or(z.literal("")),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  plans: z
    .array(planSchema)
    .min(1)
    .max(400)
    .refine((a) => a.every((p, i) => i === 0 || a[i - 1].from < p.from)),
});

export const recordSchema = z
  .object({
    status: z.enum(["done", "value", "skipped", "missed", "lapse", "note"]),
    value: z.number().finite().min(0).max(100_000_000).optional(),
    note: z.string().max(500),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .refine((r) => (r.status === "value") === (r.value !== undefined));

const prefs = z.object({
  zone: z.string().max(80).refine(validZone),
  weekStart: z.number().int().min(0).max(6),
  name: z.string().max(70),
  intention: z.string().max(180),
  grouping: z.enum(["time", "category", "routine", "custom"]),
  celebrations: z.boolean(),
  onboarded: z.boolean(),
  dailyReminder: time.or(z.literal("")),
  weeklyReminder: time.or(z.literal("")),
});
const challenge = z.object({
  id: identifier,
  name,
  start: day,
  length: z.number().int().min(1).max(100),
  habits: z.array(identifier).min(1).max(100),
  criteria: z.enum(["any", "all"]),
  reward: z.string().max(160),
});
const vacation = z.object({ from: day, to: day }).refine((r) => r.from <= r.to);
const reflections = z.object({
  worked: z.string().max(500),
  difficult: z.string().max(500),
  adjust: z.string().max(500),
});
const workspaceSchema = z.object({
  version: z.literal(1),
  habits: z.array(habitSchema).max(100),
  prefs,
  records: z.record(identifier, z.record(day, recordSchema)),
  vacations: z.array(vacation).max(100),
  challenges: z.array(challenge).max(100),
  reflections: z.record(
    z
      .string()
      .regex(/^[dw]\d{4}-\d{2}-\d{2}$/)
      .refine((key) => validDay(key.slice(1))),
    reflections
  ),
});

export type Plan = z.infer<typeof planSchema>;
export type Habit = z.infer<typeof habitSchema>;
export type CheckIn = z.infer<typeof recordSchema>;
export type Workspace = z.infer<typeof workspaceSchema>;
export type Challenge = z.infer<typeof challenge>;
export type Reflection = z.infer<typeof reflections>;
export type Records = Workspace["records"][string];

export const emptyWorkspace: Workspace = {
  version: 1,
  habits: [],
  records: {},
  vacations: [],
  challenges: [],
  reflections: {},
  prefs: {
    zone: "",
    weekStart: 1,
    name: "",
    intention: "",
    grouping: "time",
    celebrations: true,
    onboarded: false,
    dailyReminder: "",
    weeklyReminder: "",
  },
};

export function restoreWorkspace(raw: unknown) {
  // Early backups lacked the optional productivity collections.
  const migrated =
    raw && typeof raw === "object" && "version" in raw && raw.version === 0
      ? {
          ...emptyWorkspace,
          ...raw,
          version: 1,
          prefs: {
            ...emptyWorkspace.prefs,
            ...("prefs" in raw && typeof raw.prefs === "object" ? raw.prefs : {}),
          },
        }
      : raw;
  const data = workspaceSchema.parse(migrated);
  const ids = new Set(data.habits.map((h) => h.id));
  const challengeIds = new Set(data.challenges.map((c) => c.id));
  if (
    ids.size !== data.habits.length ||
    challengeIds.size !== data.challenges.length ||
    data.challenges.some(
      (c) =>
        new Set(c.habits).size !== c.habits.length || c.habits.some((id) => !ids.has(id))
    ) ||
    Object.keys(data.records).some((id) => !ids.has(id)) ||
    Object.values(data.records).reduce(
      (total, entries) => total + Object.keys(entries).length,
      0
    ) > 220_000
  )
    throw new Error("Invalid workspace references");
  return data;
}

export function newHabit(date: string): Habit {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    name: "",
    description: "",
    icon: "heart",
    color: "lime",
    category: "personal",
    routine: "",
    cue: "",
    reminder: "",
    createdAt: now,
    updatedAt: now,
    plans: [
      {
        from: date,
        start: date,
        end: "",
        state: "active",
        period: "anytime",
        time: "",
        metric: { kind: "binary" },
        schedule: { kind: "daily" },
      },
    ],
  };
}

export const latestPlan = (habit: Habit) => habit.plans[habit.plans.length - 1];

export function reviseHabit(
  habit: Habit,
  fields: Habit,
  changes: Plan,
  date: string
): Habit {
  const current = latestPlan(habit);
  const changed = { ...changes, from: current.from };
  const effectiveFrom =
    changes.start < current.from && habit.plans.length === 1 ? changes.start : date;
  const plans =
    JSON.stringify(current) === JSON.stringify(changed)
      ? habit.plans
      : [
          ...habit.plans.filter((p) => p.from < effectiveFrom),
          { ...changes, from: effectiveFrom },
        ];
  return {
    ...fields,
    id: habit.id,
    createdAt: habit.createdAt,
    updatedAt: new Date().toISOString(),
    plans,
  };
}
