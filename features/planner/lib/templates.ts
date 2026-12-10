import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { addDays, startOfWeek } from "./dates.ts";
import {
  DEFAULT_CATEGORIES,
  emptyWorkspace,
  newTask,
  newTimeBlock,
  type PlannerTask,
  type PlannerWorkspaceData,
  type TimeBlock,
} from "./model.ts";

export interface PlannerTemplateDef {
  id: string;
  name: string;
  nameId: string;
  description: string;
  descriptionId: string;
  accentColor: string;
  highlights: string[];
  highlightsId: string[];
  build: (anchorDate: string, locale: "en" | "id") => {
    tasks: PlannerTask[];
    blocks: TimeBlock[];
    priorities: string[];
  };
}

export const PLANNER_TEMPLATES: PlannerTemplateDef[] = [
  {
    id: "student",
    name: "Student Planner",
    nameId: "Planner Mahasiswa & Pelajar",
    description: "Class schedule, assignment deadlines, focused study blocks, and exam prep.",
    descriptionId: "Jadwal kuliah, tenggat tugas, sesi belajar fokus, dan persiapan ujian.",
    accentColor: BRAND_COLORS.lilac,
    highlights: ["2 study blocks", "3 academic tasks", "Exam prep routine"],
    highlightsId: ["2 blok belajar", "3 tugas akademik", "Rutinitas persiapan ujian"],
    build: (today, locale) => {
      const id = locale === "id";
      const t1 = newTask({
        title: id ? "Selesaikan ringkasan bab 4" : "Finish Chapter 4 summary",
        dueDate: addDays(today, 2),
        priority: "high",
        categoryId: "study",
        estimatedMinutes: 90,
      });
      const t2 = newTask({
        title: id ? "Kerjakan latihan soal kalkulus" : "Complete calculus problem set",
        dueDate: addDays(today, 3),
        priority: "medium",
        categoryId: "study",
        estimatedMinutes: 60,
      });
      const t3 = newTask({
        title: id ? "Review catatan kuliah minggu ini" : "Review this week's lecture notes",
        dueDate: null,
        priority: "low",
        categoryId: "study",
        estimatedMinutes: 45,
      });
      const b1 = newTimeBlock({
        kind: "task_block",
        taskId: t1.id,
        title: t1.title,
        date: today,
        startMinutes: 9 * 60,
        endMinutes: 10 * 60 + 30,
        categoryId: "study",
      });
      const b2 = newTimeBlock({
        kind: "event",
        title: id ? "Sesi Belajar Fokus" : "Deep Study Session",
        date: addDays(today, 1),
        startMinutes: 14 * 60,
        endMinutes: 16 * 60,
        categoryId: "focus",
        recurrence: { freq: "weekdays", interval: 1, endType: "never" },
      });
      return { tasks: [t1, t2, t3], blocks: [b1, b2], priorities: [t1.id, t2.id] };
    },
  },
  {
    id: "work",
    name: "Work Planner",
    nameId: "Planner Kerja Profesional",
    description: "Deep work mornings, team meetings, admin tasks, and intentional breaks.",
    descriptionId: "Fokus kerja pagi, rapat tim, tugas admin, dan jeda istirahat teratur.",
    accentColor: BRAND_COLORS.orange,
    highlights: ["Deep work block", "Team standup", "3 priority tasks"],
    highlightsId: ["Blok kerja mendalam", "Standup tim", "3 tugas prioritas"],
    build: (today, locale) => {
      const id = locale === "id";
      const t1 = newTask({
        title: id ? "Selesaikan proposal proyek Q2" : "Finalize Q2 project proposal",
        dueDate: addDays(today, 1),
        priority: "urgent",
        categoryId: "work",
        estimatedMinutes: 120,
      });
      const t2 = newTask({
        title: id ? "Tinjau pull request & komentar tim" : "Review team pull requests",
        dueDate: today,
        priority: "high",
        categoryId: "work",
        estimatedMinutes: 45,
      });
      const t3 = newTask({
        title: id ? "Rapikan kotak masuk email" : "Clear email inbox",
        dueDate: null,
        priority: "low",
        categoryId: "work",
        estimatedMinutes: 30,
      });
      const b1 = newTimeBlock({
        kind: "task_block",
        taskId: t1.id,
        title: t1.title,
        date: today,
        startMinutes: 9 * 60,
        endMinutes: 11 * 60,
        categoryId: "focus",
      });
      const b2 = newTimeBlock({
        kind: "event",
        title: id ? "Sinkronisasi Tim Harian" : "Daily Team Standup",
        date: today,
        startMinutes: 11 * 60 + 30,
        endMinutes: 12 * 60,
        categoryId: "meetings",
        recurrence: { freq: "weekdays", interval: 1, endType: "never" },
      });
      return { tasks: [t1, t2, t3], blocks: [b1, b2], priorities: [t1.id, t2.id, t3.id] };
    },
  },
  {
    id: "freelancer",
    name: "Freelancer Planner",
    nameId: "Planner Freelancer",
    description: "Client deliverables, invoice tracking, focus blocks, and personal time.",
    descriptionId: "Deliverable klien, pencatatan faktur, blok fokus, dan waktu pribadi.",
    accentColor: BRAND_COLORS.green,
    highlights: ["Client delivery", "Admin & finance", "Focus blocks"],
    highlightsId: ["Deliverable klien", "Admin & keuangan", "Blok fokus"],
    build: (today, locale) => {
      const id = locale === "id";
      const t1 = newTask({
        title: id ? "Kirim revisi desain ke klien" : "Send design revision to client",
        dueDate: addDays(today, 1),
        priority: "high",
        categoryId: "work",
        estimatedMinutes: 90,
      });
      const t2 = newTask({
        title: id ? "Buat & kirim faktur bulanan" : "Prepare & send monthly invoices",
        dueDate: addDays(today, 4),
        priority: "medium",
        categoryId: "finance",
        estimatedMinutes: 30,
      });
      const b1 = newTimeBlock({
        kind: "task_block",
        taskId: t1.id,
        title: t1.title,
        date: today,
        startMinutes: 10 * 60,
        endMinutes: 11 * 60 + 30,
        categoryId: "work",
      });
      const b2 = newTimeBlock({
        kind: "event",
        title: id ? "Admin & Keuangan Mingguan" : "Weekly Admin & Invoicing",
        date: addDays(today, 2),
        startMinutes: 15 * 60,
        endMinutes: 16 * 60,
        categoryId: "finance",
      });
      return { tasks: [t1, t2], blocks: [b1, b2], priorities: [t1.id, t2.id] };
    },
  },
  {
    id: "creator",
    name: "Content Creator Planner",
    nameId: "Planner Kreator Konten",
    description: "Research, scripting, production blocks, editing, and publishing days.",
    descriptionId: "Riset topik, penulisan naskah, produksi, penyuntingan, dan jadwal tayang.",
    accentColor: BRAND_COLORS.lilac,
    highlights: ["Scripting block", "Filming & editing", "Publish checklist"],
    highlightsId: ["Blok penulisan naskah", "Rekam & sunting", "Daftar periksa tayang"],
    build: (today, locale) => {
      const id = locale === "id";
      const t1 = newTask({
        title: id ? "Riset & outline naskah video" : "Research & outline video script",
        dueDate: today,
        priority: "high",
        categoryId: "work",
        estimatedMinutes: 60,
      });
      const t2 = newTask({
        title: id ? "Rekam & sunting klip utama" : "Record & edit main segment",
        dueDate: addDays(today, 2),
        priority: "medium",
        categoryId: "focus",
        estimatedMinutes: 120,
      });
      const b1 = newTimeBlock({
        kind: "task_block",
        taskId: t1.id,
        title: t1.title,
        date: today,
        startMinutes: 9 * 60,
        endMinutes: 10 * 60,
        categoryId: "work",
      });
      return { tasks: [t1, t2], blocks: [b1], priorities: [t1.id, t2.id] };
    },
  },
  {
    id: "minimal_daily",
    name: "Minimal Daily Planner",
    nameId: "Planner Harian Minimalis",
    description: "Simple structure: top three priorities, one focus block, and space to breathe.",
    descriptionId: "Struktur ringkas: tiga prioritas utama, satu blok fokus, dan ruang bernapas.",
    accentColor: BRAND_COLORS.ink,
    highlights: ["Top 3 structure", "Morning focus", "Zero clutter"],
    highlightsId: ["Struktur 3 prioritas", "Fokus pagi", "Bebas distraksi"],
    build: (today, locale) => {
      const id = locale === "id";
      const t1 = newTask({
        title: id ? "Prioritas #1 hari ini" : "Today's #1 priority",
        dueDate: today,
        priority: "high",
        categoryId: "focus",
        estimatedMinutes: 60,
      });
      const b1 = newTimeBlock({
        kind: "task_block",
        taskId: t1.id,
        title: t1.title,
        date: today,
        startMinutes: 9 * 60,
        endMinutes: 10 * 60,
        categoryId: "focus",
      });
      return { tasks: [t1], blocks: [b1], priorities: [t1.id] };
    },
  },
  {
    id: "balanced",
    name: "Balanced Life Planner",
    nameId: "Planner Hidup Seimbang",
    description: "Harmonizes work, health, family, learning, and personal recharge time.",
    descriptionId: "Menyeimbangkan kerja, kesehatan, keluarga, belajar, dan waktu istirahat.",
    accentColor: BRAND_COLORS.error,
    highlights: ["Morning movement", "Work & learning", "Family dinner"],
    highlightsId: ["Olahraga pagi", "Kerja & belajar", "Makan malam keluarga"],
    build: (today, locale) => {
      const id = locale === "id";
      const t1 = newTask({
        title: id ? "Olahraga 30 menit" : "30-minute morning movement",
        dueDate: today,
        priority: "medium",
        categoryId: "health",
        estimatedMinutes: 30,
      });
      const t2 = newTask({
        title: id ? "Baca buku 20 halaman" : "Read 20 pages",
        dueDate: null,
        priority: "low",
        categoryId: "personal",
        estimatedMinutes: 30,
      });
      const b1 = newTimeBlock({
        kind: "task_block",
        taskId: t1.id,
        title: t1.title,
        date: today,
        startMinutes: 7 * 60 + 30,
        endMinutes: 8 * 60,
        categoryId: "health",
        recurrence: { freq: "daily", interval: 1, endType: "never" },
      });
      const b2 = newTimeBlock({
        kind: "event",
        title: id ? "Makan Malam Keluarga" : "Family Dinner",
        date: today,
        startMinutes: 19 * 60,
        endMinutes: 20 * 60,
        categoryId: "family",
      });
      return { tasks: [t1, t2], blocks: [b1, b2], priorities: [t1.id, t2.id] };
    },
  },
  {
    id: "blank",
    name: "Blank Planner",
    nameId: "Planner Kosong",
    description: "Start with a clean slate and default categories only.",
    descriptionId: "Mulai dari halaman bersih dengan kategori bawaan saja.",
    accentColor: BRAND_COLORS.lime,
    highlights: ["Clean slate", "8 default categories", "100% customizable"],
    highlightsId: ["Halaman bersih", "8 kategori bawaan", "Bebas disesuaikan"],
    build: () => ({ tasks: [], blocks: [], priorities: [] }),
  },
];

