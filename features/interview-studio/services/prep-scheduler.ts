import type { InterviewLanguage, InterviewType, PrepTask } from "../types";

export type SchedulePreset = "tomorrow" | "3_days" | "7_days" | "14_days" | "custom";

function addDaysIso(baseDate: string, days: number): string {
  const d = new Date(`${baseDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function generatePrepSchedule(params: {
  preset: SchedulePreset;
  dailyMinutes: number;
  interviewType: InterviewType;
  language: InterviewLanguage;
  startDate?: string;
  customDays?: number;
}): PrepTask[] {
  const totalDays =
    params.preset === "tomorrow"
      ? 1
      : params.preset === "3_days"
        ? 3
        : params.preset === "7_days"
          ? 7
          : params.preset === "14_days"
            ? 14
            : Math.max(1, Math.min(30, params.customDays ?? 5));

  const id = params.language === "id";
  const baseDate = params.startDate || new Date().toISOString().slice(0, 10);

  const highValuePool: Array<
    Omit<PrepTask, "id" | "dayNumber" | "date" | "done" | "skipped">
  > = [
    {
      title: id
        ? "Riset perusahaan & analisis deskripsi pekerjaan"
        : "Research company & analyze job description",
      category: "research",
      estimatedMinutes: 25,
    },
    {
      title: id
        ? "Susun perkenalan diri 60–90 detik (Present–Past–Future)"
        : "Prepare 60–90s self-introduction (Present–Past–Future)",
      category: "answers",
      estimatedMinutes: 20,
    },
    {
      title: id
        ? "Buat 3 cerita pengalaman STAR utama di Story Bank"
        : "Build 3 core STAR personal stories in Story Bank",
      category: "stories",
      estimatedMinutes: 30,
    },
    {
      title: id
        ? "Siapkan 5 jawaban pertanyaan perilaku (behavioral)"
        : "Prepare 5 behavioral answers",
      category: "answers",
      estimatedMinutes: 35,
    },
    {
      title:
        params.interviewType === "technical"
          ? id
            ? "Latih 5 pertanyaan teknis & studi kasus peran"
            : "Practice 5 role-specific technical questions"
          : id
            ? "Latih 5 pertanyaan spesifik sesuai peran"
            : "Practice 5 role-specific questions",
      category: "answers",
      estimatedMinutes: 35,
    },
    {
      title: id
        ? "Siapkan 3–5 pertanyaan untuk ditanyakan ke pewawancara"
        : "Shortlist 3–5 thoughtful questions for the interviewer",
      category: "research",
      estimatedMinutes: 15,
    },
    {
      title: id
        ? "Selesaikan 1 sesi Mock Interview berwaktu"
        : "Complete 1 timed Mock Interview session",
      category: "mock",
      estimatedMinutes: 25,
    },
    {
      title: id
        ? "Tinjau rekaman/catatan & latih ulang area yang masih lemah"
        : "Review mock notes & practice weak areas",
      category: "mock",
      estimatedMinutes: 20,
    },
    {
      title: id
        ? "Selesaikan daftar periksa kesiapan hari H"
        : "Complete final interview-day checklist",
      category: "checklist",
      estimatedMinutes: 10,
    },
  ];

  // If interview is tomorrow, keep only the highest-value tasks so workload is realistic
  const selectedPool =
    totalDays === 1
      ? [
          highValuePool[0],
          highValuePool[1],
          highValuePool[2],
          highValuePool[6],
          highValuePool[8],
        ]
      : highValuePool;

  return selectedPool.map((item, idx) => {
    const dayNumber = Math.min(
      totalDays,
      Math.floor((idx * totalDays) / selectedPool.length) + 1
    );
    return {
      ...item,
      id: `prep-${dayNumber}-${idx + 1}`,
      dayNumber,
      date: addDaysIso(baseDate, dayNumber - 1),
      done: false,
      skipped: false,
    };
  });
}
