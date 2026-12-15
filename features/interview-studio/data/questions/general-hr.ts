import type { QuestionItem } from "../../types";

const ALL_LEVELS: QuestionItem["levels"] = [
  "internship",
  "fresh_graduate",
  "entry",
  "mid",
  "senior",
  "lead",
  "career_switcher",
];

export const GENERAL_HR_QUESTIONS: QuestionItem[] = [
  {
    id: "gen-01",
    text: {
      en: "Tell me about yourself.",
      id: "Ceritakan tentang diri Anda.",
    },
    category: "general",
    roles: ["general"],
    levels: ALL_LEVELS,
    difficulty: "easy",
    recommendedSeconds: 90,
    recommendedFramework: "ppf",
    competencies: ["communication"],
    intent: {
      en: "Assess your communication clarity and how your background connects to this role.",
      id: "Menilai kejelasan komunikasi dan relevansi latar belakang Anda dengan posisi ini.",
    },
    structure: {
      en: [
        "Present: Current role or focus",
        "Past: 1–2 relevant achievements",
        "Future: Why this role now",
      ],
      id: [
        "Present: Peran atau fokus saat ini",
        "Past: 1–2 pencapaian relevan",
        "Future: Alasan tertarik pada peran ini",
      ],
    },
    keyPoints: {
      en: [
        "Keep under 90 seconds",
        "Tailor examples to the job description",
        "End with enthusiasm for this role",
      ],
      id: [
        "Jaga durasi di bawah 90 detik",
        "Sesuaikan contoh dengan deskripsi pekerjaan",
        "Tutup dengan alasan melamar peran ini",
      ],
    },
    commonMistakes: {
      en: [
        "Reciting your entire resume chronologically",
        "Sharing unrelated personal details",
      ],
      id: [
        "Membacakan seluruh CV secara kronologis",
        "Menceritakan detail pribadi yang tidak relevan",
      ],
    },
    illustrativeAnswer: {
      en: "I'm currently a frontend developer focusing on accessible web apps. Previously I led a checkout redesign that reduced drop-off by 18%. I'm excited about this role because your team is scaling a design system I'd love to contribute to.",
      id: "Saat ini saya fokus sebagai frontend developer untuk aplikasi web yang aksesibel. Sebelumnya saya memimpin perancangan ulang alur checkout yang menurunkan drop-off 18%. Saya tertarik pada posisi ini karena tim Anda sedang mengembangkan design system.",
    },
    followUps: {
      en: [
        "Which part of your current work do you enjoy most?",
        "What made you look for a new role now?",
      ],
      id: [
        "Bagian mana dari pekerjaan Anda sekarang yang paling Anda nikmati?",
        "Apa yang mendorong Anda mencari peluang baru saat ini?",
      ],
    },
  },
  {
    id: "gen-02",
    text: {
      en: "Why are you interested in this role and our company?",
      id: "Mengapa Anda tertarik dengan posisi dan perusahaan ini?",
    },
    category: "general",
    roles: ["general"],
    levels: ALL_LEVELS,
    difficulty: "easy",
    recommendedSeconds: 90,
    recommendedFramework: "prep",
    competencies: ["communication"],
    intent: {
      en: "Check whether you researched the company and have genuine motivation.",
      id: "Melihat apakah Anda sudah meriset perusahaan dan memiliki motivasi yang tulus.",
    },
    structure: {
      en: [
        "Company hook: product, mission, or recent work",
        "Role alignment: skills you want to apply",
        "Mutual value: what you hope to build together",
      ],
      id: [
        "Daya tarik perusahaan: produk, misi, atau proyek",
        "Kesesuaian peran dengan keahlian Anda",
        "Kontribusi yang ingin Anda berikan",
      ],
    },
    keyPoints: {
      en: [
        "Mention something specific about their product or team",
        "Connect your skills to their needs",
      ],
      id: [
        "Sebutkan hal spesifik tentang produk atau tim mereka",
        "Hubungkan keahlian Anda dengan kebutuhan mereka",
      ],
    },
    commonMistakes: {
      en: [
        "Generic flattery like 'you are a great company'",
        "Focusing only on salary or perks",
      ],
      id: [
        "Pujian umum seperti 'perusahaan ini sangat bagus'",
        "Hanya fokus pada gaji atau fasilitas",
      ],
    },
    illustrativeAnswer: {
      en: "I've used your platform for local workflows and appreciate how fast it runs offline. The role combines my background in React performance with mentoring junior engineers.",
      id: "Saya mengikuti produk Anda dan mengagumi fokusnya pada kecepatan serta privasi. Peran ini memadukan pengalaman saya di optimasi antarmuka dengan kolaborasi lintas tim.",
    },
    followUps: {
      en: [
        "What other companies are you exploring?",
        "What aspect of our product would you improve?",
      ],
      id: [
        "Perusahaan lain apa yang sedang Anda jajaki?",
        "Aspek produk kami mana yang ingin Anda tingkatkan?",
      ],
    },
  },
  {
    id: "gen-03",
    text: {
      en: "Why should we hire you for this position?",
      id: "Mengapa kami harus memilih Anda untuk posisi ini?",
    },
    category: "general",
    roles: ["general"],
    levels: ALL_LEVELS,
    difficulty: "medium",
    recommendedSeconds: 90,
    recommendedFramework: "prep",
    competencies: ["communication", "ownership"],
    intent: {
      en: "Evaluate your value proposition and self-awareness of role fit.",
      id: "Menguji pemahaman Anda tentang nilai tambah yang Anda bawa bagi posisi ini.",
    },
    structure: {
      en: [
        "Core match to top 2 requirements",
        "Concrete proof from past work",
        "How you ramp up fast",
      ],
      id: [
        "Kesesuaian langsung dengan 2 syarat utama",
        "Bukti nyata dari pengalaman sebelumnya",
        "Cara Anda beradaptasi cepat",
      ],
    },
    keyPoints: {
      en: [
        "Focus on outcomes you delivered",
        "Bridge any skill gaps honestly with learning speed",
      ],
      id: [
        "Fokus pada hasil kerja yang pernah dicapai",
        "Jembatani kekurangan dengan kecepatan belajar",
      ],
    },
    commonMistakes: {
      en: ["Sounding arrogant without evidence", "Listing adjectives without examples"],
      id: ["Terdengar sombong tanpa bukti nyata", "Menyebutkan kata sifat tanpa contoh"],
    },
    illustrativeAnswer: {
      en: "You need someone who can ship reliable UI while collaborating closely with product. In my last project, I partnered with designers to cut UI bug reports by 30% over two quarters.",
      id: "Tim Anda membutuhkan seseorang yang bisa merilis fitur rapi sekaligus komunikatif dengan tim produk. Di proyek terakhir, saya berkolaborasi dengan desainer dan menurunkan laporan bug UI hingga 30%.",
    },
    followUps: {
      en: [
        "What would be your focus in the first 30 days?",
        "Where do you think you'd need the most support?",
      ],
      id: [
        "Apa fokus Anda di 30 hari pertama?",
        "Di area mana Anda merasa perlu dukungan awal?",
      ],
    },
  },
  {
    id: "gen-04",
    text: {
      en: "What are your greatest strengths?",
      id: "Apa kekuatan terbesar Anda?",
    },
    category: "general",
    roles: ["general"],
    levels: ALL_LEVELS,
    difficulty: "easy",
    recommendedSeconds: 75,
    recommendedFramework: "prep",
    competencies: ["communication"],
    intent: {
      en: "Identify strengths backed by real examples rather than buzzwords.",
      id: "Melihat kekuatan utama Anda yang didukung contoh nyata, bukan sekadar klaim.",
    },
    structure: {
      en: [
        "Name 1–2 relevant strengths",
        "Give a brief real example",
        "Connect to how it helps this team",
      ],
      id: [
        "Sebutkan 1–2 kekuatan relevan",
        "Berikan contoh singkat yang nyata",
        "Kaitkan dampaknya bagi tim ini",
      ],
    },
    keyPoints: {
      en: [
        "Pick strengths listed in the job description",
        "Support with a concrete story",
      ],
      id: [
        "Pilih kekuatan yang relevan dengan posisi",
        "Dukung dengan cerita singkat yang spesifik",
      ],
    },
    commonMistakes: {
      en: ["Listing five unrelated traits", "Giving zero evidence"],
      id: [
        "Menyebutkan terlalu banyak sifat tanpa fokus",
        "Tidak memberi contoh sama sekali",
      ],
    },
    illustrativeAnswer: {
      en: "My strongest trait is translating ambiguous requests into clear checklists. Last semester, I broke a complex capstone project into weekly milestones so our 4-person team delivered two days early.",
      id: "Kekuatan utama saya adalah memecah kebutuhan yang masih kabur menjadi rencana kerja terstruktur. Pada proyek akhir tim, saya menyusun milestone mingguan sehingga tim kami selesai dua hari lebih cepat.",
    },
    followUps: {
      en: ["How have teammates described your working style?"],
      id: ["Bagaimana rekan tim biasanya menggambarkan gaya kerja Anda?"],
    },
  },
  {
    id: "gen-05",
    text: {
      en: "What is an area you are currently working to improve?",
      id: "Apa kelemahan atau area yang sedang Anda perbaiki saat ini?",
    },
    category: "general",
    roles: ["general"],
    levels: ALL_LEVELS,
    difficulty: "medium",
    recommendedSeconds: 75,
    recommendedFramework: "car",
    competencies: ["learning_from_failure", "adaptability"],
    intent: {
      en: "Test honesty, self-awareness, and active growth habits.",
      id: "Menguji kejujuran, kesadaran diri, dan langkah nyata Anda untuk berkembang.",
    },
    structure: {
      en: [
        "State a real, non-disqualifying growth area",
        "Explain how you noticed it",
        "Share concrete steps you take to improve",
      ],
      id: [
        "Sebutkan area pengembangan yang nyata",
        "Jelaskan bagaimana Anda menyadarinya",
        "Tunjukkan langkah perbaikan konkret",
      ],
    },
    keyPoints: {
      en: ["Avoid fake weaknesses like 'I work too hard'", "Show measurable progress"],
      id: [
        "Hindari jawaban klise seperti 'saya terlalu perfeksionis'",
        "Tunjukkan langkah perbaikan yang sudah berjalan",
      ],
    },
    commonMistakes: {
      en: ["Admitting a core requirement deficiency without a plan", "Blaming others"],
      id: [
        "Menyebutkan kelemahan fatal tanpa rencana perbaikan",
        "Menyalahkan orang lain",
      ],
    },
    illustrativeAnswer: {
      en: "I used to spend too long polishing edge cases before asking for early feedback. Now I set a 48-hour check-in rule to share rough drafts with stakeholders early.",
      id: "Dulu saya sering terlalu lama menyempurnakan detail sebelum meminta masukan awal. Sekarang saya membiasakan diri membagikan draf awal dalam 48 jam agar arah kerja cepat tervalidasi.",
    },
    followUps: {
      en: ["How do you track whether that habit is improving?"],
      id: ["Bagaimana Anda mengevaluasi apakah kebiasaan itu membaik?"],
    },
  },
  {
    id: "gen-06",
    text: {
      en: "Why are you leaving your current role (or looking for a new opportunity)?",
      id: "Mengapa Anda meninggalkan posisi saat ini atau mencari peluang baru?",
    },
    category: "general",
    roles: ["general"],
    levels: ["entry", "mid", "senior", "lead", "career_switcher"],
    difficulty: "medium",
    recommendedSeconds: 75,
    recommendedFramework: "ppf",
    competencies: ["communication", "adaptability"],
    intent: {
      en: "Check professionalism and whether your goals match what this role offers.",
      id: "Menilai profesionalisme dan keselarasan tujuan karier Anda dengan peran ini.",
    },
    structure: {
      en: [
        "Acknowledge what you learned",
        "State forward-looking growth goal",
        "Connect to this role",
      ],
      id: [
        "Apresiasi hal yang dipelajari di tempat lama",
        "Sampaikan tujuan pertumbuhan ke depan",
        "Hubungkan dengan posisi ini",
      ],
    },
    keyPoints: {
      en: [
        "Stay respectful and forward-looking",
        "Never badmouth former managers or peers",
      ],
      id: [
        "Tetap profesional dan fokus ke masa depan",
        "Hindari menjelekkan atasan atau perusahaan lama",
      ],
    },
    commonMistakes: {
      en: ["Venting about office politics", "Sounding unfocused"],
      id: ["Mengeluhkan politik kantor lama", "Terlihat tidak punya arah yang jelas"],
    },
    illustrativeAnswer: {
      en: "I learned a lot owning customer operations in a small team, and now I'm ready to deepen my analytical skills in a larger data-driven organization like yours.",
      id: "Saya belajar banyak mengelola operasional di tim kecil, dan kini saya siap memperdalam keahlian analitik di organisasi yang lebih terstruktur seperti perusahaan Anda.",
    },
    followUps: {
      en: ["What would make you stay long-term at your next company?"],
      id: ["Hal apa yang membuat Anda bertahan jangka panjang di perusahaan berikutnya?"],
    },
  },
  {
    id: "gen-07",
    text: {
      en: "What are your salary expectations?",
      id: "Berapa ekspektasi gaji Anda untuk posisi ini?",
    },
    category: "general",
    roles: ["general"],
    levels: ALL_LEVELS,
    difficulty: "medium",
    recommendedSeconds: 60,
    recommendedFramework: "prep",
    competencies: ["communication"],
    intent: {
      en: "Align compensation expectations early and assess market awareness.",
      id: "Menyelaraskan ekspektasi kompensasi sejak awal dan melihat pemahaman pasar Anda.",
    },
    structure: {
      en: [
        "Share a researched range based on role scope",
        "Express openness to total package",
        "Reaffirm interest in fit",
      ],
      id: [
        "Sebutkan rentang yang wajar sesuai riset",
        "Tunjukkan fleksibilitas pada paket total",
        "Tegaskan minat pada kecocokan peran",
      ],
    },
    keyPoints: {
      en: [
        "Give a realistic range rather than a single rigid number",
        "Know your minimum acceptable number privately",
      ],
      id: [
        "Berikan rentang yang realistis daripada satu angka kaku",
        "Pahami batas bawah pribadi Anda sebelum interview",
      ],
    },
    commonMistakes: {
      en: ["Saying 'anything is fine'", "Quoting an unresearched number"],
      id: [
        "Menjawab 'terserah perusahaan saja'",
        "Menyebut angka tanpa riset standar industri",
      ],
    },
    illustrativeAnswer: {
      en: "Based on market benchmarks for this role and my experience, I'm targeting a range around X to Y, though I'm open to discussing the full compensation and growth package.",
      id: "Berdasarkan riset pasar untuk peran dan pengalaman saya, ekspektasi saya berada di kisaran X hingga Y, dan saya terbuka mendiskusikan paket kompensasi secara keseluruhan.",
    },
    followUps: {
      en: ["Is that base salary or total compensation?"],
      id: ["Apakah angka tersebut gaji pokok atau paket total?"],
    },
  },
  {
    id: "gen-08",
    text: {
      en: "Where do you see yourself in the next three to five years?",
      id: "Di mana Anda melihat diri Anda dalam tiga hingga lima tahun ke depan?",
    },
    category: "general",
    roles: ["general"],
    levels: ALL_LEVELS,
    difficulty: "easy",
    recommendedSeconds: 75,
    recommendedFramework: "ppf",
    competencies: ["communication", "adaptability"],
    intent: {
      en: "Understand your career trajectory and whether the role fits your ambitions.",
      id: "Memahami arah karier Anda dan kesesuaiannya dengan jalur pertumbuhan di perusahaan.",
    },
    structure: {
      en: [
        "Year 1: Master core responsibilities",
        "Years 2–3: Take broader ownership or specialization",
        "Years 4–5: Mentor or lead initiatives",
      ],
      id: [
        "Tahun 1: Menguasai tanggung jawab inti",
        "Tahun 2–3: Mengambil cakupan atau spesialisasi lebih dalam",
        "Tahun 4–5: Membimbing tim atau memimpin inisiatif",
      ],
    },
    keyPoints: {
      en: ["Balance ambition with realism", "Show commitment to learning"],
      id: [
        "Seimbangkan ambisi dengan realisme",
        "Tunjukkan komitmen untuk terus belajar",
      ],
    },
    commonMistakes: {
      en: ["Saying 'in your chair'", "Having zero direction"],
      id: [
        "Menjawab terlalu muluk tanpa rencana",
        "Terlihat tidak memiliki arah sama sekali",
      ],
    },
    illustrativeAnswer: {
      en: "In the first year I want to become a reliable contributor on core deliverables. Over three to five years, I hope to grow into a senior specialist who mentors newer teammates.",
      id: "Di tahun pertama saya ingin menjadi kontributor andal pada target tim. Dalam tiga hingga lima tahun, saya berharap berkembang menjadi spesialis senior yang dapat membimbing anggota baru.",
    },
    followUps: {
      en: ["What skills do you want to build most this year?"],
      id: ["Keahlian apa yang paling ingin Anda bangun tahun ini?"],
    },
  },
];

