import type { Locale } from "@/lib/i18n/config";
import type {
  ApplicationPriority,
  ApplicationSource,
  ApplicationStage,
  EmploymentType,
  OfferDecision,
  RecruitmentEventType,
  SalaryPeriod,
  WorkArrangement,
} from "./types";

export interface TrackerCopy {
  title: string;
  headline: string;
  description: string;
  addApplication: string;
  importExport: string;
  settings: string;
  demoBanner: string;
  exitDemo: string;
  keepDemo: string;
  storageWarning: string;
  localPrivacyNote: string;
  undo: string;
  stageMovedToast: string;
  stats: {
    total: string;
    active: string;
    interviews: string;
    offers: string;
    attention: string;
    clearFilter: string;
  };
  views: {
    board: string;
    list: string;
    calendar: string;
    insights: string;
  };
  stages: Record<ApplicationStage, string>;
  employmentTypes: Record<EmploymentType, string>;
  workArrangements: Record<WorkArrangement, string>;
  priorities: Record<ApplicationPriority, string>;
  sources: Record<ApplicationSource, string>;
  salaryPeriods: Record<SalaryPeriod, string>;
  offerDecisions: Record<OfferDecision, string>;
  eventTypes: Record<RecruitmentEventType, string>;
  upcoming: {
    title: string;
    empty: string;
    interview: string;
    assessmentDeadline: string;
    overdueAssessment: string;
    offerDeadline: string;
    followUpDue: string;
    followUpSuggested: string;
    daysAgo: string;
    markDone: string;
    snooze7d: string;
    dismiss: string;
    openApp: string;
    deadlineBadge: string;
    suggestionBadge: string;
    overdueBadge: string;
  };
  filters: {
    searchPlaceholder: string;
    allStages: string;
    allSources: string;
    allPriorities: string;
    allArrangements: string;
    attentionOnly: string;
    showArchived: string;
    hideTerminal: string;
    reset: string;
    activeCount: string;
  };
  board: {
    addToStage: string;
    collapseStage: string;
    expandStage: string;
    emptyColumn: string;
    moveToStage: string;
    appliedAgo: string;
    today: string;
    dayAgo: string;
    daysAgo: string;
    inStage: string;
    nextEvent: string;
    overdue: string;
    edit: string;
    duplicate: string;
    archive: string;
    unarchive: string;
    delete: string;
  };
  list: {
    columns: {
      company: string;
      position: string;
      stage: string;
      appliedDate: string;
      nextAction: string;
      salary: string;
      priority: string;
      updatedAt: string;
    };
    selectedCount: string;
    bulkMove: string;
    bulkArchive: string;
    bulkUnarchive: string;
    configureColumns: string;
    noResults: string;
  };
  calendar: {
    monthView: string;
    agendaView: string;
    prevMonth: string;
    nextMonth: string;
    today: string;
    addEvent: string;
    exportAllIcs: string;
    exportEventIcs: string;
    noEvents: string;
    noEventsDesc: string;
    completed: string;
  };
  insights: {
    weeklyGoalTitle: string;
    weeklyGoalProgress: string;
    weeklyGoalOff: string;
    activityTitle: string;
    thisWeek: string;
    thisMonth: string;
    avgPerWeek: string;
    funnelTitle: string;
    funnelSubtitle: string;
    funnelSubmitted: string;
    conversionsTitle: string;
    responseRate: string;
    interviewRate: string;
    offerRate: string;
    rejectionRate: string;
    avgFirstResponse: string;
    daysUnit: string;
    noDataYet: string;
    basedOnApps: string;
    sourceTitle: string;
    sourceVolume: string;
    sourceInterviews: string;
    sourceOffers: string;
    lowSampleNote: string;
    insufficientTitle: string;
    insufficientDesc: string;
  };
  form: {
    quickAddTitle: string;
    editTitle: string;
    companyName: string;
    companyPlaceholder: string;
    jobTitle: string;
    jobTitlePlaceholder: string;
    stage: string;
    jobUrl: string;
    appliedDate: string;
    moreDetails: string;
    lessDetails: string;
    companyWebsite: string;
    jobDescription: string;
    employmentType: string;
    workArrangement: string;
    location: string;
    expectedSalary: string;
    offeredSalary: string;
    currency: string;
    salaryPeriod: string;
    source: string;
    priority: string;
    recruiterName: string;
    recruiterContact: string;
    nextFollowUpDate: string;
    tags: string;
    tagsPlaceholder: string;
    resumeRef: string;
    portfolioLinks: string;
    notes: string;
    requiredError: string;
    save: string;
    create: string;
    cancel: string;
  };
  detail: {
    overview: string;
    timeline: string;
    events: string;
    checklist: string;
    notes: string;
    offer: string;
    addManualEvent: string;
    eventTitle: string;
    eventType: string;
    dateTime: string;
    deadline: string;
    locationOrUrl: string;
    interviewer: string;
    prepNotes: string;
    outcome: string;
    markCompleted: string;
    addScheduleEvent: string;
    addTaskPlaceholder: string;
    addStarterTasks: string;
    starterTasks: readonly string[];
    notesPlaceholder: string;
    offerAmount: string;
    offerBenefits: string;
    offerStartDate: string;
    offerExpiration: string;
    offerNegotiation: string;
    offerDecision: string;
    offerCelebration: string;
    deleteConfirmTitle: string;
    deleteConfirmDesc: string;
    deleteConfirmBtn: string;
    openUrl: string;
    close: string;
  };
  dataModal: {
    title: string;
    jsonExport: string;
    jsonExportDesc: string;
    jsonRestore: string;
    jsonRestoreDesc: string;
    replaceAll: string;
    mergeNew: string;
    csvExport: string;
    csvExportDesc: string;
    csvImport: string;
    csvImportDesc: string;
    csvMappingTitle: string;
    csvSkipDuplicates: string;
    csvValidRows: string;
    csvDuplicateRows: string;
    csvErrorRows: string;
    csvImportConfirm: string;
    clearAll: string;
    clearAllDesc: string;
    clearConfirmTitle: string;
    clearConfirmDesc: string;
    clearConfirmBtn: string;
    importSuccess: string;
    importError: string;
  };
  settingsModal: {
    title: string;
    followUpEnabled: string;
    followUpDays: string;
    weeklyGoalEnabled: string;
    weeklyGoalTarget: string;
    save: string;
  };
  empty: {
    headline: string;
    description: string;
    addFirst: string;
    exploreSample: string;
    noMatchesTitle: string;
    noMatchesDesc: string;
    noArchivedTitle: string;
    noArchivedDesc: string;
  };
}

