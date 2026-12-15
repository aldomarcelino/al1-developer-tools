import {
  blank,
  designDefaults,
  entry,
  section,
  type Design,
  type Kind,
  type Language,
  type Studio,
} from "./studio";

export const categories = [
  "ats",
  "graduate",
  "professional",
  "technical",
  "executive",
  "academic",
  "creative",
] as const;
export type Category = (typeof categories)[number];
type Template = {
  id: string;
  name: string;
  category: Category;
  ats: boolean;
  columns: 1 | 2;
  photo: boolean;
  header: "line" | "center" | "rule" | "split" | "band" | "minimal" | "frame";
  order: Kind[];
  side: Kind[];
  design: Design;
  supported: "all";
};

function template(
  id: string,
  name: string,
  category: Category,
  header: Template["header"],
  order: Kind[],
  design: Partial<Design> = {},
  side: Kind[] = [],
  photo = false
): Template {
  return {
    id,
    name,
    category,
    header,
    order,
    side,
    photo,
    supported: "all",
    columns: side.length ? 2 : 1,
    ats: side.length === 0,
    design: { ...designDefaults, ...design },
  };
}
export const templates = [
  template("essential", "Essential", "ats", "line", [
    "summary",
    "experience",
    "education",
    "skills",
    "projects",
  ]),
  template(
    "harvard",
    "Harvard Style",
    "professional",
    "center",
    ["experience", "education", "skills", "projects", "summary"],
    { font: "serif", align: "center", headingStyle: "uppercase", margin: 56, spacing: 12 }
  ),
  template(
    "oxford",
    "Oxford Style",
    "academic",
    "rule",
    ["summary", "education", "experience", "publications", "research"],
    { font: "serif", heading: 18, weight: 400, margin: 70, spacing: 18 }
  ),
  template(
    "graduate",
    "Graduate",
    "graduate",
    "split",
    ["summary", "education", "projects", "experience", "skills"],
    { heading: 17, spacing: 16 }
  ),
  template(
    "internship",
    "Internship",
    "graduate",
    "band",
    ["projects", "education", "awards", "skills", "experience", "summary"],
    { divider: false, headingStyle: "uppercase", paragraph: 7 }
  ),
  template(
    "developer",
    "Developer",
    "technical",
    "split",
    ["skills", "projects", "experience", "education", "certifications"],
    { font: "mono", size: 12.5, heading: 14, margin: 48, headingStyle: "uppercase" }
  ),
  template(
    "executive",
    "Executive",
    "executive",
    "rule",
    ["summary", "experience", "organizations", "awards", "education"],
    { font: "serif", size: 15, heading: 18, weight: 700, margin: 65, spacing: 19 }
  ),
  template(
    "career-switch",
    "Career Switch",
    "professional",
    "band",
    ["summary", "skills", "projects", "experience", "education"],
    { heading: 16, align: "center", spacing: 17 }
  ),
  template(
    "academic",
    "Academic",
    "academic",
    "split",
    ["education", "research", "publications", "experience", "awards", "certifications"],
    { font: "serif", headingStyle: "uppercase", heading: 14, paragraph: 3, margin: 53 }
  ),
  template(
    "minimal",
    "Minimal",
    "ats",
    "minimal",
    ["experience", "education", "skills", "projects", "summary"],
    {
      size: 12,
      heading: 14,
      leading: 1.25,
      divider: false,
      spacing: 9,
      paragraph: 3,
      margin: 45,
    }
  ),
  template(
    "modern",
    "Modern",
    "professional",
    "split",
    [
      "summary",
      "experience",
      "projects",
      "education",
      "skills",
      "languages",
      "certifications",
    ],
    { heading: 17, spacing: 19, contacts: "stacked" },
    ["skills", "languages", "certifications"],
    true
  ),
  template(
    "creative",
    "Creative",
    "creative",
    "frame",
    ["summary", "projects", "experience", "education", "skills", "awards", "languages"],
    {
      font: "serif",
      heading: 19,
      headingStyle: "uppercase",
      divider: false,
      margin: 48,
      contacts: "stacked",
    },
    ["skills", "awards", "languages", "education"],
    true
  ),
];