// Additional 20 General & HR questions via compact structured builder
const EXTRA_GENERAL: Array<
  [string, string, string, string, string, QuestionItem["difficulty"]]
> = [
  [
    "gen-09",
    "What motivates you in your daily work?",
    "Apa yang memotivasi Anda dalam pekerjaan sehari-hari?",
    "Identify intrinsic drivers and work environment fit.",
    "Mengetahui pendorong motivasi internal dan kecocokan budaya kerja.",
    "easy",
  ],
  [
    "gen-10",
    "How do you define a successful workday?",
    "Bagaimana Anda mendefinisikan hari kerja yang berhasil?",
    "Check prioritization and outcome orientation.",
    "Melihat cara Anda memprioritaskan tugas dan mengukur hasil.",
    "easy",
  ],
  [
    "gen-11",
    "What kind of work environment helps you do your best work?",
    "Lingkungan kerja seperti apa yang membuat Anda tampil maksimal?",
    "Assess team culture and management compatibility.",
    "Menilai kecocokan gaya komunikasi dan budaya kerja tim.",
    "easy",
  ],
  [
    "gen-12",
    "How do you prefer to receive feedback from a manager?",
    "Bagaimana cara Anda lebih suka menerima umpan balik dari atasan?",
    "Evaluate coachability and communication openness.",
    "Mengukur keterbukaan Anda terhadap masukan dan pembinaan.",
    "easy",
  ],
  [
    "gen-13",
    "What is your notice period or earliest available start date?",
    "Berapa lama notice period atau kapan tanggal tercepat Anda bisa mulai bekerja?",
    "Confirm hiring timeline logistics.",
    "Memastikan kesiapan jadwal bergabung dengan kebutuhan tim.",
    "easy",
  ],
  [
    "gen-14",
    "Are you comfortable working in a hybrid or remote setup?",
    "Apakah Anda nyaman bekerja dengan sistem hybrid atau remote?",
    "Verify work arrangement alignment and self-discipline.",
    "Memastikan kesiapan disiplin kerja dalam pengaturan hybrid/remote.",
    "easy",
  ],
  [
    "gen-15",
    "Tell me about a gap in your resume or a career transition.",
    "Ceritakan tentang jeda di CV Anda atau alasan Anda berpindah jalur karier.",
    "Understand context, learning during transitions, and commitment.",
    "Memahami konteks jeda atau transisi karier serta kesiapan Anda.",
    "medium",
  ],
  [
    "gen-16",
    "What did you learn from your most recent job or internship?",
    "Apa pelajaran terbesar dari pekerjaan atau magang terakhir Anda?",
    "Look for reflection and practical takeaways.",
    "Melihat kemampuan refleksi dan pembelajaran praktis Anda.",
    "easy",
  ],
  [
    "gen-17",
    "How do you stay organized when juggling multiple tasks?",
    "Bagaimana cara Anda mengatur prioritas saat menangani banyak tugas sekaligus?",
    "Test personal productivity systems and reliability.",
    "Menguji sistem manajemen waktu dan keandalan eksekusi Anda.",
    "easy",
  ],
  [
    "gen-18",
    "What do you know about our products, services, or customers?",
    "Apa yang Anda ketahui tentang produk, layanan, atau pelanggan kami?",
    "Verify genuine preparation and market curiosity.",
    "Memastikan Anda benar-benar meriset bisnis perusahaan.",
    "easy",
  ],
  [
    "gen-19",
    "How would your previous manager or teammate describe you?",
    "Bagaimana mantan atasan atau rekan tim menggambarkan diri Anda?",
    "Gauge self-perception and collaboration reputation.",
    "Melihat persepsi diri dan reputasi kolaborasi Anda.",
    "easy",
  ],
  [
    "gen-20",
    "What type of tasks energize you, and what drains you?",
    "Jenis pekerjaan apa yang memberi Anda energi, dan apa yang melelahkan?",
    "Check role-task alignment to prevent early burnout.",
    "Menilai kesesuaian tugas harian dengan minat kerja Anda.",
    "easy",
  ],
  [
    "gen-21",
    "How do you handle repetitive or administrative parts of a job?",
    "Bagaimana Anda menyikapi tugas rutin atau administratif dalam pekerjaan?",
    "Assess professionalism and consistency on unglamorous work.",
    "Menguji konsistensi dan profesionalisme pada tugas rutin.",
    "easy",
  ],
  [
    "gen-22",
    "What is an achievement outside work or school that you are proud of?",
    "Apa pencapaian di luar pekerjaan atau kuliah yang paling Anda banggakan?",
    "Learn about initiative, grit, and character.",
    "Melihat inisiatif, ketekunan, dan karakter pribadi Anda.",
    "easy",
  ],
  [
    "gen-23",
    "Are you interviewing with other companies right now?",
    "Apakah Anda sedang mengikuti proses rekrutmen di perusahaan lain saat ini?",
    "Understand timeline urgency and candidate priorities.",
    "Mengetahui urgensi jadwal dan prioritas pencarian kerja Anda.",
    "easy",
  ],
  [
    "gen-24",
    "What is the biggest misconception people have about your background?",
    "Apa kesalahpahaman paling umum tentang latar belakang Anda?",
    "Give you space to address career-switcher or non-traditional doubts.",
    "Memberi ruang untuk meluruskan keraguan terkait latar belakang non-tradisional.",
    "easy",
  ],
  [
    "gen-25",
    "How do you keep your skills up to date?",
    "Bagaimana cara Anda menjaga keahlian tetap relevan dan berkembang?",
    "Assess continuous learning habits.",
    "Menilai kebiasaan belajar mandiri dan pembaruan keterampilan.",
    "easy",
  ],
  [
    "gen-26",
    "What values matter most to you in a workplace?",
    "Nilai kerja apa yang paling penting bagi Anda di tempat kerja?",
    "Check cultural alignment and ethical standards.",
    "Menilai keselarasan nilai kerja dan integritas.",
    "easy",
  ],
  [
    "gen-27",
    "What would you focus on in your first 30, 60, and 90 days?",
    "Apa fokus Anda pada 30, 60, dan 90 hari pertama jika diterima?",
    "Test onboarding mindset and structured thinking.",
    "Menguji pola pikir onboarding dan perencanaan terstruktur.",
    "medium",
  ],
  [
    "gen-28",
    "Do you have any questions for us?",
    "Apakah ada pertanyaan yang ingin Anda ajukan kepada kami?",
    "Assess curiosity, preparation, and engagement.",
    "Menilai rasa ingin tahu, kesiapan, dan ketertarikan nyata Anda.",
    "easy",
  ],
];

