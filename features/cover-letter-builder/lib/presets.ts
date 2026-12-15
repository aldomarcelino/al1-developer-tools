import type {
  ApplicantInfo,
  BackgroundInfo,
  ContentTemplateId,
  CoverLetterDocument,
  DocumentLanguage,
  DocumentStyling,
  JobInfo,
  MotivationInfo,
  VisualTemplateId,
} from "./types.ts";

export const DEFAULT_STYLING: DocumentStyling = {
  visualTemplate: "modern-minimal",
  fontFamily: "sans",
  fontSizePt: 11,
  paperSize: "a4",
  marginMm: 22,
  lineHeight: 1.55,
  paragraphSpacingPx: 12,
  headerAlign: "left",
  contactLayout: "inline",
  accentToken: "ink",
  dateFormat: "long",
  showSignature: true,
};

export interface VisualTemplateMeta {
  id: VisualTemplateId;
  nameEn: string;
  nameId: string;
  descEn: string;
  descId: string;
  defaultFont: DocumentStyling["fontFamily"];
  defaultHeaderAlign: DocumentStyling["headerAlign"];
}

export const VISUAL_TEMPLATES: VisualTemplateMeta[] = [
  {
    id: "classic-professional",
    nameEn: "Classic Professional",
    nameId: "Klasik Profesional",
    descEn: "Traditional single-column business letter for corporate roles.",
    descId: "Surat bisnis satu kolom tradisional untuk perusahaan korporat.",
    defaultFont: "serif",
    defaultHeaderAlign: "left",
  },
  {
    id: "modern-minimal",
    nameEn: "Modern Minimal",
    nameId: "Modern Minimalis",
    descEn: "Clean typography with subtle header rule for tech & startups.",
    descId: "Tipografi bersih dengan garis pemisah halus untuk startup & teknologi.",
    defaultFont: "sans",
    defaultHeaderAlign: "left",
  },
  {
    id: "executive",
    nameEn: "Executive",
    nameId: "Eksekutif",
    descEn: "Strong centered header for senior and leadership applications.",
    descId: "Header terpusat tegas untuk posisi senior dan kepemimpinan.",
    defaultFont: "serif",
    defaultHeaderAlign: "center",
  },
  {
    id: "simple-academic",
    nameEn: "Simple Academic",
    nameId: "Akademik Sederhana",
    descEn: "Conventional academic format for internships and research.",
    descId: "Format akademik konvensional untuk magang dan riset.",
    defaultFont: "serif",
    defaultHeaderAlign: "left",
  },
  {
    id: "creative-professional",
    nameEn: "Creative Professional",
    nameId: "Kreatif Profesional",
    descEn: "Restrained geometric accent bar for design and marketing.",
    descId: "Aksen geometris terukur untuk peran desain dan pemasaran.",
    defaultFont: "sans",
    defaultHeaderAlign: "left",
  },
  {
    id: "indonesian-formal",
    nameEn: "Indonesian Formal",
    nameId: "Surat Lamaran Resmi (ID)",
    descEn: "Standard Indonesian surat lamaran kerja structure and conventions.",
    descId: "Struktur surat lamaran kerja resmi sesuai konvensi Indonesia.",
    defaultFont: "sans",
    defaultHeaderAlign: "left",
  },
];

export const CONTENT_TEMPLATE_IDS: ContentTemplateId[] = [
  "general",
  "fresh-graduate",
  "internship",
  "experienced",
  "career-switcher",
  "software-engineer",
  "designer",
  "marketing",
  "administrative",
  "management",
];

export function createEmptyApplicant(): ApplicantInfo {
  return {
    fullName: "",
    professionalTitle: "",
    email: "",
    phone: "",
    location: "",
    linkedin: "",
    portfolio: "",
    address: "",
    showPhone: true,
    showLinkedin: true,
    showPortfolio: true,
    showAddress: false,
  };
}

export function createEmptyJob(): JobInfo {
  return {
    companyName: "",
    targetJobTitle: "",
    hiringManagerName: "",
    department: "",
    companyLocation: "",
    jobRefNumber: "",
    vacancySource: "",
    jobDescription: "",
  };
}

export function createEmptyBackground(): BackgroundInfo {
  return {
    currentRole: "",
    yearsOfExperience: "",
    technicalSkills: [],
    softSkills: [],
    education: "",
    certifications: [],
    experiences: [],
    achievements: [],
  };
}

export function createEmptyMotivation(): MotivationInfo {
  return {
    whyRole: "",
    whyCompany: "",
    bestFitExperience: "",
    keyAchievement: "",
    valueProposition: "",
    careerSwitchReason: "",
  };
}

