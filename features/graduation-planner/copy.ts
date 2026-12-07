import type { Config, Degree, RoadNode } from "./plan.ts";

const messages = {
  title: ["Graduation & Thesis Planner", "Perencana Kelulusan & Skripsi"],
  hero: ["Plan your road to graduation.", "Rencanakan perjalanan menuju kelulusanmu."],
  intro: [
    "Count your remaining credits, choose a semester workload, and plan your thesis.",
    "Hitung sisa SKS, susun strategi semester, dan siapkan skripsimu.",
  ],
  overview: ["Overview", "Ringkasan"],
  roadmap: ["Roadmap", "Roadmap"],
  timeline: ["Timeline", "Timeline"],
  views: ["Planner views", "Tampilan perencana"],
  settings: ["Academic setup", "Pengaturan akademik"],
  degree: ["Academic level", "Jenjang pendidikan"],
  degreeHint: [
    "Adjust the sample credits and workload to your program.",
    "Sesuaikan contoh SKS dengan aturan kampusmu.",
  ],
  degreeError: ["Choose an academic level.", "Pilih jenjang pendidikan."],
  deletePlan: ["Delete plan", "Hapus rencana"],
  deleteTitle: ["Delete this graduation plan?", "Hapus rencana kelulusan ini?"],
  deleteDescription: [
    "This removes your academic settings, dates, notes, and milestone progress from this browser.",
    "Pengaturan akademik, tanggal, catatan, dan progres tahapan akan dihapus dari browser ini.",
  ],
  deleteError: [
    "The browser could not delete the saved plan.",
    "Browser tidak dapat menghapus rencana yang tersimpan.",
  ],
  startPlan: ["Build graduation roadmap", "Buat Roadmap Kelulusan"],
  example: ["Try an example", "Coba Contoh"],
  savePlan: ["Update plan", "Perbarui rencana"],
  advanced: ["Academic rules & schedule", "Aturan akademik & jadwal"],
  credits: ["Credit completion", "Penyelesaian SKS"],
  completed: ["Completed credits", "SKS selesai"],
  total: ["Required credits", "Total SKS wajib"],
  semester: ["Semester", "Semester"],
  limit: ["Credit limit per semester", "Batas SKS per semester"],
  lightLimit: ["Lighter workload per semester", "Beban SKS jalur ringan per semester"],
  startDate: ["Start date", "Tanggal mulai"],
  endDate: ["End date", "Tanggal selesai"],
  academicYear: ["Academic year starts in", "Tahun ajaran mulai pada"],
  term: ["Academic term", "Periode akademik"],
  termOne: ["First term", "Ganjil"],
  termTwo: ["Second term", "Genap"],
  target: ["Target semester for credit completion", "Target semester penyelesaian SKS"],
  defenseTarget: ["Target defense date", "Target tanggal sidang"],
  minimum: [
    "Minimum completed credits for thesis registration",
    "Minimal SKS selesai untuk pendaftaran skripsi",
  ],
  optional: ["Optional", "Opsional"],
  pathway: ["Thesis pathway", "Jalur tugas akhir"],
  traditional: ["Traditional thesis", "Skripsi reguler"],
  journal: ["Journal-based thesis", "Skripsi berbasis jurnal"],
  custom: ["Custom final project", "Tugas akhir kustom"],
  seminarRequired: ["Proposal seminar required", "Seminar proposal wajib"],
  approvalRequired: [
    "Proposal approval required before data collection",
    "Persetujuan proposal wajib sebelum pengumpulan data",
  ],
  acceptanceRequired: [
    "Article acceptance required for academic clearance",
    "Artikel wajib diterima sebelum yudisium",
  ],
  requirements: ["Confirmed university requirements", "Persyaratan kampus terkonfirmasi"],
  requirementsHint: [
    "Add required courses, internships, KKN, or other rules verified with your university.",
    "Tambahkan mata kuliah wajib, magang, KKN, atau aturan lain yang sudah dikonfirmasi ke kampus.",
  ],
  requirementName: ["Requirement name", "Nama persyaratan"],
  gateLabel: ["Required before", "Wajib sebelum"],
  collection: ["Data collection", "Pengumpulan data"],
  registration: ["Thesis registration", "Pendaftaran skripsi"],
  defense: ["Thesis defense", "Sidang skripsi"],
  audit: ["Academic clearance", "Yudisium"],
  addRequirement: ["Add requirement", "Tambah persyaratan"],
  overrides: ["Semester credit limits", "Batas SKS per semester"],
  overridesHint: [
    "Use a limit of 0 for a semester with no coursework.",
    "Gunakan batas 0 untuk semester tanpa perkuliahan.",
  ],
  addOverride: ["Add semester limit", "Tambah batas semester"],
  customTasks: ["Custom milestones", "Tahapan kustom"],
  taskName: ["Milestone name", "Nama tahapan"],
  taskDays: ["Estimated days", "Perkiraan hari"],
  addTask: ["Add milestone", "Tambah tahapan"],
  remove: ["Remove", "Hapus"],
  prerequisites: ["Prerequisites", "Prasyarat"],
  pathwayChange: ["Change thesis pathway?", "Ubah jalur tugas akhir?"],
  pathwayWarning: [
    "Shared milestones keep their history. Steps unique to this pathway are hidden and restored if you switch back.",
    "Riwayat tahapan yang sama tetap tersimpan. Tahapan khusus disembunyikan dan muncul kembali jika kamu kembali ke jalur ini.",
  ],
  removeWarning: ["Remove this item from the plan?", "Hapus item ini dari rencana?"],
  removeDescription: [
    "Its saved progress and any links to it will be removed when you update the plan.",
    "Progres tersimpan dan tautannya akan dihapus saat kamu memperbarui rencana.",
  ],
  creditsError: [
    "Enter whole credits. Completed credits must be between 0 and the required total (1–300).",
    "Masukkan SKS sebagai bilangan bulat. SKS selesai harus antara 0 dan total SKS (1–300).",
  ],
  semesterError: [
    "Enter a semester from 1–40, a valid start date, and an academic year from 1900–2200.",
    "Masukkan semester 1–40, tanggal mulai yang valid, dan tahun ajaran 1900–2200.",
  ],
  limitsError: [
    "Enter a credit limit from 1–40 and a lighter workload within that limit.",
    "Masukkan batas SKS 1–40 dan beban jalur ringan dalam batas tersebut.",
  ],
  targetError: [
    "Choose a target between the current semester and 100 semesters ahead.",
    "Pilih target dari semester saat ini hingga 100 semester ke depan.",
  ],
  minimumError: [
    "Enter a registration minimum between 0 and the required credits.",
    "Masukkan syarat pendaftaran antara 0 dan total SKS wajib.",
  ],
  pathError: ["Choose a thesis pathway.", "Pilih jalur tugas akhir."],
  requirementError: [
    "Enter a name for each requirement. The plan supports up to 40 requirements.",
    "Isi nama setiap persyaratan. Rencana mendukung hingga 40 persyaratan.",
  ],
  overrideError: [
    "Use unique future or current semesters and limits between 0 and your general limit.",
    "Gunakan semester saat ini atau mendatang tanpa duplikat, dan batas antara 0 dan batas umum.",
  ],
  customError: [
    "Enter a name and 1–365 days for each custom milestone. The plan supports up to 60.",
    "Isi nama dan durasi 1–365 hari untuk setiap tahapan. Rencana mendukung hingga 60.",
  ],
  cycleError: [
    "Milestone prerequisites contain a cycle or refer to a missing milestone.",
    "Prasyarat tahapan membentuk siklus atau merujuk ke tahapan yang sudah dihapus.",
  ],
  dateError: [
    "Enter valid dates with the end on or after the start.",
    "Masukkan tanggal yang valid, dengan tanggal selesai pada atau setelah tanggal mulai.",
  ],
  storageError: [
    "Changes are available for this visit. The browser could not save them.",
    "Perubahan tersedia selama kunjungan ini. Browser tidak dapat menyimpannya.",
  ],
  progress: ["Academic progress", "Progres akademik"],
  remaining: ["Credits remaining", "Sisa SKS"],
  estimate: ["Estimated credit completion", "Perkiraan penyelesaian SKS"],
  allCredits: ["Credit total met", "Total SKS terpenuhi"],
  estimateHelp: [
    "Thesis and university milestones have separate dates.",
    "Tahapan skripsi dan kampus memiliki tanggal tersendiri.",
  ],
  next: ["Next step", "Langkah berikutnya"],
  allTasks: [
    "All applicable tasks completed.",
    "Semua tugas yang berlaku telah selesai.",
  ],
  scenarios: ["Choose your semester workload", "Pilih ritme kuliahmu"],
  fast: ["Faster path", "Jalur Lebih Cepat"],
  light: ["Lighter path", "Jalur Lebih Ringan"],
  scenario: ["Credit scenario", "Skenario SKS"],
  tasks: ["Roadmap tasks", "Tugas roadmap"],
  thesis: ["Thesis progress", "Progres skripsi"],
  compareHelp: [
    "Planned credits / credit limit, on the same scale for both paths.",
    "SKS direncanakan / batas SKS, dengan skala yang sama untuk kedua jalur.",
  ],
  targetMet: [
    "Credit target fits this workload.",
    "Target SKS dapat dicapai dengan beban ini.",
  ],
  shortfall: ["credits short at the target semester", "SKS kurang pada semester target"],
  current: ["Current semester", "Semester saat ini"],
  jumpNext: ["Jump to next step", "Ke langkah berikutnya"],
  collapse: ["Collapse semesters", "Ciutkan semester"],
  expand: ["Expand semesters", "Buka semester"],
  incomplete: ["Incomplete only", "Hanya yang belum selesai"],
  list: ["List view", "Tampilan daftar"],
  graph: ["Graph view", "Tampilan peta"],
  fullscreen: ["Fullscreen roadmap", "Roadmap layar penuh"],
  exitFullscreen: ["Exit fullscreen", "Keluar layar penuh"],
  required: ["Required", "Wajib"],
  suggested: ["Suggested sequence", "Urutan saran"],
  parallel: ["Parallel activity", "Aktivitas paralel"],
  none: ["None", "Tidak ada"],
  today: ["Today", "Hari ini"],
  day: ["day", "hari"],
  days: ["days", "hari"],
  details: ["Milestone details", "Detail tahapan"],
  close: ["Close details", "Tutup detail"],
  notes: ["Notes", "Catatan"],
  save: ["Save changes", "Simpan perubahan"],
  saved: ["Changes saved", "Perubahan disimpan"],
  locked: ["Dates locked", "Tanggal dikunci"],
  estimateDates: ["Use estimated dates", "Gunakan perkiraan tanggal"],
  markStarted: ["Mark started", "Tandai dimulai"],
  markDone: ["Mark complete", "Tandai selesai"],
  reset: ["Reset status", "Reset status"],
  completedOn: ["Completed on", "Diselesaikan pada"],
  blocks: ["Blocking requirements", "Persyaratan penghambat"],
  related: ["Related milestones", "Tahapan terkait"],
  affected: ["Affected milestones", "Tahapan terdampak"],
  conflict: ["Scheduling conflict", "Konflik jadwal"],
  conflictHelp: [
    "This activity starts before these activities are scheduled to finish.",
    "Aktivitas ini dimulai sebelum jadwal aktivitas berikut berakhir.",
  ],
  inconsistent: [
    "Completion recorded with unresolved prerequisites.",
    "Penyelesaian tercatat meski prasyarat belum terpenuhi.",
  ],
  confirmHelp: [
    "Confirm this step or date with your university.",
    "Konfirmasikan tahapan atau jadwal ini ke kampus.",
  ],
  approximate: ["Estimated dates", "Perkiraan tanggal"],
  targetMiss: [
    "Estimated defense falls after the target date.",
    "Perkiraan sidang melewati tanggal target.",
  ],
  upcoming: ["Upcoming dates", "Tanggal mendatang"],
  status: ["Status", "Status"],
  start: ["You are here", "Posisimu sekarang"],
  preparationPreview: ["Thesis preparation", "Persiapan skripsi"],
  pathPreview: ["Academic journey preview", "Pratinjau perjalanan akademik"],
  privacy: ["Your plan is saved on this device.", "Rencana tersimpan di perangkat ini."],
} as const;

