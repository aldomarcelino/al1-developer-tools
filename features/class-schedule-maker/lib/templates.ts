import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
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
  BRAND_COLORS.orange, // Ramupod Orange
  BRAND_COLORS.green, // Ramupod Green
  BRAND_COLORS.lilac, // Ramupod Lilac
  BRAND_COLORS.lime, // Ramupod Lime
  BRAND_COLORS.lilac, // Sky Blue
  BRAND_COLORS.error, // Coral Rose
  BRAND_COLORS.lilac, // Violet
  BRAND_COLORS.green, // Emerald
  BRAND_COLORS.orange, // Amber
  BRAND_COLORS.lilac, // Cobalt
];

export const SCHEDULE_TEMPLATES: readonly ScheduleTemplatePreset[] = [
  {
    id: "geometric-pop",
    name: "Geometric Pop",
    tagline: "Bold outlines, color-blocked cards, circular accents",
    palette: [
      BRAND_COLORS.orange,
      BRAND_COLORS.green,
      BRAND_COLORS.lilac,
      BRAND_COLORS.lime,
      BRAND_COLORS.lilac,
      BRAND_COLORS.error,
    ],
    design: {
      templateId: "geometric-pop",
      bgColor: BRAND_COLORS.surface,
      textColor: BRAND_COLORS.ink,
      accentColor: BRAND_COLORS.orange,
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
    palette: [
      BRAND_COLORS.lilac,
      BRAND_COLORS.lilac,
      BRAND_COLORS.lilac,
      BRAND_COLORS.green,
      BRAND_COLORS.orange,
      BRAND_COLORS.lilac,
    ],
    design: {
      templateId: "minimal-grid",
      bgColor: BRAND_COLORS.surface,
      textColor: BRAND_COLORS.ink,
      accentColor: BRAND_COLORS.ink,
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
    palette: [
      BRAND_COLORS.ink,
      BRAND_COLORS.orange,
      BRAND_COLORS.success,
      BRAND_COLORS.lilac,
      BRAND_COLORS.lilac,
      BRAND_COLORS.orange,
    ],
    design: {
      templateId: "bold-editorial",
      bgColor: BRAND_COLORS.orange,
      textColor: BRAND_COLORS.ink,
      accentColor: BRAND_COLORS.orange,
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
    palette: [
      BRAND_COLORS.lime,
      BRAND_COLORS.lilac,
      BRAND_COLORS.lilac,
      BRAND_COLORS.green,
      BRAND_COLORS.lilac,
      BRAND_COLORS.orange,
    ],
    design: {
      templateId: "soft-pastel",
      bgColor: BRAND_COLORS.orange,
      textColor: BRAND_COLORS.ink,
      accentColor: BRAND_COLORS.lilac,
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
    palette: [
      BRAND_COLORS.error,
      BRAND_COLORS.success,
      BRAND_COLORS.orange,
      BRAND_COLORS.lilac,
      BRAND_COLORS.error,
      BRAND_COLORS.success,
    ],
    design: {
      templateId: "retro-campus",
      bgColor: BRAND_COLORS.orange,
      textColor: BRAND_COLORS.ink,
      accentColor: BRAND_COLORS.error,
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
    palette: [
      BRAND_COLORS.ink,
      BRAND_COLORS.ink,
      BRAND_COLORS.muted,
      BRAND_COLORS.muted,
      BRAND_COLORS.ink,
      BRAND_COLORS.ink,
    ],
    design: {
      templateId: "monochrome",
      bgColor: BRAND_COLORS.surface,
      textColor: BRAND_COLORS.ink,
      accentColor: BRAND_COLORS.ink,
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
    palette: [
      BRAND_COLORS.lime,
      BRAND_COLORS.green,
      BRAND_COLORS.lilac,
      BRAND_COLORS.orange,
      BRAND_COLORS.lilac,
      BRAND_COLORS.error,
    ],
    design: {
      templateId: "dark-academic",
      bgColor: BRAND_COLORS.ink,
      textColor: BRAND_COLORS.mutedDark,
      accentColor: BRAND_COLORS.lime,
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
    palette: [
      BRAND_COLORS.lilac,
      BRAND_COLORS.success,
      BRAND_COLORS.orange,
      BRAND_COLORS.lilac,
      BRAND_COLORS.lilac,
      BRAND_COLORS.lilac,
    ],
    design: {
      templateId: "color-block",
      bgColor: BRAND_COLORS.lilac,
      textColor: BRAND_COLORS.ink,
      accentColor: BRAND_COLORS.lilac,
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
    palette: [
      BRAND_COLORS.lime,
      BRAND_COLORS.green,
      BRAND_COLORS.lilac,
      BRAND_COLORS.orange,
      BRAND_COLORS.lilac,
      BRAND_COLORS.error,
    ],
    design: {
      templateId: "bento-schedule",
      bgColor: BRAND_COLORS.mutedDark,
      textColor: BRAND_COLORS.ink,
      accentColor: BRAND_COLORS.green,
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
    palette: [
      BRAND_COLORS.lilac,
      BRAND_COLORS.success,
      BRAND_COLORS.lilac,
      BRAND_COLORS.orange,
      BRAND_COLORS.lilac,
      BRAND_COLORS.lilac,
    ],
    design: {
      templateId: "clean-professional",
      bgColor: BRAND_COLORS.surface,
      textColor: BRAND_COLORS.ink,
      accentColor: BRAND_COLORS.lilac,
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
    bgColor: BRAND_COLORS.surface,
    textColor: BRAND_COLORS.ink,
    accentColor: BRAND_COLORS.orange,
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

export function createExampleSchedule(copy?: {
  name: string;
  institution: string;
  semester: string;
  courses: string[];
}): ScheduleDocument {
  const c1: Course = {
    id: "crs-writing",
    name: copy?.courses[0] ?? "Penulisan Akademik",
    code: "UNI101",
    lecturer: "Dr. Rina Kusuma",
    defaultRoom: "R.301",
    building: "Gedung A",
    credits: 3,
    defaultType: "lecture",
    color: BRAND_COLORS.orange,
  };
  const c2: Course = {
    id: "crs-psychology",
    name: copy?.courses[1] ?? "Psikologi Umum",
    code: "PSY102",
    lecturer: "Budi Santoso, M.Kom",
    defaultRoom: "R.204",
    building: "Gedung B",
    credits: 3,
    defaultType: "lecture",
    color: BRAND_COLORS.green,
  };
  const c3: Course = {
    id: "crs-art",
    name: copy?.courses[2] ?? "Seni Rupa",
    code: "ART103",
    lecturer: "Prof. Hendra Wijaya",
    defaultRoom: "Auditorium 2",
    credits: 3,
    defaultType: "seminar",
    color: BRAND_COLORS.lilac,
  };
  const c4: Course = {
    id: "crs-environment",
    name: copy?.courses[3] ?? "Studi Lingkungan",
    code: "ENV104",
    lecturer: "Sari Dewi, M.T",
    defaultRoom: "R.105",
    credits: 3,
    defaultType: "lecture",
    color: BRAND_COLORS.lime,
  };
  const c5: Course = {
    id: "crs-communication",
    name: copy?.courses[4] ?? "Praktik Komunikasi",
    code: "COM105",
    lecturer: "Dewi Lestari, M.I.Kom",
    defaultRoom: "R.105",
    credits: 1,
    defaultType: "workshop",
    color: BRAND_COLORS.lilac,
  };

  return {
    id: createStableId("sched"),
    version: 1,
    updatedAt: Date.now(),
    settings: {
      ...createDefaultSettings(),
      name: copy?.name ?? "Semester 1 · Mata Kuliah Umum",
      studentName: "Raka Pratama",
      institution: copy?.institution ?? "Universitas Nusantara",
      semester: copy?.semester ?? "Ganjil 2026/2027",
    },
    design: createDefaultDesign(),
    courses: [c1, c2, c3, c4, c5],
    sessions: [
      { id: "ses-1", courseId: c1.id, day: 1, startMin: 480, endMin: 600 }, // Mon 08:00-10:00
      { id: "ses-2", courseId: c2.id, day: 1, startMin: 630, endMin: 750 }, // Mon 10:30-12:30
      { id: "ses-3", courseId: c3.id, day: 2, startMin: 540, endMin: 690 }, // Tue 09:00-11:30
      {
        id: "ses-4",
        courseId: c1.id,
        day: 3,
        startMin: 780,
        endMin: 900,
        room: "R.402",
        type: "tutorial",
      }, // Wed 13:00-15:00
      { id: "ses-5", courseId: c4.id, day: 4, startMin: 480, endMin: 600 }, // Thu 08:00-10:00
      { id: "ses-6", courseId: c5.id, day: 4, startMin: 660, endMin: 780 }, // Thu 11:00-13:00
      { id: "ses-7", courseId: c2.id, day: 5, startMin: 540, endMin: 630 }, // Fri 09:00-10:30
    ],
  };
}