export function getTemplate(id: string) {
  return templates.find((item) => item.id === id) ?? templates[0];
}
export function createStudio(
  language: Language,
  selected: Template,
  sample?: "editor" | "preview" | "thumbnail"
): Studio {
  const doc = blank(language, selected.id, selected.design);
  const rank = (kind: Kind) => {
    const index = selected.order.indexOf(kind);
    return index === -1 ? selected.order.length : index;
  };
  doc.sections.sort((a, b) => rank(a.kind) - rank(b.kind));
  if (!sample) return doc;
  const en = language === "en";
  doc.title = en ? "Kaizan Mahadipta’s CV" : "CV Kaizan Mahadipta";
  doc.profile = {
    name: "Kaizan Mahadipta",
    headline: en ? "Research & Data Analyst" : "Analis Riset & Data",
    email: "kaizan@example.com",
    phone: "",
    location: "Bandung, Indonesia",
    website: "https://example.com/kaizan",
  };
  const samples: Partial<Record<Kind, [string, string, string, string]>> = {
    summary: [
      "",
      "",
      "",
      en
        ? "Research analyst working with survey data, dashboards, and clear reporting for decision-making."
        : "Analis riset yang mengolah data survei, membuat dasbor, dan menyusun laporan untuk pengambilan keputusan.",
    ],
    experience: [
      en ? "Research Assistant" : "Asisten Riset",
      "Campus Research Lab",
      "2024–2026",
      en
        ? "<ul><li>Cleaned and analyzed 320 survey responses.</li><li>Shared findings with a multidisciplinary team.</li></ul>"
        : "<ul><li>Membersihkan dan menganalisis 320 respons survei.</li><li>Menyampaikan hasil kepada tim lintas bidang.</li></ul>",
    ],
    education: [
      en ? "BSc Information Systems" : "S1 Sistem Informasi",
      "Universitas Nusantara",
      "2021–2025",
      en
        ? "Focus: applied statistics and information design."
        : "Fokus: statistika terapan dan desain informasi.",
    ],
    skills: [
      "",
      "",
      "",
      en
        ? "SQL · Excel · Python · Data visualization"
        : "SQL · Excel · Python · Visualisasi data",
    ],
    projects: [
      en ? "Community Survey Dashboard" : "Dasbor Survei Komunitas",
      "Open Data Group",
      "2025",
      en
        ? "Built an accessible dashboard with filters and downloadable data."
        : "Membuat dasbor yang aksesibel dengan filter dan unduhan data.",
    ],
    certifications: [
      en ? "Data Analytics Certificate" : "Sertifikat Analitik Data",
      "Open Learning",
      "2025",
      "",
    ],
    languages: [
      "",
      "",
      "",
      en
        ? "Indonesian · Native<br>English · Professional"
        : "Indonesia · Bahasa ibu<br>Inggris · Profesional",
    ],
    research: [
      en ? "Survey response patterns" : "Pola respons survei",
      "Campus Research Lab",
      "2025",
      "",
    ],
    publications: [
      en ? "Understanding survey response quality" : "Memahami kualitas respons survei",
      "Campus Research Review",
      "2025",
      "",
    ],
    awards: [
      en ? "Research presentation award" : "Penghargaan presentasi riset",
      "Student Research Forum",
      "2025",
      "",
    ],
    organizations: [
      en ? "Community research coordinator" : "Koordinator riset komunitas",
      "Open Data Group",
      "2024–2025",
      "",
    ],
  };
  if (selected.category === "graduate") {
    delete samples.experience;
    doc.profile.headline = en
      ? "Information Systems Graduate"
      : "Lulusan Sistem Informasi";
    samples.summary = [
      "",
      "",
      "",
      en
        ? "Recent graduate looking to apply course and capstone experience in a data-focused team."
        : "Lulusan baru yang ingin menerapkan pengalaman kuliah dan proyek akhir di tim data.",
    ];
  }
  if (selected.id === "career-switch") {
    doc.profile.headline = en
      ? "Operations to Data Analytics"
      : "Dari Operasional ke Analitik Data";
    samples.summary = [
      "",
      "",
      "",
      en
        ? "Operations coordinator moving into analytics, with experience improving reports and explaining findings to nontechnical teams."
        : "Koordinator operasional beralih ke analitik, dengan pengalaman memperbaiki laporan dan menjelaskan hasil ke tim nonteknis.",
    ];
  }
  if (selected.id === "executive") {
    doc.profile.headline = en
      ? "Director of Research Operations"
      : "Direktur Operasional Riset";
    samples.experience = [
      en ? "Director of Research Operations" : "Direktur Operasional Riset",
      "Nusantara Research Group",
      "2018–2026",
      en
        ? "Led research operations and set priorities across teams."
        : "Memimpin operasional riset dan menetapkan prioritas lintas tim.",
    ];
  }
  if (selected.id === "developer") {
    doc.profile.headline = "Full Stack Engineer";
    samples.summary = [
      "",
      "",
      "",
      en
        ? "Full-stack engineer building accessible SaaS workflows, typed APIs, and reliable release pipelines."
        : "Engineer full-stack yang membangun alur SaaS aksesibel, API bertipe, dan alur rilis yang andal.",
    ];
    samples.experience = [
      "Full Stack Engineer",
      "Lintas Karya Digital",
      "2023–2026",
      en
        ? "<ul><li>Shipped a role-based admin portal using Next.js and PostgreSQL.</li><li>Cut the monthly reporting workflow from 90 to 30 minutes.</li></ul>"
        : "<ul><li>Merilis portal admin berbasis peran dengan Next.js dan PostgreSQL.</li><li>Memangkas proses laporan bulanan dari 90 menjadi 30 menit.</li></ul>",
    ];
    samples.skills = ["", "", "", "TypeScript · Python · SQL · Playwright"];
  }
  if (selected.id === "oxford" || selected.id === "executive") {
    delete samples.projects;
    delete samples.certifications;
  }
  for (const kind of selected.order) {
    if (!doc.sections.some((item) => item.kind === kind) && samples[kind])
      doc.sections.push(section(kind));
  }
  for (const item of doc.sections) {
    const value = samples[item.kind];
    if (!value) continue;
    const [title, organization, period, body] = value;
    item.entries = [{ ...entry(), title, organization, period, body }];
  }
  if (sample !== "editor") {
    const extra = (
      kind: Kind,
      title: string,
      organization: string,
      period: string,
      body = ""
    ) => {
      let group = doc.sections.find((item) => item.kind === kind);
      if (!group) {
        group = section(kind);
        group.entries = [];
        doc.sections.push(group);
      }
      group.entries.push({ ...entry(body), title, organization, period });
    };
    if (selected.id === "developer") {
      extra(
        "experience",
        "Frontend Engineer",
        "Arunika Systems",
        "2021–2023",
        en
          ? "Built reusable form components and added regression coverage for account setup."
          : "Membuat komponen formulir bersama dan menambahkan tes regresi untuk pembuatan akun."
      );
      extra(
        "projects",
        en ? "Data Ingestion API" : "API Impor Data",
        "Independent Project",
        "2025",
        en
          ? "Added schema validation and duplicate detection for CSV imports."
          : "Menambahkan validasi skema dan deteksi duplikat pada impor CSV."
      );
    } else if (selected.category === "graduate") {
      extra(
        "projects",
        en ? "Campus Event Planner" : "Perencana Acara Kampus",
        "Student Technology Club",
        "2024",
        en
          ? "Built a shared schedule and registration tracker for three campus events."
          : "Membuat jadwal dan pelacak pendaftaran untuk tiga acara kampus."
      );
    } else if (selected.id === "academic" || selected.id === "oxford") {
      extra(
        "publications",
        en ? "A Practical Guide to Survey Quality" : "Panduan Praktis Kualitas Survei",
        "Student Methods Bulletin",
        "2024"
      );
    } else {
      extra(
        "experience",
        en ? "Reporting Associate" : "Staf Pelaporan",
        "Sagara Insights",
        "2022–2024",
        en
          ? "Standardized weekly reports and checked source data before release."
          : "Menyeragamkan laporan mingguan dan memeriksa sumber data sebelum publikasi."
      );
      if (selected.id !== "executive")
        extra(
          "projects",
          en ? "Service Volume Monitor" : "Pemantau Volume Layanan",
          "Independent Project",
          "2024",
          en
            ? "Published a weekly dashboard for service volume and turnaround time."
            : "Menerbitkan dasbor mingguan volume layanan dan waktu penyelesaian."
        );
    }
  }
  doc.sections.sort((a, b) => rank(a.kind) - rank(b.kind));
  if (sample === "thumbnail") {
    doc.id = selected.id;
    for (const item of doc.sections) {
      item.id = item.kind;
      item.entries.forEach((row, index) => {
        row.id = `${item.kind}-${index}`;
      });
    }
  }
  return doc;
}
