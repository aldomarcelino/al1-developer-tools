import type {
  Course,
  DesignSettings,
  ScheduleDocument,
  ScheduleSettings,
  ScheduleTemplateId,
} from "./types.ts";
import { createStableId, getBrowserTimeZone } from "./time.ts";

export interface ScheduleTemplatePreset {
  id: ScheduleTemplateId;
  name: string;
  tagline: string;
  design: Partial<DesignSettings>;
  palette: string[];
}

export const COURSE_PALETTE: readonly string[] = [
  "#ff861f", // Ramupod Orange
  "#26d88d", // Ramupod Green
  "#eea6f2", // Ramupod Lilac
  "#f6fa70", // Ramupod Lime
  "#38bdf8", // Sky Blue
  "#fb7185", // Coral Rose
  "#a78bfa", // Violet
  "#34d399", // Emerald
  "#fbbf24", // Amber
  "#60a5fa", // Cobalt
];

export const SCHEDULE_TEMPLATES: readonly ScheduleTemplatePreset[] = [
  {
    id: "geometric-pop",
    name: "Geometric Pop",
    tagline: "Bold outlines, color-blocked cards, circular accents",
    palette: ["#ff861f", "#26d88d", "#eea6f2", "#f6fa70", "#38bdf8", "#fb7185"],
    design: {
      templateId: "geometric-pop",
      bgColor: "#ffffff",
      textColor: "#191a15",
      accentColor: "#ff861f",
      fontFamily: "ui",
      borderRadius: 14,
      borderWidth: 2,
      cardSpacing: 6,
      pattern: "dots",
      showShapes: true,
    },
  },
  {
    id: "minimal-grid",
    name: "Minimal Grid",
    tagline: "Hairline rules, crisp whitespace, calm hierarchy",
    palette: ["#e2e8f0", "#cbd5e1", "#dbeafe", "#dcfce7", "#fef3c7", "#fce7f3"],
    design: {
      templateId: "minimal-grid",
      bgColor: "#ffffff",
      textColor: "#191a15",
      accentColor: "#191a15",
      fontFamily: "ui",
      borderRadius: 6,
      borderWidth: 1,
      cardSpacing: 4,
      pattern: "grid",
      showShapes: false,
    },
  },
  {
    id: "bold-editorial",
    name: "Bold Editorial",
    tagline: "Magazine typography, high-contrast ink & warm paper",
    palette: ["#191a15", "#a33b00", "#176c4b", "#1e3a8a", "#701a75", "#854d0e"],
    design: {
      templateId: "bold-editorial",
      bgColor: "#faf8f3",
      textColor: "#191a15",
      accentColor: "#a33b00",
      fontFamily: "serif",
      borderRadius: 0,
      borderWidth: 2,
      cardSpacing: 6,
      pattern: "none",
      showShapes: true,
    },
  },
  {
    id: "soft-pastel",
    name: "Soft Pastel",
    tagline: "Gentle lavender, sage, peach & sky tones",
    palette: ["#fde68a", "#fbcfe8", "#bfdbfe", "#bbf7d0", "#ddd6fe", "#fed7aa"],
    design: {
      templateId: "soft-pastel",
      bgColor: "#fffdf9",
      textColor: "#292524",
      accentColor: "#f472b6",
      fontFamily: "ui",
      borderRadius: 16,
      borderWidth: 1,
      cardSpacing: 8,
      pattern: "dots",
      showShapes: true,
    },
  },
  {
    id: "retro-campus",
    name: "Retro Campus",
    tagline: "Vintage cream, forest green & terracotta",
    palette: ["#c85a32", "#1c4a38", "#d99b26", "#3d5a80", "#8c3b4a", "#4a6b53"],
    design: {
      templateId: "retro-campus",
      bgColor: "#fbf6ec",
      textColor: "#1d241e",
      accentColor: "#c85a32",
      fontFamily: "mono",
      borderRadius: 10,
      borderWidth: 2,
      cardSpacing: 6,
      pattern: "diagonal",
      showShapes: true,
    },
  },
  {
    id: "monochrome",
    name: "Monochrome",
    tagline: "Pure black, white, and crisp ink contrast",
    palette: ["#18181b", "#3f3f46", "#52525b", "#71717a", "#27272a", "#09090b"],
    design: {
      templateId: "monochrome",
      bgColor: "#ffffff",
      textColor: "#09090b",
      accentColor: "#09090b",
      fontFamily: "mono",
      borderRadius: 4,
      borderWidth: 1.5,
      cardSpacing: 5,
      pattern: "none",
      showShapes: false,
    },
  },
  {
    id: "dark-academic",
    name: "Dark Academic",
    tagline: "Obsidian canvas with luminous lime & emerald",
    palette: ["#f6fa70", "#26d88d", "#eea6f2", "#ff861f", "#38bdf8", "#fb7185"],
    design: {
      templateId: "dark-academic",
      bgColor: "#0d0f0e",
      textColor: "#f4f4f5",
      accentColor: "#f6fa70",
      fontFamily: "ui",
      borderRadius: 12,
      borderWidth: 1,
      cardSpacing: 6,
      pattern: "dots",
      showShapes: true,
    },
  },
  {
    id: "color-block",
    name: "Color Block",
    tagline: "Full-bleed saturated tiles with zero borders",
    palette: ["#2563eb", "#16a34a", "#ea580c", "#9333ea", "#db2777", "#0891b2"],
    design: {
      templateId: "color-block",
      bgColor: "#f8fafc",
      textColor: "#0f172a",
      accentColor: "#2563eb",
      fontFamily: "ui",
      borderRadius: 12,
      borderWidth: 0,
      cardSpacing: 6,
      pattern: "none",
      showShapes: false,
    },
  },
  {
    id: "bento-schedule",
    name: "Bento Schedule",
    tagline: "Modular rounded bento cells with soft framing",
    palette: ["#f6fa70", "#62e6aa", "#eea6f2", "#ffa447", "#7dd3fc", "#fda4af"],
    design: {
      templateId: "bento-schedule",
      bgColor: "#f4f4f5",
      textColor: "#191a15",
      accentColor: "#26d88d",
      fontFamily: "ui",
      borderRadius: 18,
      borderWidth: 1,
      cardSpacing: 8,
      pattern: "none",
      showShapes: true,
    },
  },
  {
    id: "clean-professional",
    name: "Clean Professional",
    tagline: "Balanced slate & cobalt layout for faculty or teams",
    palette: ["#3b82f6", "#10b981", "#8b5cf6", "#f59e0b", "#06b6d4", "#6366f1"],
    design: {
      templateId: "clean-professional",
      bgColor: "#ffffff",
      textColor: "#0f172a",
      accentColor: "#3b82f6",
      fontFamily: "ui",
      borderRadius: 10,
      borderWidth: 1,
      cardSpacing: 5,
      pattern: "grid",
      showShapes: false,
    },
  },
];