/**
 * Builds an explicit, realistic sample planner dataset for Demo Mode.
 * Never mixed silently with real user records.
 */
export function createSampleWorkspace(
  todayStr: string,
  locale: "en" | "id" = "en"
): PlannerWorkspaceData {
  const base = emptyWorkspace();
  const id = locale === "id";
  const wkStart = startOfWeek(todayStr, base.preferences.weekStartsOn);

  const tasks: PlannerTask[] = [
    newTask({
      title: id ? "Rancang arsitektur fitur baru" : "Design new feature architecture",
      description: id
        ? "Susun diagram alur dan kontrak data sebelum implementasi."
        : "Draft data contracts and flow before implementation.",
      dueDate: addDays(todayStr, 1),
      priority: "urgent",
      status: "in_progress",
      categoryId: "work",
      estimatedMinutes: 120,
      subtasks: [
        { id: "sub_1", title: id ? "Tinjau spesifikasi" : "Review specs", done: true },
        { id: "sub_2", title: id ? "Buat skema data" : "Draft data schema", done: false },
      ],
    }),
    newTask({
      title: id ? "Latihan lari sore 5km" : "5km evening run",
      dueDate: todayStr,
      priority: "high",
      status: "todo",
      categoryId: "health",
      estimatedMinutes: 45,
    }),
    newTask({
      title: id ? "Pelajari bab Temporal API" : "Study Temporal API chapter",
      dueDate: addDays(todayStr, 2),
      priority: "medium",
      status: "todo",
      categoryId: "study",
      estimatedMinutes: 60,
    }),
    newTask({
      title: id ? "Bayar tagihan internet bulanan" : "Pay monthly internet bill",
      dueDate: addDays(todayStr, -1), // intentionally overdue sample
      priority: "high",
      status: "todo",
      categoryId: "finance",
      estimatedMinutes: 15,
    }),
    newTask({
      title: id ? "Beli bahan makanan mingguan" : "Buy weekly groceries",
      dueDate: null, // inbox
      priority: "medium",
      status: "todo",
      categoryId: "personal",
      estimatedMinutes: 45,
    }),
    newTask({
      title: id ? "Siapkan presentasi Jumat" : "Prepare Friday presentation",
      dueDate: null, // inbox
      priority: "high",
      status: "todo",
      categoryId: "work",
      estimatedMinutes: 90,
    }),
    newTask({
      title: id ? "Rapikan meja kerja" : "Tidy up desk",
      dueDate: todayStr,
      priority: "low",
      status: "completed",
      categoryId: "personal",
      estimatedMinutes: 20,
    }),
  ];

  const blocks: TimeBlock[] = [
    newTimeBlock({
      kind: "event",
      title: id ? "Rutinitas Pagi" : "Morning Routine",
      date: wkStart,
      startMinutes: 8 * 60,
      endMinutes: 8 * 60 + 45,
      categoryId: "health",
      recurrence: { freq: "weekdays", interval: 1, endType: "never" },
    }),
    newTimeBlock({
      kind: "task_block",
      taskId: tasks[0].id,
      title: tasks[0].title,
      date: todayStr,
      startMinutes: 9 * 60,
      endMinutes: 11 * 60,
      categoryId: "work",
    }),
    newTimeBlock({
      kind: "event",
      title: id ? "Sinkronisasi Tim" : "Team Sync",
      date: todayStr,
      startMinutes: 11 * 60 + 30,
      endMinutes: 12 * 60 + 15,
      categoryId: "meetings",
    }),
    newTimeBlock({
      kind: "task_block",
      taskId: tasks[2].id,
      title: tasks[2].title,
      date: todayStr,
      startMinutes: 14 * 60,
      endMinutes: 15 * 60,
      categoryId: "study",
    }),
    newTimeBlock({
      kind: "task_block",
      taskId: tasks[1].id,
      title: tasks[1].title,
      date: todayStr,
      startMinutes: 17 * 60,
      endMinutes: 17 * 60 + 45,
      categoryId: "health",
    }),
    newTimeBlock({
      kind: "event",
      title: id ? "Makan Malam Keluarga" : "Family Dinner",
      date: addDays(todayStr, 1),
      startMinutes: 19 * 60,
      endMinutes: 20 * 60,
      categoryId: "family",
    }),
  ];

  return {
    ...base,
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    tasks,
    blocks,
    dailyPriorities: {
      [todayStr]: [tasks[0].id, tasks[1].id, tasks[2].id],
    },
    dailyNotes: {
      [todayStr]: {
        date: todayStr,
        content: id
          ? "Fokus selesaikan arsitektur sebelum jam makan siang. Jangan lupa minum air yang cukup."
          : "Focus on finishing architecture before lunch. Remember to stay hydrated.",
        updatedAt: new Date().toISOString(),
      },
    },
  };
}