const statuses = {
  idle: ["Not started", "Belum dimulai"],
  planned: ["Planned", "Direncanakan"],
  started: ["In progress", "Sedang berjalan"],
  done: ["Completed", "Selesai"],
  blocked: ["Blocked", "Terhambat"],
  overdue: ["Overdue", "Terlambat"],
  confirm: ["Needs confirmation", "Perlu konfirmasi"],
} as const;

const milestones: Record<string, readonly [string, string, string, string]> = {
  pathway: [
    "Thesis pathway",
    "Jalur tugas akhir",
    "Choose the pathway your program accepts in Academic setup.",
    "Pilih jalur yang diterima kampus di Pengaturan akademik.",
  ],
  topic: [
    "Explore research topics",
    "Cari topik penelitian",
    "Shortlist questions you can answer with the time, data, and support you have.",
    "Susun daftar pertanyaan yang bisa diteliti dengan waktu, data, dan dukungan yang tersedia.",
  ],
  literature: [
    "Review literature",
    "Tinjau literatur",
    "Collect relevant sources and identify the gap your research could address.",
    "Kumpulkan sumber terkait dan cari celah penelitian yang bisa kamu isi.",
  ],
  supervisor: [
    "Discuss with a supervisor",
    "Diskusi dengan pembimbing",
    "Discuss your topic and scope with a potential supervisor.",
    "Diskusikan topik dan ruang lingkup dengan calon pembimbing.",
  ],
  registration: [
    "Thesis registration",
    "Pendaftaran skripsi",
    "Check the required documents and confirm eligibility with your program.",
    "Periksa dokumen dan konfirmasi kelayakan dengan program studimu.",
  ],
  minimum: [
    "Registration credit minimum",
    "Minimal SKS pendaftaran",
    "Only completed credits count toward this university requirement.",
    "Hanya SKS selesai yang dihitung untuk persyaratan kampus ini.",
  ],
  proposal: [
    "Prepare proposal",
    "Susun proposal",
    "Define your question, methodology, and research schedule.",
    "Tentukan pertanyaan, metode, dan jadwal penelitian.",
  ],
  seminar: [
    "Proposal seminar",
    "Seminar proposal",
    "Present your proposal and record feedback for revisions.",
    "Presentasikan proposal dan catat masukan untuk revisi.",
  ],
  approval: [
    "Proposal approval",
    "Persetujuan proposal",
    "Record approval before beginning data collection.",
    "Catat persetujuan sebelum mulai mengumpulkan data.",
  ],
  preparation: [
    "Prepare research",
    "Siapkan penelitian",
    "Prepare instruments, permissions, and data collection logistics.",
    "Siapkan instrumen, perizinan, dan kebutuhan pengumpulan data.",
  ],
  method: [
    "Plan research methods",
    "Rancang metode penelitian",
    "Document a method that fits the question and the intended journal.",
    "Dokumentasikan metode yang sesuai dengan pertanyaan dan jurnal tujuan.",
  ],
  collection: [
    "Collect data",
    "Kumpulkan data",
    "Collect and organize the evidence needed to answer your question.",
    "Kumpulkan dan kelola data untuk menjawab pertanyaan penelitian.",
  ],
  analysis: [
    "Analyze data",
    "Analisis data",
    "Check the data and record your findings and limitations.",
    "Periksa data lalu catat hasil dan batasan penelitian.",
  ],
  manuscript: [
    "Draft manuscript",
    "Tulis draf artikel",
    "Prepare an article draft for your chosen journal.",
    "Siapkan draf artikel untuk jurnal yang kamu pilih.",
  ],
  writing: [
    "Write thesis",
    "Tulis skripsi",
    "Turn your methods and findings into a draft.",
    "Susun metode dan hasil menjadi draf.",
  ],
  review: [
    "Supervisor review",
    "Review pembimbing",
    "Send the draft for feedback and agree on next steps.",
    "Kirim draf untuk mendapatkan masukan dan sepakati langkah berikutnya.",
  ],
  journal: [
    "Choose a journal",
    "Pilih jurnal",
    "Check the scope and author guidelines of potential journals.",
    "Periksa cakupan dan panduan penulis jurnal tujuan.",
  ],
  submission: [
    "Submit manuscript",
    "Kirim naskah",
    "Submit the draft and confirm receipt.",
    "Kirim draf dan pastikan naskah diterima.",
  ],
  reviewers: [
    "Address reviewer feedback",
    "Tindak lanjuti ulasan",
    "Track reviewer comments and revisions when requested.",
    "Catat masukan peninjau dan revisi saat diminta.",
  ],
  publication: [
    "Article acceptance",
    "Penerimaan artikel",
    "Record the acceptance decision and keep the confirmation.",
    "Catat keputusan penerimaan dan simpan buktinya.",
  ],
  credits: [
    "Credit completion",
    "Penyelesaian SKS",
    "This milestone is calculated from the completed credits in Academic setup.",
    "Tahapan ini dihitung dari SKS selesai di Pengaturan akademik.",
  ],
  defense: [
    "Thesis defense",
    "Sidang skripsi",
    "Confirm eligibility and the official defense date with your university.",
    "Konfirmasikan kelayakan dan tanggal resmi sidang ke kampus.",
  ],
  revisions: [
    "Final revisions",
    "Revisi akhir",
    "Complete the revisions and prepare the final submission.",
    "Selesaikan revisi dan siapkan naskah akhir.",
  ],
  audit: [
    "Academic clearance",
    "Yudisium",
    "Confirm your academic record and clearance schedule with your university.",
    "Konfirmasikan catatan akademik dan jadwal yudisium ke kampus.",
  ],
  practice: [
    "Plan professional practice",
    "Rencanakan praktik profesi",
    "Check placement dates, supervision, and the competencies your program expects.",
    "Periksa jadwal penempatan, pembimbing, dan kompetensi yang diminta program.",
  ],
  portfolio: [
    "Prepare a competency portfolio",
    "Siapkan portofolio kompetensi",
    "Collect the evidence and documentation your program requests for assessment.",
    "Kumpulkan bukti dan dokumentasi yang diminta program untuk asesmen.",
  ],
  ceremony: [
    "Graduation ceremony",
    "Wisuda",
    "Check the official ceremony schedule and registration deadlines.",
    "Periksa jadwal resmi wisuda dan batas pendaftarannya.",
  ],
};