export function createDefaultSettings(): ScheduleSettings {
  return {
    name: "My Class Schedule",
    studentName: "",
    institution: "",
    academicYear: "2026/2027",
    semester: "Semester 3",
    periodStart: "2026-09-01",
    periodEnd: "2026-12-20",
    timeZone: getBrowserTimeZone(),
    firstDayOfWeek: 1,
    visibleDays: [1, 2, 3, 4, 5],
    startMin: 7 * 60,
    endMin: 18 * 60,
    timeFormat: "24h",
    gridIntervalMin: 30,
    academicMode: "university",
    minBreakMin: 15,
    freeTimeStartMin: 8 * 60,
    freeTimeEndMin: 17 * 60,
  };
}

export function createDefaultDesign(): DesignSettings {
  return {
    templateId: "geometric-pop",
    titleOverride: "",
    subtitle: "",
    bgColor: "#ffffff",
    textColor: "#191a15",
    accentColor: "#ff861f",
    fontFamily: "ui",
    fontSize: "md",
    borderRadius: 14,
    borderWidth: 2,
    cardSpacing: 6,
    density: "comfortable",
    headerAlign: "left",
    pattern: "dots",
    showShapes: true,
    showCode: true,
    showLecturer: true,
    showRoom: true,
    showBuilding: false,
    showCredits: true,
    showType: true,
    showTime: true,
    showStudentName: true,
    showSummary: true,
    showWeekends: false,
  };
}

