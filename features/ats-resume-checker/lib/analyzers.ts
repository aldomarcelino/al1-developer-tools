import type {
  AtsBand,
  DiagnosticFinding,
  ExtractedResumeData,
  ParsedResume,
  QualityInsights,
  ScoreCategoryBreakdown,
  ScoringWeights,
} from "./types.ts";

export const DEFAULT_SCORING_WEIGHTS: ScoringWeights = {
  extractability: 0.3,
  structure: 0.25,
  formatting: 0.25,
  contact: 0.1,
  consistency: 0.1,
};

export function classifyAtsBand(score: number | null): AtsBand {
  if (score === null) return "unavailable";
  if (score >= 90) return "strong";
  if (score >= 75) return "good";
  if (score >= 60) return "needs_improvement";
  return "significant_concerns";
}

function clampScore(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

export function analyzeAtsCompatibility(
  parsed: ParsedResume,
  extracted: ExtractedResumeData,
  weights: ScoringWeights = DEFAULT_SCORING_WEIGHTS
): {
  atsScore: number | null;
  atsBand: AtsBand;
  coveragePercent: number;
  categoryBreakdowns: ScoreCategoryBreakdown[];
  findings: DiagnosticFinding[];
} {
  const findings: DiagnosticFinding[] = [];
  const isUnreadable = parsed.extractionStatus === "scanned_or_empty";

  // 1. Text extractability & reading order (30%)
  let extractScore: number | null = 100;
  const extractFindingIds: string[] = [];

  if (isUnreadable) {
    extractScore = null;
    const id = "ext_scanned_or_empty";
    extractFindingIds.push(id);
    findings.push({
      id,
      category: "extractability",
      severity: "unavailable",
      confidence: "high",
      title: parsed.layoutSignals.isLikelyScannedPdf
        ? "Image-only or scanned PDF detected"
        : "Insufficient readable text extracted",
      titleId: parsed.layoutSignals.isLikelyScannedPdf
        ? "PDF berbasis gambar atau hasil pindaian terdeteksi"
        : "Teks yang dapat dibaca terlalu sedikit",
      explanation:
        "We couldn't reliably read the text in this document. Many ATS parsers cannot read text embedded inside scanned images.",
      explanationId:
        "Kami tidak dapat membaca teks di dokumen ini secara akurat. Banyak sistem ATS tidak dapat membaca teks di dalam gambar hasil pindaian.",
      evidence: `${parsed.pageCount} page(s), ${parsed.rawText.length} readable characters extracted.`,
      recommendation:
        "Export your resume as a text-based PDF from Word/Google Docs, upload a DOCX file, or paste your resume text directly.",
      recommendationId:
        "Ekspor CV Anda sebagai PDF berbasis teks dari Word/Google Docs, unggah file DOCX, atau tempel teks CV secara langsung.",
    });
  } else {
    if (parsed.layoutSignals.unusualGlyphRatio > 0.02) {
      extractScore -= 30;
      const id = "ext_unusual_glyphs";
      extractFindingIds.push(id);
      findings.push({
        id,
        category: "extractability",
        severity: "high",
        confidence: "high",
        title: "Unusual or corrupted character encoding detected",
        titleId: "Karakter tidak terbaca atau encoding bermasalah terdeteksi",
        explanation:
          "Some glyphs decoded as replacement or private-use characters, which can scramble words during automated parsing.",
        explanationId:
          "Sebagian karakter terbaca sebagai simbol pengganti sehingga kata bisa rusak saat diproses sistem otomatis.",
        evidence: `${Math.round(parsed.layoutSignals.unusualGlyphRatio * 100)}% unusual glyphs in extracted text.`,
        recommendation:
          "Use standard system fonts (such as Arial, Calibri, Inter, or Times New Roman) and re-export the PDF.",
        recommendationId:
          "Gunakan font standar (seperti Arial, Calibri, Inter, atau Times New Roman) lalu ekspor ulang PDF.",
      });
    } else {
      const id = "ext_text_clean";
      extractFindingIds.push(id);
      findings.push({
        id,
        category: "extractability",
        severity: "pass",
        confidence: "high",
        title: "Clean, selectable text extracted",
        titleId: "Teks terbaca dengan jelas",
        explanation:
          "The document contains machine-readable text without encoding corruption.",
        explanationId:
          "Dokumen memiliki teks yang dapat dibaca mesin tanpa kerusakan karakter.",
        evidence: `${extracted.wordCount} words across ${parsed.pageCount} page(s).`,
        recommendation: "Keep exporting text-based files when applying.",
        recommendationId: "Pertahankan ekspor file berbasis teks saat melamar.",
      });
    }

    if (parsed.layoutSignals.hasMultiColumnRisk) {
      extractScore -= 22;
      const id = "ext_multicolumn";
      extractFindingIds.push(id);
      findings.push({
        id,
        category: "extractability",
        severity: "medium",
        confidence: "medium",
        title: "Potential multi-column reading-order risk",
        titleId: "Potensi risiko urutan baca multi-kolom",
        explanation:
          "Text from multiple horizontal columns appears on the same rows. Older ATS parsers may interleave left and right columns.",
        explanationId:
          "Teks dari beberapa kolom sejajar muncul di baris yang sama. Sebagian ATS lama dapat mencampur urutan baca kolom kiri dan kanan.",
        evidence:
          parsed.layoutSignals.multiColumnPages.length > 0
            ? `Detected on page(s): ${parsed.layoutSignals.multiColumnPages.join(", ")}.`
            : "Multi-column or table layout signals detected.",
        recommendation:
          "Consider a single-column layout or verify the 'What an ATS might read' tab to confirm sentences flow in order.",
        recommendationId:
          "Pertimbangkan tata letak satu kolom atau periksa tab 'Yang Mungkin Dibaca ATS' untuk memastikan alur kalimat berurutan.",
      });
    }
  }

  // 2. Resume structure & section recognition (25%)
  let structureScore: number | null = isUnreadable ? null : 100;
  const structureFindingIds: string[] = [];

  if (!isUnreadable && structureScore !== null) {
    const kinds = new Set(extracted.sections.map((s) => s.kind));
    const missingCore: string[] = [];
    if (!kinds.has("education")) missingCore.push("Education / Pendidikan");
    if (!kinds.has("skills")) missingCore.push("Skills / Keahlian");
    if (
      !kinds.has("experience") &&
      !(
        extracted.isLikelyEarlyCareer &&
        (kinds.has("projects") || kinds.has("organizations"))
      )
    ) {
      missingCore.push("Experience / Pengalaman (or Projects)");
    }

    if (extracted.sections.length < 2) {
      structureScore -= 40;
      const id = "str_few_headings";
      structureFindingIds.push(id);
      findings.push({
        id,
        category: "structure",
        severity: "high",
        confidence: "high",
        title: "Few standard section headings recognized",
        titleId: "Sedikit judul bagian standar yang terdeteksi",
        explanation:
          "Only a small number of recognizable section headings were found. ATS parsers rely on clear headings to categorize your background.",
        explanationId:
          "Hanya sedikit judul bagian standar yang ditemukan. ATS mengandalkan judul yang jelas untuk mengelompokkan riwayat Anda.",
        evidence: `Detected ${extracted.sections.length} section heading(s).`,
        recommendation:
          "Use clear standalone headings such as Work Experience, Education, and Skills (or Pengalaman Kerja, Pendidikan, Keahlian).",
        recommendationId:
          "Gunakan judul bagian yang jelas seperti Pengalaman Kerja, Pendidikan, dan Keahlian (atau Work Experience, Education, Skills).",
      });
    } else if (missingCore.length > 0) {
      structureScore -= missingCore.length * 15;
      const id = "str_missing_core";
      structureFindingIds.push(id);
      findings.push({
        id,
        category: "structure",
        severity: "medium",
        confidence: "medium",
        title: "Some core sections were not clearly detected",
        titleId: "Beberapa bagian inti tidak terdeteksi jelas",
        explanation:
          "Key sections help both recruiters and ATS systems locate your qualifications quickly.",
        explanationId:
          "Bagian inti membantu perekrut dan ATS menemukan kualifikasi Anda dengan cepat.",
        evidence: `Not detected: ${missingCore.join(", ")}.`,
        recommendation:
          "Add clear headings for missing sections, or rename creative headings to standard terms.",
        recommendationId:
          "Tambahkan judul yang jelas untuk bagian yang belum ada, atau ubah judul kreatif menjadi istilah standar.",
      });
    } else {
      const id = "str_clear_sections";
      structureFindingIds.push(id);
      findings.push({
        id,
        category: "structure",
        severity: "pass",
        confidence: "high",
        title: "Clear, standard resume sections recognized",
        titleId: "Bagian CV standar terdeteksi dengan baik",
        explanation:
          "Core sections were recognized cleanly, adapted for your career stage.",
        explanationId: "Bagian utama CV terdeteksi dengan baik sesuai tahap karier Anda.",
        evidence: `Detected sections: ${extracted.sections.map((s) => s.heading).join(", ")}.`,
        recommendation:
          "Keep section headings on their own lines without decorative icons.",
        recommendationId:
          "Pertahankan judul bagian pada baris tersendiri tanpa ikon dekoratif.",
      });
    }

    // Check duplicated section kinds
    const kindCounts = new Map<string, number>();
    for (const s of extracted.sections) {
      kindCounts.set(s.kind, (kindCounts.get(s.kind) ?? 0) + 1);
    }
    const duplicates = [...kindCounts.entries()]
      .filter(([k, c]) => k !== "other" && c > 1)
      .map(([k]) => k);
    if (duplicates.length > 0) {
      structureScore -= 10;
      const id = "str_duplicate_sections";
      structureFindingIds.push(id);
      findings.push({
        id,
        category: "structure",
        severity: "low",
        confidence: "medium",
        title: "Potentially duplicated section headings",
        titleId: "Potensi judul bagian ganda",
        explanation:
          "Multiple headings mapped to the same category, which can split related items across sections.",
        explanationId:
          "Beberapa judul mengarah ke kategori yang sama sehingga item terkait bisa terpisah.",
        evidence: `Repeated section types: ${duplicates.join(", ")}.`,
        recommendation:
          "Consolidate entries under a single clear heading where possible.",
        recommendationId:
          "Gabungkan entri di bawah satu judul yang jelas jika memungkinkan.",
      });
    }
  }

  // 3. Formatting & parsing compatibility (25%)
  let formatScore: number | null = isUnreadable ? null : 100;
  const formatFindingIds: string[] = [];

  if (!isUnreadable && formatScore !== null) {
    if (parsed.layoutSignals.hasTables) {
      formatScore -= 20;
      const id = "fmt_tables";
      formatFindingIds.push(id);
      findings.push({
        id,
        category: "formatting",
        severity: "medium",
        confidence: "high",
        title: "Tables detected in document",
        titleId: "Tabel terdeteksi dalam dokumen",
        explanation:
          "Some ATS parsers read table cells out of order or skip nested table content.",
        explanationId:
          "Sebagian ATS membaca sel tabel secara tidak berurutan atau melewatkan isi tabel bersarang.",
        evidence: `${parsed.layoutSignals.tableCount} table(s) found in DOCX structure.`,
        recommendation:
          "Replace layout tables with standard paragraphs, tab stops, or bulleted lists.",
        recommendationId:
          "Ganti tabel tata letak dengan paragraf biasa, tab stop, atau daftar poin.",
      });
    }

    if (parsed.layoutSignals.hasTextBoxes) {
      formatScore -= 25;
      const id = "fmt_textboxes";
      formatFindingIds.push(id);
      findings.push({
        id,
        category: "formatting",
        severity: "high",
        confidence: "high",
        title: "Floating text boxes detected",
        titleId: "Kotak teks (text box) terdeteksi",
        explanation:
          "Text inside floating text boxes is frequently ignored or placed at the very end by ATS extractors.",
        explanationId:
          "Teks di dalam text box sering diabaikan atau dipindahkan ke bagian akhir oleh ekstraktor ATS.",
        evidence: "WordprocessingML <w:txbxContent> elements present.",
        recommendation: "Move text out of text boxes into the main document body.",
        recommendationId: "Pindahkan teks dari text box ke badan utama dokumen.",
      });
    }

    if (parsed.layoutSignals.hasHeaderFooterContent) {
      formatScore -= 10;
      const id = "fmt_header_footer";
      formatFindingIds.push(id);
      findings.push({
        id,
        category: "formatting",
        severity: "low",
        confidence: "medium",
        title: "Header or footer content detected",
        titleId: "Konten pada header atau footer terdeteksi",
        explanation:
          "Some ATS systems skip document headers and footers. Avoid placing your email or phone number exclusively there.",
        explanationId:
          "Sebagian ATS melewatkan header dan footer dokumen. Hindari menaruh email atau nomor telepon hanya di sana.",
        evidence: "Non-empty header/footer XML parts found in DOCX.",
        recommendation:
          "Keep essential contact details in the main body at the top of page 1.",
        recommendationId:
          "Simpan detail kontak utama di badan utama bagian atas halaman pertama.",
      });
    }

    if (parsed.layoutSignals.hasDecorativeSymbols) {
      formatScore -= 10;
      const id = "fmt_decorative_symbols";
      formatFindingIds.push(id);
      findings.push({
        id,
        category: "formatting",
        severity: "low",
        confidence: "high",
        title: "Decorative symbols or custom glyphs detected",
        titleId: "Simbol dekoratif terdeteksi",
        explanation:
          "Excessive stars, arrows, or geometric icons can turn into garbled characters in plain-text ATS views.",
        explanationId:
          "Terlalu banyak simbol bintang atau ikon geometris dapat berubah menjadi karakter acak di tampilan teks ATS.",
        evidence: "6+ decorative Unicode symbols found in resume text.",
        recommendation:
          "Use standard round bullets (-) or plain dashes instead of decorative icons.",
        recommendationId:
          "Gunakan bullet standar (-) atau tanda hubung biasa sebagai pengganti ikon dekoratif.",
      });
    }

    if (parsed.pageCount > 3) {
      formatScore -= 10;
      const id = "fmt_length";
      formatFindingIds.push(id);
      findings.push({
        id,
        category: "formatting",
        severity: "low",
        confidence: "medium",
        title: "Resume spans more than 3 pages",
        titleId: "CV lebih dari 3 halaman",
        explanation:
          "Long resumes can dilute keyword density and make key achievements harder to scan quickly.",
        explanationId:
          "CV yang terlalu panjang dapat mengencerkan kepadatan kata kunci dan menyulitkan pemindaian cepat.",
        evidence: `${parsed.pageCount} pages, ${extracted.wordCount} words.`,
        recommendation: "Aim for 1-2 concise pages focused on relevant experience.",
        recommendationId:
          "Usahakan 1-2 halaman ringkas yang berfokus pada pengalaman relevan.",
      });
    }

    if (formatFindingIds.length === 0) {
      const id = "fmt_clean";
      formatFindingIds.push(id);
      findings.push({
        id,
        category: "formatting",
        severity: "pass",
        confidence: "high",
        title: "Low formatting risk detected",
        titleId: "Risiko format rendah",
        explanation: "No tables, text boxes, or excessive decorative symbols were found.",
        explanationId: "Tidak ditemukan tabel, text box, atau simbol dekoratif berlebih.",
        evidence: `${parsed.pageCount} page(s), clean linear flow.`,
        recommendation: "Maintain this clean layout.",
        recommendationId: "Pertahankan tata letak yang rapi ini.",
      });
    }
  }

  // 4. Contact information detectability (10%)
  let contactScore: number | null = isUnreadable ? null : 100;
  const contactFindingIds: string[] = [];

  if (!isUnreadable && contactScore !== null) {
    const hasEmail = extracted.contact.emails.length > 0;
    const hasPhone = extracted.contact.phones.length > 0;
    const hasLink =
      extracted.contact.linkedinUrls.length > 0 ||
      extracted.contact.githubUrls.length > 0 ||
      extracted.contact.portfolioUrls.length > 0;

    if (!hasEmail) contactScore -= 50;
    if (!hasPhone) contactScore -= 30;
    if (!hasLink) contactScore -= 15;

    if (!hasEmail || !hasPhone) {
      const id = "cnt_missing";
      contactFindingIds.push(id);
      findings.push({
        id,
        category: "contact",
        severity: !hasEmail ? "high" : "medium",
        confidence: "high",
        title: "Missing or undetectable contact details",
        titleId: "Detail kontak tidak lengkap atau tidak terdeteksi",
        explanation:
          "Recruiters and ATS profiles rely on a detectable email address and phone number to contact you.",
        explanationId:
          "Perekrut dan profil ATS memerlukan alamat email dan nomor telepon yang dapat dideteksi untuk menghubungi Anda.",
        evidence: `Email: ${hasEmail ? extracted.contact.emails[0] : "Not found"} | Phone: ${hasPhone ? extracted.contact.phones[0] : "Not found"}`,
        recommendation:
          "Place a plain-text email and phone number near the top of page 1. Do not embed them in an image or header.",
        recommendationId:
          "Letakkan email dan nomor telepon dalam teks biasa di bagian atas halaman 1. Jangan memasukkannya ke dalam gambar.",
      });
    } else {
      const id = "cnt_ok";
      contactFindingIds.push(id);
      findings.push({
        id,
        category: "contact",
        severity: "pass",
        confidence: "high",
        title: "Contact information is machine-readable",
        titleId: "Informasi kontak dapat dibaca mesin",
        explanation:
          "Email and phone details were detected cleanly. Personal details like photo, DOB, or full address are not required.",
        explanationId:
          "Email dan nomor telepon terdeteksi dengan baik. Data pribadi seperti foto, tanggal lahir, atau alamat lengkap tidak diwajibkan.",
        evidence: `${extracted.contact.emails[0]} | ${extracted.contact.phones[0]}`,
        recommendation: hasLink
          ? "Professional links are readable."
          : "Optionally add a LinkedIn or portfolio URL if relevant to the role.",
        recommendationId: hasLink
          ? "Tautan profesional terdeteksi."
          : "Opsional: tambahkan tautan LinkedIn atau portofolio jika relevan dengan posisi.",
      });
    }
  }

  // 5. Consistency & machine readability (10%)
  let consistencyScore: number | null = isUnreadable ? null : 100;
  const consistencyFindingIds: string[] = [];

  if (!isUnreadable && consistencyScore !== null) {
    if (extracted.dateExpressions.length === 0) {
      consistencyScore -= 25;
      const id = "con_no_dates";
      consistencyFindingIds.push(id);
      findings.push({
        id,
        category: "consistency",
        severity: "low",
        confidence: "medium",
        title: "Few or no standard employment/education dates detected",
        titleId: "Tanggal riwayat kerja/pendidikan tidak terdeteksi jelas",
        explanation:
          "ATS timelines parse dates to calculate years of experience and chronological order.",
        explanationId:
          "ATS membaca tanggal untuk menghitung durasi pengalaman dan urutan kronologis.",
        evidence: "0 standard date ranges detected.",
        recommendation:
          "Use consistent date formats like 'Jan 2023 - Present' or '2021 - 2025'.",
        recommendationId:
          "Gunakan format tanggal yang konsisten seperti 'Jan 2023 - Sekarang' atau '2021 - 2025'.",
      });
    } else {
      const id = "con_dates_ok";
      consistencyFindingIds.push(id);
      findings.push({
        id,
        category: "consistency",
        severity: "pass",
        confidence: "high",
        title: "Timeline dates are detectable",
        titleId: "Tanggal kronologi terdeteksi dengan baik",
        explanation: "Standard date ranges were found for your timeline.",
        explanationId: "Rentang tanggal standar ditemukan pada riwayat Anda.",
        evidence: `Examples: ${extracted.dateExpressions.slice(0, 3).join(", ")}`,
        recommendation: "Keep date formatting uniform across all entries.",
        recommendationId: "Pertahankan format tanggal yang seragam di semua entri.",
      });
    }
  }

  const categoryBreakdowns: ScoreCategoryBreakdown[] = [
    {
      id: "extractability",
      label: "Text extractability & reading order",
      labelId: "Keterbacaan teks & urutan baca",
      weight: weights.extractability,
      score: extractScore !== null ? clampScore(extractScore) : null,
      available: extractScore !== null,
      explanation:
        extractScore !== null
          ? "Measures whether text decodes cleanly and flows in a single logical reading order."
          : "Unavailable because readable text could not be extracted.",
      explanationId:
        extractScore !== null
          ? "Mengukur apakah teks terbaca bersih dan mengalir dalam urutan baca yang logis."
          : "Tidak tersedia karena teks tidak dapat diekstrak dengan andal.",
      findingIds: extractFindingIds,
    },
    {
      id: "structure",
      label: "Resume structure & section recognition",
      labelId: "Struktur CV & pengenalan bagian",
      weight: weights.structure,
      score: structureScore !== null ? clampScore(structureScore) : null,
      available: structureScore !== null,
      explanation:
        "Evaluates whether standard section headings (Experience, Education, Skills) are recognizable.",
      explanationId:
        "Mengevaluasi apakah judul bagian standar (Pengalaman, Pendidikan, Keahlian) dapat dikenali.",
      findingIds: structureFindingIds,
    },
    {
      id: "formatting",
      label: "Formatting & parsing compatibility",
      labelId: "Kompatibilitas format & pemrosesan",
      weight: weights.formatting,
      score: formatScore !== null ? clampScore(formatScore) : null,
      available: formatScore !== null,
      explanation:
        "Checks for tables, floating text boxes, header/footer reliance, and decorative symbols.",
      explanationId:
        "Memeriksa keberadaan tabel, text box, ketergantungan header/footer, dan simbol dekoratif.",
      findingIds: formatFindingIds,
    },
    {
      id: "contact",
      label: "Contact information detectability",
      labelId: "Keterdeteksian informasi kontak",
      weight: weights.contact,
      score: contactScore !== null ? clampScore(contactScore) : null,
      available: contactScore !== null,
      explanation:
        "Verifies detectable email, phone, and optional professional links without requiring personal photos or addresses.",
      explanationId:
        "Memverifikasi email, telepon, dan tautan profesional tanpa mewajibkan foto atau alamat lengkap.",
      findingIds: contactFindingIds,
    },
    {
      id: "consistency",
      label: "Consistency & machine readability",
      labelId: "Konsistensi & keterbacaan mesin",
      weight: weights.consistency,
      score: consistencyScore !== null ? clampScore(consistencyScore) : null,
      available: consistencyScore !== null,
      explanation: "Checks date formatting and structural consistency across entries.",
      explanationId: "Memeriksa konsistensi format tanggal dan struktur antar entri.",
      findingIds: consistencyFindingIds,
    },
  ];

  const availableCats = categoryBreakdowns.filter((c) => c.available && c.score !== null);
  const availableWeight = availableCats.reduce((sum, c) => sum + c.weight, 0);
  const coveragePercent = Math.round(availableWeight * 100);

  let atsScore: number | null = null;
  if (availableWeight >= 0.5) {
    const weightedSum = availableCats.reduce(
      (sum, c) => sum + (c.score ?? 0) * c.weight,
      0
    );
    atsScore = clampScore(weightedSum / availableWeight);
  }

  return {
    atsScore,
    atsBand: classifyAtsBand(atsScore),
    coveragePercent,
    categoryBreakdowns,
    findings,
  };
}

const STOP_WORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "that",
  "this",
  "from",
  "your",
  "have",
  "will",
  "yang",
  "dan",
  "untuk",
  "dengan",
  "dari",
  "pada",
  "dalam",
  "atau",
  "adalah",
]);