const degreeNames: Record<Degree, readonly [string, string]> = {
  s1: ["S1 · Bachelor's", "S1 · Sarjana"],
  s2: ["S2 · Master's", "S2 · Magister"],
  s3: ["S3 · Doctorate", "S3 · Doktor"],
  profession: ["Professional program", "Profesi"],
};

const finalWork: Record<Degree, readonly [string, string]> = {
  s1: ["thesis", "skripsi"],
  s2: ["master's thesis", "tesis"],
  s3: ["dissertation", "disertasi"],
  profession: ["professional project", "tugas akhir profesi"],
};

export function plannerCopy(locale: "en" | "id", degree: Degree = "s1") {
  const i = locale === "id" ? 1 : 0;
  const degreeLabel = (value: Degree) => degreeNames[value][i];
  const adapt = (text: string) => {
    if (degree === "s1") return text;
    if (degree === "profession" && text === messages.defense[i])
      return i ? "Asesmen akhir profesi" : "Final professional assessment";
    return text.replace(i ? /skripsi/gi : /thesis/gi, (match) => {
      const noun = finalWork[degree][i];
      return match[0] === match[0].toUpperCase()
        ? noun[0].toUpperCase() + noun.slice(1)
        : noun;
    });
  };
  const t = (key: keyof typeof messages) => {
    if (key === "title" && degree === "profession")
      return i ? "Perencana Kelulusan Profesi" : "Professional Graduation Planner";
    if (key === "title" && degree === "s2")
      return i ? "Perencana Kelulusan & Tesis" : "Graduation & Master's Thesis Planner";
    if (key === "title" && degree === "s3")
      return i ? "Perencana Kelulusan & Disertasi" : "Graduation & Dissertation Planner";
    return adapt(messages[key][i]);
  };
  const title = (node: RoadNode, config: Config) => {
    if (node.title) return node.title;
    if (node.id === "pathway") return t(config.pathway);
    if (node.type === "semester") return t("semester") + " " + node.semester;
    if (node.type === "start") return t("start");
    return adapt(milestones[node.id]?.[i] ?? node.id);
  };
  const dateFormat = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeZone: "UTC",
  });
  return {
    t,
    locale,
    degreeLabel,
    title,
    unit: i ? "SKS" : "credits",
    status: (status: keyof typeof statuses) => statuses[status][i],
    description: (node: RoadNode) =>
      milestones[node.id]
        ? adapt(milestones[node.id][i + 2])
        : node.type === "requirement"
          ? t("requirements")
          : undefined,
    date: (date: string) => dateFormat.format(new Date(date + "T00:00:00Z")),
    days: (days: number) => days + " " + t(days === 1 ? "day" : "days"),
    year: (year: number) => year + "/" + (year + 1),
  };
}
export type Copy = ReturnType<typeof plannerCopy>;
