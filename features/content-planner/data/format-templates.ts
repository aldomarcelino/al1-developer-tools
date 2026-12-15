import type { ContentFormat } from "../types";

export interface FormatSectionDef {
  key: string;
  label: { en: string; id: string };
  placeholder: { en: string; id: string };
  rows?: number;
}

export interface FormatDefinition {
  format: ContentFormat;
  sections: FormatSectionDef[];
  checklist: { en: string[]; id: string[] };
}

export const FORMAT_DEFINITIONS: Record<ContentFormat, FormatDefinition> = {
  linkedin_text: {
    format: "linkedin_text",
    sections: [
      {
        key: "hook",
        label: { en: "Opening Hook", id: "Hook Pembuka" },
        placeholder: {
          en: "1-2 punchy lines that stop the scroll...",
          id: "1-2 baris pembuka yang langsung menarik perhatian...",
        },
        rows: 2,
      },
      {
        key: "context",
        label: { en: "Context", id: "Konteks" },
        placeholder: {
          en: "Set the scene or problem you noticed...",
          id: "Jelaskan situasi atau masalah yang melatarbelakangi...",
        },
        rows: 2,
      },
      {
        key: "insight",
        label: { en: "Main Insight", id: "Poin Utama" },
        placeholder: {
          en: "Share the core lesson, framework, or perspective...",
          id: "Tuliskan pelajaran inti, kerangka kerja, atau sudut pandang...",
        },
        rows: 4,
      },
      {
        key: "example",
        label: { en: "Supporting Example / Evidence", id: "Contoh / Bukti Pendukung" },
        placeholder: {
          en: "Concrete project detail, metric, or observation...",
          id: "Detail proyek nyata, angka pendukung, atau observasi...",
        },
        rows: 3,
      },
      {
        key: "takeaway",
        label: { en: "Key Takeaway", id: "Kesimpulan" },
        placeholder: {
          en: "One crisp sentence summarizing what readers should remember...",
          id: "Satu kalimat ringkas tentang hal utama yang perlu diingat pembaca...",
        },
        rows: 2,
      },
      {
        key: "cta",
        label: { en: "Call to Action", id: "Ajakan (CTA)" },
        placeholder: {
          en: "Ask a thoughtful question or invite replies...",
          id: "Ajukan pertanyaan reflektif atau ajak pembaca berdiskusi...",
        },
        rows: 2,
      },
    ],
    checklist: {
      en: [
        "Research topic & verify claims",
        "Write full draft",
        "Refine opening hook",
        "Add concrete example or evidence",
        "Prepare supporting visual (optional)",
        "Review readability & line breaks",
        "Publish & save URL",
      ],
      id: [
        "Riset topik & cek fakta pendukung",
        "Tulis draf lengkap",
        "Pertajam hook pembuka",
        "Tambahkan contoh atau bukti nyata",
        "Siapkan visual pendukung (opsional)",
        "Tinjau keterbacaan & jeda baris",
        "Terbitkan & simpan tautan",
      ],
    },
  },
  linkedin_carousel: {
    format: "linkedin_carousel",
    sections: [
      {
        key: "cover_headline",
        label: { en: "Cover Slide Headline", id: "Judul Slide Sampul" },
        placeholder: {
          en: "Clear promise or curiosity-driven title for slide 1...",
          id: "Judul yang jelas dan memancing rasa ingin tahu untuk slide 1...",
        },
        rows: 2,
      },
      {
        key: "slides_outline",
        label: { en: "Slide-by-Slide Outline", id: "Kerangka Tiap Slide" },
        placeholder: {
          en: "Slide 2: Problem...\nSlide 3: Step 1...\nSlide 4: Step 2...",
          id: "Slide 2: Masalah...\nSlide 3: Langkah 1...\nSlide 4: Langkah 2...",
        },
        rows: 6,
      },
      {
        key: "takeaway",
        label: { en: "Key Takeaway", id: "Inti Materi" },
        placeholder: {
          en: "Summary slide takeaway...",
          id: "Ringkasan untuk slide penutup...",
        },
        rows: 2,
      },
      {
        key: "cta",
        label: { en: "Final Slide CTA", id: "CTA Slide Terakhir" },
        placeholder: {
          en: "Save, share, or follow prompt...",
          id: "Ajakan simpan, bagikan, atau ikuti...",
        },
        rows: 2,
      },
      {
        key: "caption",
        label: { en: "Post Caption", id: "Caption Postingan" },
        placeholder: {
          en: "Accompanying text above the carousel...",
          id: "Teks pendamping di atas dokumen carousel...",
        },
        rows: 3,
      },
      {
        key: "visual_direction",
        label: { en: "Visual Direction", id: "Arahan Visual" },
        placeholder: {
          en: "Layout style, diagram notes, or colors...",
          id: "Gaya tata letak, catatan diagram, atau warna...",
        },
        rows: 2,
      },
    ],
    checklist: {
      en: [
        "Outline slide flow (cover to CTA)",
        "Keep each slide under 30 words",
        "Design slides in Carousel Maker",
        "Write companion caption",
        "Check PDF readability on mobile",
        "Publish & archive URL",
      ],
      id: [
        "Susun alur slide (sampul hingga CTA)",
        "Jaga teks tiap slide tetap ringkas",
        "Desain slide di LinkedIn Carousel Maker",
        "Tulis caption pendamping",
        "Cek keterbacaan PDF di layar ponsel",
        "Terbitkan & simpan tautan",
      ],
    },
  },
  short_video: {
    format: "short_video",
    sections: [
      {
        key: "hook",
        label: { en: "Opening Hook (0-3s)", id: "Hook Pembuka (0-3 detik)" },
        placeholder: {
          en: "Spoken + visual hook in the first 3 seconds...",
          id: "Kalimat dan visual pembuka di 3 detik pertama...",
        },
        rows: 2,
      },
      {
        key: "script",
        label: { en: "Full Spoken Script", id: "Naskah Lengkap" },
        placeholder: {
          en: "Write conversational spoken lines...",
          id: "Tulis naskah yang natural untuk diucapkan...",
        },
        rows: 5,
      },
      {
        key: "broll",
        label: {
          en: "B-Roll & Visual Instructions",
          id: "Kebutuhan B-Roll & Arahan Visual",
        },
        placeholder: {
          en: "Screen recordings, props, framing, lighting notes...",
          id: "Rekaman layar, properti, sudut kamera, catatan pencahayaan...",
        },
        rows: 2,
      },
      {
        key: "cta",
        label: { en: "Call to Action", id: "Ajakan (CTA)" },
        placeholder: {
          en: "Closing prompt for comments or saves...",
          id: "Ajakan penutup untuk komentar atau simpan video...",
        },
        rows: 2,
      },
      {
        key: "caption",
        label: { en: "Caption & Hashtags", id: "Caption & Tagar" },
        placeholder: {
          en: "Short caption + 3-5 relevant hashtags...",
          id: "Caption singkat + 3-5 tagar relevan...",
        },
        rows: 2,
      },
    ],
    checklist: {
      en: [
        "Research topic & angle",
        "Write opening hook",
        "Complete scene-by-scene script",
        "Prepare B-roll & visual assets",
        "Record A-roll / voice-over",
        "Edit cuts & pacing",
        "Add subtitles & on-screen text",
        "Create cover thumbnail",
        "Write caption & review final export",
        "Publish",
      ],
      id: [
        "Riset topik & sudut bahasan",
        "Tulis hook pembuka",
        "Lengkapi skrip per adegan",
        "Siapkan aset visual & B-roll",
        "Rekam video utama / voice-over",
        "Sunting potongan & tempo",
        "Tambahkan subtitle & teks layar",
        "Buat sampul thumbnail",
        "Tulis caption & tinjau video akhir",
        "Terbitkan",
      ],
    },
  },
  youtube_long: {
    format: "youtube_long",
    sections: [
      {
        key: "video_title",
        label: { en: "Video Title Ideas", id: "Ide Judul Video" },
        placeholder: {
          en: "2-3 searchable, clear title options...",
          id: "2-3 opsi judul yang jelas dan mudah dicari...",
        },
        rows: 2,
      },
      {
        key: "thumbnail_concept",
        label: { en: "Thumbnail Concept", id: "Konsep Thumbnail" },
        placeholder: {
          en: "Subject, 2-4 word text overlay, visual contrast...",
          id: "Fokus visual, teks maksimal 2-4 kata, kontras warna...",
        },
        rows: 2,
      },
      {
        key: "hook",
        label: { en: "Opening Hook (0-30s)", id: "Hook Pembuka (0-30 detik)" },
        placeholder: {
          en: "Confirm title promise immediately and show stakes...",
          id: "Validasi janji judul dan tunjukkan manfaat video...",
        },
        rows: 3,
      },
      {
        key: "chapters",
        label: { en: "Video Outline & Chapters", id: "Kerangka & Bab Video" },
        placeholder: {
          en: "00:00 Intro\n00:45 Core concept\n03:30 Walkthrough...",
          id: "00:00 Pembuka\n00:45 Konsep inti\n03:30 Praktik langsung...",
        },
        rows: 4,
      },
      {
        key: "script",
        label: { en: "Talking Points / Script", id: "Poin Bicara / Naskah" },
        placeholder: {
          en: "Detailed script or bullet prompts...",
          id: "Naskah lengkap atau poin-poin penting...",
        },
        rows: 5,
      },
      {
        key: "description",
        label: { en: "Description & CTA", id: "Deskripsi & CTA" },
        placeholder: {
          en: "Summary, timestamps, links, and closing CTA...",
          id: "Ringkasan, timestamp bab, tautan, dan ajakan penutup...",
        },
        rows: 3,
      },
    ],
    checklist: {
      en: [
        "Lock title & thumbnail concept first",
        "Draft outline and chapters",
        "Write hook and script",
        "Record footage & screen captures",
        "Edit A/B-roll & audio levels",
        "Design thumbnail & write description",
        "Publish & add chapters",
      ],
      id: [
        "Tentukan konsep judul & thumbnail terlebih dulu",
        "Susun kerangka dan bab video",
        "Tulis hook dan naskah",
        "Rekam video dan tangkapan layar",
        "Sunting video dan rapikan audio",
        "Buat thumbnail & tulis deskripsi",
        "Terbitkan & lengkapi timestamp",
      ],
    },
  },
  ig_image: {
    format: "ig_image",
    sections: [
      {
        key: "visual_concept",
        label: { en: "Visual Concept", id: "Konsep Visual" },
        placeholder: {
          en: "Photo/graphic layout and focal point...",
          id: "Komposisi foto/grafis dan titik fokus visual...",
        },
        rows: 2,
      },
      {
        key: "image_headline",
        label: { en: "On-Image Headline", id: "Judul di Gambar" },
        placeholder: {
          en: "Short headline placed on the graphic...",
          id: "Judul singkat yang tampil di gambar...",
        },
        rows: 2,
      },
      {
        key: "caption",
        label: { en: "Caption", id: "Caption" },
        placeholder: {
          en: "Hook line + story/value + closing CTA...",
          id: "Baris pembuka + isi materi + ajakan penutup...",
        },
        rows: 4,
      },
      {
        key: "hashtags",
        label: { en: "Hashtags & Asset Notes", id: "Tagar & Catatan Aset" },
        placeholder: {
          en: "Relevant tags and ratio notes (4:5 or 1:1)...",
          id: "Tagar relevan dan catatan rasio gambar (4:5 atau 1:1)...",
        },
        rows: 2,
      },
    ],
    checklist: {
      en: [
        "Confirm visual concept & aspect ratio",
        "Design or edit image",
        "Write caption & CTA",
        "Check preview truncation",
        "Publish",
      ],
      id: [
        "Tentukan konsep visual & rasio gambar",
        "Desain atau sunting gambar",
        "Tulis caption & CTA",
        "Periksa pemotongan teks pratinjau",
        "Terbitkan",
      ],
    },
  },
  x_thread: {
    format: "x_thread",
    sections: [
      {
        key: "hook",
        label: { en: "Opening Post (1/N)", id: "Post Pembuka (1/N)" },
        placeholder: {
          en: "Keep under 280 chars with a strong reason to read the thread...",
          id: "Di bawah 280 karakter dengan alasan kuat agar pembaca membuka utas...",
        },
        rows: 3,
      },
      {
        key: "supporting_posts",
        label: { en: "Thread Posts (2/N - N-1)", id: "Isi Utas (2/N - N-1)" },
        placeholder: {
          en: "2/ First point...\n\n3/ Second point...",
          id: "2/ Poin pertama...\n\n3/ Poin kedua...",
        },
        rows: 6,
      },
      {
        key: "takeaway",
        label: { en: "Final Takeaway & CTA", id: "Penutup & CTA" },
        placeholder: {
          en: "Recap + invite repost or bookmark...",
          id: "Rangkuman singkat + ajakan simpan atau bagikan...",
        },
        rows: 2,
      },
    ],
    checklist: {
      en: [
        "Keep opener crisp (< 280 chars)",
        "Give each thread post one clear idea",
        "Verify links & screenshots",
        "Publish thread",
      ],
      id: [
        "Pastikan pembuka padat (< 280 karakter)",
        "Satu ide utama per post dalam utas",
        "Periksa tautan & tangkapan layar",
        "Terbitkan utas",
      ],
    },
  },
  educational: {
    format: "educational",
    sections: [
      {
        key: "learning_objective",
        label: { en: "Learning Objective", id: "Tujuan Pembelajaran" },
        placeholder: {
          en: "What will the audience understand or be able to do after reading?",
          id: "Apa yang akan dipahami atau bisa dipraktikkan audiens setelah menyimak?",
        },
        rows: 2,
      },
      {
        key: "problem",
        label: { en: "Problem / Misconception", id: "Masalah / Kesalahpahaman" },
        placeholder: {
          en: "Common mistake or question this answers...",
          id: "Kesalahan umum atau pertanyaan yang dijawab...",
        },
        rows: 2,
      },
      {
        key: "explanation",
        label: { en: "Core Explanation", id: "Penjelasan Inti" },
        placeholder: {
          en: "Step-by-step breakdown in plain language...",
          id: "Penjelasan bertahap dengan bahasa sederhana...",
        },
        rows: 4,
      },
      {
        key: "example",
        label: { en: "Practical Example", id: "Contoh Praktis" },
        placeholder: {
          en: "Real-world example or before/after...",
          id: "Contoh nyata atau perbandingan sebelum/sesudah...",
        },
        rows: 3,
      },
      {
        key: "takeaway",
        label: { en: "Key Takeaway & References", id: "Ringkasan & Referensi" },
        placeholder: {
          en: "Main rule of thumb + supporting sources...",
          id: "Poin utama yang diingat + sumber referensi...",
        },
        rows: 2,
      },
    ],
    checklist: {
      en: [
        "Define clear learning objective",
        "Verify accuracy of examples & sources",
        "Simplify jargon",
        "Add call to action",
        "Publish",
      ],
      id: [
        "Tetapkan tujuan pembelajaran yang jelas",
        "Verifikasi ketepatan contoh & sumber",
        "Sederhanakan istilah teknis",
        "Tambahkan CTA",
        "Terbitkan",
      ],
    },
  },
  custom: {
    format: "custom",
    sections: [
      {
        key: "hook",
        label: { en: "Headline / Opening", id: "Judul / Pembuka" },
        placeholder: {
          en: "Main headline or hook...",
          id: "Judul utama atau pembuka...",
        },
        rows: 2,
      },
      {
        key: "body",
        label: { en: "Main Content", id: "Konten Utama" },
        placeholder: {
          en: "Write your full draft here...",
          id: "Tulis draf lengkap Anda di sini...",
        },
        rows: 6,
      },
      {
        key: "cta",
        label: { en: "Call to Action / Notes", id: "Ajakan / Catatan" },
        placeholder: {
          en: "Closing CTA or distribution notes...",
          id: "CTA penutup atau catatan distribusi...",
        },
        rows: 2,
      },
    ],
    checklist: {
      en: ["Research topic", "Write draft", "Review & edit", "Publish"],
      id: ["Riset topik", "Tulis draf", "Tinjau & sunting", "Terbitkan"],
    },
  },
};