export function createBlankCoverLetter(
  id: string,
  language: DocumentLanguage = "en"
): CoverLetterDocument {
  const now = new Date().toISOString();
  return {
    schemaVersion: 1,
    id,
    title: language === "id" ? "Surat Lamaran Baru" : "Untitled Cover Letter",
    status: "draft",
    createdAt: now,
    updatedAt: now,
    language,
    tone: "professional",
    length: "standard",
    careerSituation: "experienced",
    contentTemplate: "general",
    applicant: createEmptyApplicant(),
    job: createEmptyJob(),
    background: createEmptyBackground(),
    motivation: createEmptyMotivation(),
    greeting: language === "id" ? "Dengan hormat," : "Dear Hiring Manager,",
    signOff: language === "id" ? "Hormat saya," : "Sincerely,",
    sections: [
      { id: "opening", enabled: true, body: "", manuallyEdited: false },
      { id: "experience", enabled: true, body: "", manuallyEdited: false },
      { id: "motivation", enabled: true, body: "", manuallyEdited: false },
      { id: "closing", enabled: true, body: "", manuallyEdited: false },
    ],
    styling: {
      ...DEFAULT_STYLING,
      visualTemplate: language === "id" ? "indonesian-formal" : "modern-minimal",
    },
    dismissedReviewIds: [],
    ignoredKeywords: [],
    customKeywords: [],
  };
}

export function createExampleCoverLetter(
  language: DocumentLanguage = "en"
): CoverLetterDocument {
  const doc = createBlankCoverLetter(`example-${Date.now()}`, language);
  doc.title =
    language === "id"
      ? "Contoh - Frontend Engineer (PT Karya Digital Nusantara)"
      : "Example - Frontend Engineer (Northstar Digital Studio)";
  doc.careerSituation = "fresh-graduate";
  doc.contentTemplate = "software-engineer";

  doc.applicant = {
    fullName: "Nadia Putri Pratama",
    professionalTitle:
      language === "id" ? "Lulusan Baru Teknik Informatika" : "Computer Science Graduate",
    email: "nadia.pratama@example.com",
    phone: "+62 812-3456-7890",
    location: "Jakarta, Indonesia",
    linkedin: "linkedin.com/in/nadiapratama",
    portfolio: "nadiapratama.dev",
    address: "",
    showPhone: true,
    showLinkedin: true,
    showPortfolio: true,
    showAddress: false,
  };

  doc.job = {
    companyName:
      language === "id" ? "PT Karya Digital Nusantara" : "Northstar Digital Studio",
    targetJobTitle: "Junior Frontend Engineer",
    hiringManagerName: "",
    department: "Product Engineering",
    companyLocation: "Jakarta",
    jobRefNumber: "",
    vacancySource: "LinkedIn",
    jobDescription:
      "We are looking for a Junior Frontend Engineer proficient in HTML, CSS, JavaScript, TypeScript, and React to build accessible web interfaces, collaborate with designers, and write unit tests.",
  };

  doc.background = {
    currentRole: "",
    yearsOfExperience: "0",
    technicalSkills: ["HTML", "CSS", "JavaScript", "Git"],
    softSkills: ["Team Collaboration", "Problem Solving"],
    education:
      language === "id"
        ? "S1 Teknik Informatika, Universitas Indonesia"
        : "B.Sc. in Computer Science",
    certifications: [],
    experiences: [
      {
        id: "exp-1",
        role:
          language === "id"
            ? "Pengembang Web Proyek Skripsi"
            : "Capstone Web Development Project",
        organization:
          language === "id" ? "Universitas Indonesia" : "University Capstone Team",
        duration: "2026",
        type: "project",
        highlights: [
          language === "id"
            ? "Membangun portal jadwal kuliah responsif menggunakan HTML, CSS, dan JavaScript yang digunakan oleh 400+ mahasiswa."
            : "Built a responsive course scheduling web portal using HTML, CSS, and JavaScript used by 400+ students.",
        ],
      },
    ],
    achievements: [
      language === "id"
        ? "Mempercepat waktu muat halaman proyek kampus sebesar 25% melalui optimasi aset dan tata letak CSS."
        : "Improved capstone web app page load speed by 25% through asset optimization and clean CSS architecture.",
    ],
  };

  doc.motivation = {
    whyRole:
      language === "id"
        ? "membangun antarmuka web yang cepat, rapi, dan mudah diakses oleh pengguna sehari-hari"
        : "building fast, accessible web interfaces that make complex workflows effortless",
    whyCompany:
      language === "id"
        ? "fokus perusahaan pada produk digital yang berdampak luas bagi pengguna di Indonesia"
        : "the studio's focus on thoughtful, user-centered digital products",
    bestFitExperience: "",
    keyAchievement: "",
    valueProposition:
      language === "id"
        ? "fondasi kuat di HTML, CSS, dan JavaScript serta kemampuan belajar cepat dalam tim"
        : "a strong foundation in HTML, CSS, and JavaScript along with a collaborative mindset",
    careerSwitchReason: "",
  };

  return doc;
}