const en: TrackerCopy = {
  title: "Job Application Tracker",
  headline: "Your next chapter starts here.",
  description:
    "Organize your applications, prepare for interviews, and take control of your job search.",
  addApplication: "Add application",
  importExport: "Import / Export",
  settings: "Settings",
  demoBanner:
    "Demo mode active — exploring with sample applications. Your own records are not mixed.",
  exitDemo: "Exit demo & clear",
  keepDemo: "Keep as my tracker",
  storageWarning:
    "Browser storage is restricted. Changes may not persist after closing this tab — export a JSON backup.",
  localPrivacyNote:
    "Stored privately in this browser. Clearing browser data removes local records, so export a JSON backup periodically.",
  undo: "Undo",
  stageMovedToast: "Moved {company} to {stage}",
  stats: {
    total: "Total",
    active: "Active",
    interviews: "Interviews",
    offers: "Offers",
    attention: "Needs attention",
    clearFilter: "Showing filtered view",
  },
  views: {
    board: "Board",
    list: "List",
    calendar: "Calendar",
    insights: "Insights",
  },
  stages: {
    saved: "Saved",
    applied: "Applied",
    screening: "Screening",
    assessment: "Assessment",
    interview: "Interview",
    offer: "Offer",
    rejected: "Rejected",
    withdrawn: "Withdrawn",
  },
  employmentTypes: {
    "full-time": "Full-time",
    internship: "Internship",
    "part-time": "Part-time",
    contract: "Contract",
    freelance: "Freelance",
  },
  workArrangements: {
    remote: "Remote",
    hybrid: "Hybrid",
    "on-site": "On-site",
  },
  priorities: {
    high: "High",
    medium: "Medium",
    low: "Low",
  },
  sources: {
    linkedin: "LinkedIn",
    jobstreet: "JobStreet",
    glints: "Glints",
    kalibrr: "Kalibrr",
    "company-website": "Company website",
    referral: "Referral",
    other: "Other",
  },
  salaryPeriods: {
    monthly: "Monthly",
    yearly: "Yearly",
    hourly: "Hourly",
    project: "Project",
  },
  offerDecisions: {
    pending: "Pending decision",
    accepted: "Accepted",
    declined: "Declined",
  },
  eventTypes: {
    "hr-screening": "HR Screening",
    "technical-interview": "Technical Interview",
    "live-coding": "Live Coding",
    "hiring-manager": "Hiring Manager",
    "final-interview": "Final Interview",
    "take-home": "Take-home Assignment",
    "coding-test": "Coding Test",
    "aptitude-test": "Aptitude Test",
    "case-study": "Case Study",
    "follow-up": "Follow-up",
    "offer-deadline": "Offer Deadline",
    other: "Other",
  },
  upcoming: {
    title: "Upcoming & Needs Attention",
    empty: "You are all caught up — no upcoming deadlines or overdue follow-ups.",
    interview: "Interview",
    assessmentDeadline: "Assessment deadline",
    overdueAssessment: "Overdue assessment",
    offerDeadline: "Offer deadline",
    followUpDue: "Follow-up due",
    followUpSuggested: "Follow-up suggested",
    daysAgo: "{days}d since applied",
    markDone: "Done",
    snooze7d: "+7d",
    dismiss: "Dismiss",
    openApp: "Open",
    deadlineBadge: "Deadline",
    suggestionBadge: "Suggested",
    overdueBadge: "Overdue",
  },
  filters: {
    searchPlaceholder: "Search company, role, tags, location, or notes...",
    allStages: "All stages",
    allSources: "All sources",
    allPriorities: "All priorities",
    allArrangements: "All arrangements",
    attentionOnly: "Needs attention",
    showArchived: "Archived",
    hideTerminal: "Hide rejected & withdrawn",
    reset: "Reset filters",
    activeCount: "{count} active",
  },
  board: {
    addToStage: "Add",
    collapseStage: "Collapse stage",
    expandStage: "Expand stage",
    emptyColumn: "No applications here",
    moveToStage: "Move to stage",
    appliedAgo: "Applied",
    today: "today",
    dayAgo: "1d ago",
    daysAgo: "{days}d ago",
    inStage: "{days}d in stage",
    nextEvent: "Next",
    overdue: "Overdue",
    edit: "Edit",
    duplicate: "Duplicate",
    archive: "Archive",
    unarchive: "Unarchive",
    delete: "Delete",
  },
  list: {
    columns: {
      company: "Company",
      position: "Position",
      stage: "Stage",
      appliedDate: "Applied",
      nextAction: "Next action",
      salary: "Salary",
      priority: "Priority",
      updatedAt: "Updated",
    },
    selectedCount: "{count} selected",
    bulkMove: "Move selected to...",
    bulkArchive: "Archive",
    bulkUnarchive: "Unarchive",
    configureColumns: "Columns",
    noResults: "No applications match the current filters.",
  },
  calendar: {
    monthView: "Month",
    agendaView: "Agenda",
    prevMonth: "Previous month",
    nextMonth: "Next month",
    today: "Today",
    addEvent: "Add event",
    exportAllIcs: "Export .ics",
    exportEventIcs: "Add to calendar (.ics)",
    noEvents: "No scheduled events yet",
    noEventsDesc: "Schedule interviews, assessment deadlines, or follow-ups from any application or click Add event.",
    completed: "Completed",
  },
  insights: {
    weeklyGoalTitle: "Weekly Application Goal",
    weeklyGoalProgress: "{current} of {target} applications this week",
    weeklyGoalOff: "Weekly goal is paused. Enable it in Settings.",
    activityTitle: "Application Activity",
    thisWeek: "This week",
    thisMonth: "This month",
    avgPerWeek: "Avg / active week",
    funnelTitle: "Recruitment Funnel",
    funnelSubtitle: "Unique submitted applications that reached each milestone based on recorded history.",
    funnelSubmitted: "Submitted",
    conversionsTitle: "Conversion Metrics",
    responseRate: "Response rate",
    interviewRate: "Interview rate",
    offerRate: "Offer rate",
    rejectionRate: "Rejection rate",
    avgFirstResponse: "Avg. time to first response",
    daysUnit: "{days} days",
    noDataYet: "—",
    basedOnApps: "Based on {count} submitted applications",
    sourceTitle: "Source Performance",
    sourceVolume: "Submitted",
    sourceInterviews: "Interviews",
    sourceOffers: "Offers",
    lowSampleNote: "Small sample (< 5): interpret cautiously",
    insufficientTitle: "Not enough submitted applications yet",
    insufficientDesc: "Submit or log at least one application to unlock funnel and conversion insights.",
  },
  form: {
    quickAddTitle: "Add application",
    editTitle: "Edit application",
    companyName: "Company name",
    companyPlaceholder: "e.g. GoTo Financial",
    jobTitle: "Job title",
    jobTitlePlaceholder: "e.g. Frontend Engineer",
    stage: "Current stage",
    jobUrl: "Job listing URL",
    appliedDate: "Applied date",
    moreDetails: "More details (salary, recruiter, tags, notes)",
    lessDetails: "Hide extra details",
    companyWebsite: "Company website",
    jobDescription: "Job description",
    employmentType: "Employment type",
    workArrangement: "Work arrangement",
    location: "Location",
    expectedSalary: "Expected salary",
    offeredSalary: "Offered salary",
    currency: "Currency",
    salaryPeriod: "Salary period",
    source: "Application source",
    priority: "Priority",
    recruiterName: "Recruiter name",
    recruiterContact: "Recruiter contact (email / LinkedIn)",
    nextFollowUpDate: "Next follow-up date",
    tags: "Tags (comma separated)",
    tagsPlaceholder: "React, TypeScript, Fintech",
    resumeRef: "Resume version / reference",
    portfolioLinks: "Portfolio / supporting links (comma separated)",
    notes: "Notes",
    requiredError: "Company name and job title are required.",
    save: "Save changes",
    create: "Add application",
    cancel: "Cancel",
  },
  detail: {
    overview: "Overview",
    timeline: "Timeline",
    events: "Interviews & Tests",
    checklist: "Prep Checklist",
    notes: "Notes",
    offer: "Offer",
    addManualEvent: "Add timeline entry",
    eventTitle: "Event title",
    eventType: "Type",
    dateTime: "Date & time",
    deadline: "Deadline (optional)",
    locationOrUrl: "Meeting URL or location",
    interviewer: "Interviewer(s)",
    prepNotes: "Preparation notes",
    outcome: "Outcome / feedback",
    markCompleted: "Completed",
    addScheduleEvent: "Schedule interview / test",
    addTaskPlaceholder: "Add a preparation task...",
    addStarterTasks: "Add starter checklist",
    starterTasks: [
      "Research the company and recent news",
      "Review the job description requirements",
      "Prepare a concise self-introduction",
      "Practice technical or role-specific questions",
      "Prepare 3 thoughtful questions for the interviewer",
    ],
    notesPlaceholder:
      "Record interview feedback, recruiter conversations, salary notes, or personal impressions...",
    offerAmount: "Offered compensation",
    offerBenefits: "Benefits & perks",
    offerStartDate: "Target start date",
    offerExpiration: "Offer expiration date",
    offerNegotiation: "Negotiation notes",
    offerDecision: "Decision",
    offerCelebration: "Congratulations on reaching the Offer stage!",
    deleteConfirmTitle: "Delete application?",
    deleteConfirmDesc: "This permanently removes {company} — {role} and its timeline, events, and tasks.",
    deleteConfirmBtn: "Delete application",
    openUrl: "Open listing",
    close: "Close",
  },
  dataModal: {
    title: "Import, Export & Backup",
    jsonExport: "Export JSON backup",
    jsonExportDesc: "Download all applications, timelines, scheduled events, checklists, and settings.",
    jsonRestore: "Restore JSON backup",
    jsonRestoreDesc: "Restore from a previous Ramupod Job Application Tracker backup file.",
    replaceAll: "Replace current data",
    mergeNew: "Merge new records",
    csvExport: "Export CSV",
    csvExportDesc: "Download applications as a spreadsheet-ready CSV file.",
    csvImport: "Import CSV",
    csvImportDesc: "Upload a CSV file, map columns, preview rows, and skip duplicates.",
    csvMappingTitle: "Map CSV columns",
    csvSkipDuplicates: "Skip duplicate company + role rows",
    csvValidRows: "{count} ready",
    csvDuplicateRows: "{count} duplicates",
    csvErrorRows: "{count} invalid",
    csvImportConfirm: "Import {count} applications",
    clearAll: "Clear all data",
    clearAllDesc: "Remove all applications, events, and history from this browser.",
    clearConfirmTitle: "Clear all tracker data?",
    clearConfirmDesc: "This deletes every application, interview, and note stored in this browser. Export a JSON backup first if you want to keep a copy.",
    clearConfirmBtn: "Clear everything",
    importSuccess: "Data imported successfully.",
    importError: "Import failed. Please check the file format.",
  },
  settingsModal: {
    title: "Workspace Settings",
    followUpEnabled: "Suggest follow-ups for applications without a response",
    followUpDays: "Suggest follow-up after (days)",
    weeklyGoalEnabled: "Enable weekly application goal",
    weeklyGoalTarget: "Weekly target (applications)",
    save: "Save settings",
  },
  empty: {
    headline: "Every career starts somewhere.",
    description: "Add your first application and start organizing your next opportunity.",
    addFirst: "Add your first application",
    exploreSample: "Explore with sample data",
    noMatchesTitle: "No matching applications",
    noMatchesDesc: "Try adjusting your search query or clearing active filters.",
    noArchivedTitle: "No archived applications",
    noArchivedDesc: "Archived applications will appear here for reference.",
  },
};