for (const [id, en, idText, intentEn, intentId, difficulty] of EXTRA_GENERAL) {
  GENERAL_HR_QUESTIONS.push({
    id,
    text: { en, id: idText },
    category: "general",
    roles: ["general"],
    levels: ALL_LEVELS,
    difficulty: difficulty === "hard" || difficulty === "medium" ? difficulty : "easy",
    recommendedSeconds: 75,
    recommendedFramework: "prep",
    competencies: ["communication", "adaptability"],
    intent: { en: intentEn, id: intentId },
    structure: {
      en: [
        "State your main point clearly",
        "Back it up with a real example",
        "Connect back to this role",
      ],
      id: [
        "Sampaikan poin utama dengan jelas",
        "Dukung dengan contoh nyata",
        "Kaitkan kembali dengan posisi ini",
      ],
    },
    keyPoints: {
      en: ["Be concise and authentic", "Avoid generic buzzwords"],
      id: ["Jawab ringkas dan autentik", "Hindari kalimat klise"],
    },
    commonMistakes: {
      en: ["Rambling without a clear takeaway", "Giving vague answers"],
      id: ["Berbicara bertele-tele tanpa kesimpulan", "Memberikan jawaban terlalu umum"],
    },
    illustrativeAnswer: {
      en: "I focus on clear communication, steady preparation, and delivering measurable value to the team from week one.",
      id: "Saya berfokus pada komunikasi yang jelas, persiapan yang terstruktur, serta memberikan kontribusi nyata sejak minggu pertama.",
    },
    followUps: {
      en: ["Can you share a specific example of that?"],
      id: ["Bisa berikan satu contoh spesifik dari pengalaman Anda?"],
    },
  });
}