export function analyzeResumeQuality(
  parsed: ParsedResume,
  extracted: ExtractedResumeData
): QualityInsights {
  const weakBulletExamples = extracted.weakBullets.slice(0, 4).map((original) => ({
    original,
    suggestion:
      "Developed [feature/deliverable] using [technology/method], resulting in [verified outcome].",
    suggestionId:
      "Mengembangkan [fitur/hasil] menggunakan [teknologi/metode], yang menghasilkan [dampak terukur].",
  }));

  const longBulletsCount = extracted.bullets.filter(
    (b) => b.split(/\s+/).length > 35
  ).length;

  const wordFreq = new Map<string, number>();
  const tokens = parsed.rawText.toLowerCase().match(/\b[a-z]{4,}\b/g) ?? [];
  for (const tok of tokens) {
    if (STOP_WORDS.has(tok)) continue;
    wordFreq.set(tok, (wordFreq.get(tok) ?? 0) + 1);
  }

  const repeatedWords = [...wordFreq.entries()]
    .filter(([, count]) => count >= 8)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([word, count]) => ({ word, count }));

  const keywordStuffingWarning = repeatedWords.some(
    (r) => r.count >= 15 && extracted.wordCount < 600
  );

  return {
    quantifiedCount: extracted.quantifiedBullets.length,
    totalBullets: extracted.bullets.length,
    weakBulletExamples,
    repeatedWords,
    longBulletsCount,
    keywordStuffingWarning,
  };
}