const id: TrackerCopy = {
  title: "Tracker Lamaran Kerja",
  headline: "Langkah karier berikutnya dimulai di sini.",
  description:
    "Atur semua lamaran kerja, persiapkan interview, dan pantau progres pencarian kerja Anda.",
  addApplication: "Tambah lamaran",
  importExport: "Impor / Ekspor",
  settings: "Pengaturan",
  demoBanner:
    "Mode contoh aktif — menampilkan data lamaran simulasi. Data pribadi Anda tidak tercampur.",
  exitDemo: "Keluar & bersihkan",
  keepDemo: "Simpan sebagai tracker saya",
  storageWarning:
    "Penyimpanan browser terbatas. Perubahan mungkin tidak tersimpan — ekspor cadangan JSON.",
  localPrivacyNote:
    "Disimpan secara privat di browser ini. Membersihkan data browser akan menghapus data lokal, jadi ekspor cadangan JSON secara berkala.",
  undo: "Urungkan",
  stageMovedToast: "{company} dipindahkan ke {stage}",
  stats: {
    total: "Total",
    active: "Aktif",
    interviews: "Interview",
    offers: "Offer",
    attention: "Perlu perhatian",
    clearFilter: "Menampilkan hasil filter",
  },
  views: {
    board: "Papan",
    list: "Daftar",
    calendar: "Kalender",
    insights: "Analitik",
  },
  stages: {
    saved: "Disimpan",
    applied: "Dilamar",
    screening: "Screening",
    assessment: "Tes / Asesmen",
    interview: "Interview",
    offer: "Offer",
    rejected: "Ditolak",
    withdrawn: "Dibatalkan",
  },
  employmentTypes: {
    "full-time": "Penuh waktu",
    internship: "Magang",
    "part-time": "Paruh waktu",
    contract: "Kontrak",
    freelance: "Lepas",
  },
  workArrangements: {
    remote: "Remote",
    hybrid: "Hybrid",
    "on-site": "On-site",
  },
  priorities: {
    high: "Tinggi",
    medium: "Sedang",
    low: "Rendah",
  },
  sources: {
    linkedin: "LinkedIn",
    jobstreet: "JobStreet",
    glints: "Glints",
    kalibrr: "Kalibrr",
    "company-website": "Situs perusahaan",
    referral: "Referral",
    other: "Lainnya",
  },
  salaryPeriods: {
    monthly: "Bulanan",
    yearly: "Tahunan",
    hourly: "Per jam",
    project: "Per proyek",
  },
  offerDecisions: {
    pending: "Menunggu keputusan",
    accepted: "Diterima",
    declined: "Ditolak",
  },
  eventTypes: {
    "hr-screening": "Screening HR",
    "technical-interview": "Interview Teknis",
    "live-coding": "Live Coding",
    "hiring-manager": "Hiring Manager",
    "final-interview": "Interview Akhir",
    "take-home": "Tugas Take-home",
    "coding-test": "Tes Coding",
    "aptitude-test": "Psikotes / Bakat",
    "case-study": "Studi Kasus",
    "follow-up": "Follow-up",
    "offer-deadline": "Batas Waktu Offer",
    other: "Lainnya",
  },
  upcoming: {
    title: "Jadwal Terdekat & Perlu Perhatian",
    empty: "Semua terkendali — belum ada tenggat terdekat atau follow-up yang terlewat.",
    interview: "Interview",
    assessmentDeadline: "Tenggat tes",
    overdueAssessment: "Tes melewati tenggat",
    offerDeadline: "Batas waktu offer",
    followUpDue: "Waktunya follow-up",
    followUpSuggested: "Saran follow-up",
    daysAgo: "{days}h sejak melamar",
    markDone: "Selesai",
    snooze7d: "+7h",
    dismiss: "Abaikan",
    openApp: "Buka",
    deadlineBadge: "Tenggat",
    suggestionBadge: "Saran",
    overdueBadge: "Terlewat",
  },
  filters: {
    searchPlaceholder: "Cari perusahaan, posisi, tag, lokasi, atau catatan...",
    allStages: "Semua tahap",
    allSources: "Semua sumber",
    allPriorities: "Semua prioritas",
    allArrangements: "Semua sistem kerja",
    attentionOnly: "Perlu perhatian",
    showArchived: "Diarsipkan",
    hideTerminal: "Sembunyikan ditolak & dibatalkan",
    reset: "Reset filter",
    activeCount: "{count} aktif",
  },
  board: {
    addToStage: "Tambah",
    collapseStage: "Lipat kolom",
    expandStage: "Buka kolom",
    emptyColumn: "Belum ada lamaran",
    moveToStage: "Pindah tahap",
    appliedAgo: "Dilamar",
    today: "hari ini",
    dayAgo: "1h lalu",
    daysAgo: "{days}h lalu",
    inStage: "{days}h di tahap ini",
    nextEvent: "Berikutnya",
    overdue: "Terlewat",
    edit: "Edit",
    duplicate: "Duplikat",
    archive: "Arsipkan",
    unarchive: "Batalkan arsip",
    delete: "Hapus",
  },
  list: {
    columns: {
      company: "Perusahaan",
      position: "Posisi",
      stage: "Tahap",
      appliedDate: "Tgl Melamar",
      nextAction: "Aksi berikutnya",
      salary: "Gaji",
      priority: "Prioritas",
      updatedAt: "Diperbarui",
    },
    selectedCount: "{count} dipilih",
    bulkMove: "Pindahkan pilihan ke...",
    bulkArchive: "Arsipkan",
    bulkUnarchive: "Pulihkan",
    configureColumns: "Kolom",
    noResults: "Tidak ada lamaran yang cocok dengan filter saat ini.",
  },
  calendar: {
    monthView: "Bulan",
    agendaView: "Agenda",
    prevMonth: "Bulan sebelumnya",
    nextMonth: "Bulan berikutnya",
    today: "Hari ini",
    addEvent: "Tambah jadwal",
    exportAllIcs: "Ekspor .ics",
    exportEventIcs: "Tambah ke kalender (.ics)",
    noEvents: "Belum ada jadwal rekrutmen",
    noEventsDesc: "Jadwalkan interview, tenggat tes, atau follow-up dari detail lamaran atau klik Tambah jadwal.",
    completed: "Selesai",
  },
  insights: {
    weeklyGoalTitle: "Target Lamaran Mingguan",
    weeklyGoalProgress: "{current} dari {target} lamaran minggu ini",
    weeklyGoalOff: "Target mingguan nonaktif. Aktifkan di Pengaturan.",
    activityTitle: "Aktivitas Melamar",
    thisWeek: "Minggu ini",
    thisMonth: "Bulan ini",
    avgPerWeek: "Rata-rata / minggu aktif",
    funnelTitle: "Funnel Rekrutmen",
    funnelSubtitle: "Jumlah lamaran unik yang mencapai tiap tahap berdasarkan riwayat tercatat.",
    funnelSubmitted: "Terkirim",
    conversionsTitle: "Metrik Konversi",
    responseRate: "Rasio respons",
    interviewRate: "Rasio interview",
    offerRate: "Rasio offer",
    rejectionRate: "Rasio penolakan",
    avgFirstResponse: "Rata-rata waktu respons pertama",
    daysUnit: "{days} hari",
    noDataYet: "—",
    basedOnApps: "Berdasarkan {count} lamaran terkirim",
    sourceTitle: "Performa Sumber Lowongan",
    sourceVolume: "Terkirim",
    sourceInterviews: "Interview",
    sourceOffers: "Offer",
    lowSampleNote: "Sampel kecil (< 5): gunakan sebagai gambaran awal",
    insufficientTitle: "Belum cukup data lamaran terkirim",
    insufficientDesc: "Kirim atau catat minimal satu lamaran untuk melihat analitik funnel dan konversi.",
  },
  form: {
    quickAddTitle: "Tambah lamaran",
    editTitle: "Edit lamaran",
    companyName: "Nama perusahaan",
    companyPlaceholder: "mis. GoTo Financial",
    jobTitle: "Posisi / Jabatan",
    jobTitlePlaceholder: "mis. Frontend Engineer",
    stage: "Tahap saat ini",
    jobUrl: "Tautan lowongan",
    appliedDate: "Tanggal melamar",
    moreDetails: "Detail tambahan (gaji, rekruter, tag, catatan)",
    lessDetails: "Sembunyikan detail tambahan",
    companyWebsite: "Situs perusahaan",
    jobDescription: "Deskripsi pekerjaan",
    employmentType: "Tipe pekerjaan",
    workArrangement: "Sistem kerja",
    location: "Lokasi",
    expectedSalary: "Ekspektasi gaji",
    offeredSalary: "Gaji yang ditawarkan",
    currency: "Mata uang",
    salaryPeriod: "Periode gaji",
    source: "Sumber lowongan",
    priority: "Prioritas",
    recruiterName: "Nama rekruter",
    recruiterContact: "Kontak rekruter (email / LinkedIn)",
    nextFollowUpDate: "Tanggal follow-up berikutnya",
    tags: "Tag (pisahkan dengan koma)",
    tagsPlaceholder: "React, TypeScript, Fintech",
    resumeRef: "Versi CV / referensi",
    portfolioLinks: "Tautan portofolio (pisahkan dengan koma)",
    notes: "Catatan",
    requiredError: "Nama perusahaan dan posisi wajib diisi.",
    save: "Simpan perubahan",
    create: "Tambah lamaran",
    cancel: "Batal",
  },
  detail: {
    overview: "Ringkasan",
    timeline: "Linimasa",
    events: "Interview & Tes",
    checklist: "Persiapan",
    notes: "Catatan",
    offer: "Offer",
    addManualEvent: "Tambah entri linimasa",
    eventTitle: "Judul agenda",
    eventType: "Jenis",
    dateTime: "Tanggal & waktu",
    deadline: "Tenggat (opsional)",
    locationOrUrl: "Tautan meeting atau lokasi",
    interviewer: "Pewawancara",
    prepNotes: "Catatan persiapan",
    outcome: "Hasil / umpan balik",
    markCompleted: "Selesai",
    addScheduleEvent: "Jadwalkan interview / tes",
    addTaskPlaceholder: "Tambah tugas persiapan...",
    addStarterTasks: "Tambah daftar persiapan awal",
    starterTasks: [
      "Riset profil perusahaan dan berita terbaru",
      "Pelajari ulang kualifikasi pada deskripsi pekerjaan",
      "Siapkan perkenalan diri yang ringkas",
      "Latihan soal teknis atau studi kasus peran",
      "Siapkan 3 pertanyaan berbobot untuk pewawancara",
    ],
    notesPlaceholder:
      "Catat umpan balik interview, obrolan dengan rekruter, negosiasi gaji, atau kesan pribadi...",
    offerAmount: "Kompensasi yang ditawarkan",
    offerBenefits: "Tunjangan & fasilitas",
    offerStartDate: "Perkiraan tanggal mulai",
    offerExpiration: "Batas waktu keputusan offer",
    offerNegotiation: "Catatan negosiasi",
    offerDecision: "Keputusan",
    offerCelebration: "Selamat! Lamaran ini sudah mencapai tahap Offer.",
    deleteConfirmTitle: "Hapus lamaran?",
    deleteConfirmDesc: "Tindakan ini menghapus permanen {company} — {role} beserta linimasa, jadwal, dan tugasnya.",
    deleteConfirmBtn: "Hapus lamaran",
    openUrl: "Buka lowongan",
    close: "Tutup",
  },
  dataModal: {
    title: "Impor, Ekspor & Cadangan",
    jsonExport: "Ekspor cadangan JSON",
    jsonExportDesc: "Unduh seluruh lamaran, linimasa, jadwal, daftar persiapan, dan pengaturan.",
    jsonRestore: "Pulihkan cadangan JSON",
    jsonRestoreDesc: "Muat ulang dari file cadangan JSON Tracker Lamaran Kerja Ramupod.",
    replaceAll: "Ganti data saat ini",
    mergeNew: "Gabungkan data baru",
    csvExport: "Ekspor CSV",
    csvExportDesc: "Unduh daftar lamaran dalam format CSV siap buka di spreadsheet.",
    csvImport: "Impor CSV",
    csvImportDesc: "Unggah file CSV, petakan kolom, pratinjau baris, dan lewati duplikat.",
    csvMappingTitle: "Petakan kolom CSV",
    csvSkipDuplicates: "Lewati baris dengan perusahaan + posisi yang sama",
    csvValidRows: "{count} siap",
    csvDuplicateRows: "{count} duplikat",
    csvErrorRows: "{count} tidak valid",
    csvImportConfirm: "Impor {count} lamaran",
    clearAll: "Hapus semua data",
    clearAllDesc: "Hapus seluruh lamaran, jadwal, dan riwayat dari browser ini.",
    clearConfirmTitle: "Hapus semua data tracker?",
    clearConfirmDesc: "Semua lamaran, jadwal interview, dan catatan di browser ini akan terhapus permanen. Ekspor cadangan JSON terlebih dahulu jika diperlukan.",
    clearConfirmBtn: "Hapus semuanya",
    importSuccess: "Data berhasil diimpor.",
    importError: "Gagal mengimpor data. Periksa format file.",
  },
  settingsModal: {
    title: "Pengaturan Ruang Kerja",
    followUpEnabled: "Sarankan follow-up untuk lamaran tanpa respons",
    followUpDays: "Sarankan follow-up setelah (hari)",
    weeklyGoalEnabled: "Aktifkan target lamaran mingguan",
    weeklyGoalTarget: "Target mingguan (lamaran)",
    save: "Simpan pengaturan",
  },
  empty: {
    headline: "Setiap perjalanan karier dimulai dari satu langkah.",
    description: "Catat lamaran pertamamu dan mulai atur peluang berikutnya.",
    addFirst: "Tambah lamaran pertama",
    exploreSample: "Coba dengan data contoh",
    noMatchesTitle: "Tidak ada lamaran yang cocok",
    noMatchesDesc: "Coba ubah kata kunci pencarian atau reset filter yang aktif.",
    noArchivedTitle: "Belum ada lamaran yang diarsipkan",
    noArchivedDesc: "Lamaran yang diarsipkan akan tampil di sini sebagai referensi.",
  },
};

export function getTrackerCopy(locale: Locale): TrackerCopy {
  return locale === "id" ? id : en;
}
