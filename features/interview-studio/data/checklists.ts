import type { ChecklistItem, InterviewFormat, InterviewLanguage } from "../types";

interface ChecklistTemplate {
  key: string;
  group: "online" | "onsite" | "general";
  en: string;
  id: string;
}

export const CHECKLIST_TEMPLATES: ChecklistTemplate[] = [
  {
    key: "chk-online-net",
    group: "online",
    en: "Test internet connection stability",
    id: "Uji kestabilan koneksi internet",
  },
  {
    key: "chk-online-av",
    group: "online",
    en: "Check camera framing, lighting, and microphone audio",
    id: "Periksa sudut kamera, pencahayaan, dan kualitas mikrofon",
  },
  {
    key: "chk-online-link",
    group: "online",
    en: "Confirm meeting link and backup contact",
    id: "Pastikan tautan meeting dan kontak cadangan rekruter",
  },
  {
    key: "chk-online-tz",
    group: "online",
    en: "Double-check interview time and timezone",
    id: "Periksa ulang waktu interview dan zona waktunya",
  },
  {
    key: "chk-online-quiet",
    group: "online",
    en: "Prepare a quiet, distraction-free space",
    id: "Siapkan ruangan yang tenang dan bebas gangguan",
  },
  {
    key: "chk-online-apps",
    group: "online",
    en: "Close unnecessary apps and mute notifications",
    id: "Tutup aplikasi yang tidak perlu dan bisukan notifikasi",
  },
  {
    key: "chk-onsite-loc",
    group: "onsite",
    en: "Confirm exact office address and reception instructions",
    id: "Konfirmasi alamat kantor dan instruksi resepsionis",
  },
  {
    key: "chk-onsite-transit",
    group: "onsite",
    en: "Plan transportation route and buffer arrival time",
    id: "Rencanakan rute transportasi dan waktu cadangan tiba",
  },
  {
    key: "chk-onsite-docs",
    group: "onsite",
    en: "Pack printed CV, portfolio, ID, and notebook",
    id: "Siapkan CV cetak, portofolio, identitas, dan buku catatan",
  },
  {
    key: "chk-onsite-dress",
    group: "onsite",
    en: "Confirm dress code expectations and prepare outfit",
    id: "Pastikan aturan berpakaian dan siapkan pakaian rapi",
  },
  {
    key: "chk-onsite-contact",
    group: "onsite",
    en: "Save recruiter phone number for arrival updates",
    id: "Simpan nomor kontak rekruter untuk kabar kedatangan",
  },
  {
    key: "chk-gen-jd",
    group: "general",
    en: "Review job description and key requirements",
    id: "Tinjau ulang deskripsi pekerjaan dan syarat utama",
  },
  {
    key: "chk-gen-intro",
    group: "general",
    en: "Practice concise 60–90s self-introduction",
    id: "Latih perkenalan diri singkat 60–90 detik",
  },
  {
    key: "chk-gen-stories",
    group: "general",
    en: "Review 3–5 authentic STAR personal stories",
    id: "Tinjau 3–5 cerita pengalaman STAR yang autentik",
  },
  {
    key: "chk-gen-research",
    group: "general",
    en: "Review company research and why-this-company notes",
    id: "Baca ulang riset perusahaan dan alasan melamar",
  },
  {
    key: "chk-gen-questions",
    group: "general",
    en: "Finalize 3–5 thoughtful questions to ask the interviewer",
    id: "Siapkan 3–5 pertanyaan berbobot untuk pewawancara",
  },
  {
    key: "chk-gen-salary",
    group: "general",
    en: "Prepare salary range, availability, and notice period",
    id: "Siapkan ekspektasi gaji, ketersediaan, dan notice period",
  },
  {
    key: "chk-gen-mock",
    group: "general",
    en: "Complete at least one timed mock interview session",
    id: "Selesaikan minimal satu sesi simulasi interview berwaktu",
  },
];

export function buildDefaultChecklist(
  format: InterviewFormat,
  language: InterviewLanguage
): ChecklistItem[] {
  return CHECKLIST_TEMPLATES.filter((item) => {
    if (item.group === "general") return true;
    if (format === "onsite") return item.group === "onsite";
    return item.group === "online";
  }).map((item) => ({
    id: item.key,
    group: item.group,
    text: item[language],
    done: false,
  }));
}