export function createEmptySchedule(name = "My Class Schedule"): ScheduleDocument {
  return {
    id: createStableId("sched"),
    version: 1,
    updatedAt: Date.now(),
    settings: { ...createDefaultSettings(), name },
    design: createDefaultDesign(),
    courses: [],
    sessions: [],
  };
}

export function createExampleSchedule(): ScheduleDocument {
  const c1: Course = {
    id: "crs-web",
    name: "Pemrograman Web",
    code: "IF204",
    lecturer: "Dr. Rina Kusuma",
    defaultRoom: "Lab R.301",
    building: "Gedung A",
    credits: 3,
    defaultType: "lecture",
    color: "#ff861f",
  };
  const c2: Course = {
    id: "crs-db",
    name: "Basis Data",
    code: "IF202",
    lecturer: "Budi Santoso, M.Kom",
    defaultRoom: "R.204",
    building: "Gedung B",
    credits: 3,
    defaultType: "lecture",
    color: "#26d88d",
  };
  const c3: Course = {
    id: "crs-ai",
    name: "Kecerdasan Buatan",
    code: "IF305",
    lecturer: "Prof. Hendra Wijaya",
    defaultRoom: "Auditorium 2",
    credits: 3,
    defaultType: "seminar",
    color: "#eea6f2",
  };
  const c4: Course = {
    id: "crs-os",
    name: "Sistem Operasi",
    code: "IF208",
    lecturer: "Sari Dewi, M.T",
    defaultRoom: "R.105",
    credits: 3,
    defaultType: "lecture",
    color: "#f6fa70",
  };
  const c5: Course = {
    id: "crs-dblab",
    name: "Praktikum Basis Data",
    code: "IF202P",
    lecturer: "Asisten Lab",
    defaultRoom: "Lab Komputer 1",
    credits: 1,
    defaultType: "lab",
    color: "#38bdf8",
  };

  return {
    id: createStableId("sched"),
    version: 1,
    updatedAt: Date.now(),
    settings: {
      ...createDefaultSettings(),
      name: "Semester 3 - Informatika",
      studentName: "Raka Pratama",
      institution: "Universitas Nusantara",
      semester: "Ganjil 2026/2027",
    },
    design: createDefaultDesign(),
    courses: [c1, c2, c3, c4, c5],
    sessions: [
      { id: "ses-1", courseId: c1.id, day: 1, startMin: 480, endMin: 600 }, // Mon 08:00-10:00
      { id: "ses-2", courseId: c2.id, day: 1, startMin: 630, endMin: 750 }, // Mon 10:30-12:30
      { id: "ses-3", courseId: c3.id, day: 2, startMin: 540, endMin: 690 }, // Tue 09:00-11:30
      { id: "ses-4", courseId: c1.id, day: 3, startMin: 780, endMin: 900, room: "R.402", type: "tutorial" }, // Wed 13:00-15:00
      { id: "ses-5", courseId: c4.id, day: 4, startMin: 480, endMin: 600 }, // Thu 08:00-10:00
      { id: "ses-6", courseId: c5.id, day: 4, startMin: 660, endMin: 780 }, // Thu 11:00-13:00
      { id: "ses-7", courseId: c2.id, day: 5, startMin: 540, endMin: 630 }, // Fri 09:00-10:30
    ],
  };
}
