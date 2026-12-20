import type {
  CoverLetterDocument,
  DocumentLanguage,
  DocumentSection,
  DocumentSectionId,
} from "./types.ts";

export function formatDocumentDate(
  language: DocumentLanguage,
  dateFormat: "long" | "iso",
  date = new Date()
): string {
  if (dateFormat === "iso") {
    return date.toISOString().slice(0, 10);
  }
  return new Intl.DateTimeFormat(language === "id" ? "id-ID" : "en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(date);
}

export function buildGreeting(doc: CoverLetterDocument): string {
  const manager = doc.job.hiringManagerName.trim();
  const dept = doc.job.department.trim();
  const company = doc.job.companyName.trim();

  if (doc.language === "id") {
    if (manager) return `Yth. ${manager},`;
    if (dept) return `Yth. Tim Rekrutmen ${dept},`;
    if (company) return `Yth. Bapak/Ibu HRD ${company},`;
    return "Dengan hormat,";
  }

  if (manager) return `Dear ${manager},`;
  if (dept) return `Dear ${dept} Hiring Team,`;
  return "Dear Hiring Manager,";
}

export function buildSignOff(doc: CoverLetterDocument): string {
  if (doc.language === "id") {
    return doc.tone === "friendly" ? "Salam hangat," : "Hormat saya,";
  }
  if (doc.tone === "friendly") return "Best regards,";
  if (doc.tone === "enthusiastic") return "Warm regards,";
  return "Sincerely,";
}

function joinNaturalList(items: string[], lang: DocumentLanguage): string {
  const clean = items.map((s) => s.trim()).filter(Boolean);
  if (clean.length === 0) return "";
  if (clean.length === 1) return clean[0];
  if (clean.length === 2) {
    return lang === "id" ? `${clean[0]} dan ${clean[1]}` : `${clean[0]} and ${clean[1]}`;
  }
  const conj = lang === "id" ? "dan" : "and";
  return `${clean.slice(0, -1).join(", ")}, ${conj} ${clean[clean.length - 1]}`;
}

function generateOpeningParagraph(doc: CoverLetterDocument): string {
  const role =
    doc.job.targetJobTitle.trim() ||
    (doc.language === "id" ? "[Posisi yang Dilamar]" : "[Target Position]");
  const company =
    doc.job.companyName.trim() ||
    (doc.language === "id" ? "[Nama Perusahaan]" : "[Company Name]");
  const source = doc.job.vacancySource.trim();
  const edu = doc.background.education.trim();
  const currentRole = doc.background.currentRole.trim();
  const years = doc.background.yearsOfExperience.trim();
  const hasWorkYears = Boolean(years && years !== "0");

  if (doc.language === "id") {
    const sourceClause = source ? ` yang saya temukan melalui ${source}` : "";
    if (
      doc.careerSituation === "fresh-graduate" ||
      doc.careerSituation === "internship"
    ) {
      const eduPart = edu ? ` Sebagai lulusan atau mahasiswa ${edu}, saya` : " Saya";
      const prefix =
        doc.tone === "formal"
          ? `Melalui surat ini, saya bermaksud mengajukan lamaran untuk posisi ${role} di ${company}${sourceClause}.`
          : `Saya sangat antusias mengajukan lamaran untuk posisi ${role} di ${company}${sourceClause}.`;
      return doc.length === "short"
        ? prefix
        : `${prefix}${eduPart} memiliki minat kuat untuk berkontribusi secara langsung melalui proyek dan keterampilan teknis yang telah saya bangun.`;
    }
    if (doc.careerSituation === "career-switcher") {
      const prev = currentRole ? ` dengan latar belakang sebagai ${currentRole}` : "";
      return `Saya mengajukan lamaran untuk posisi ${role} di ${company}${sourceClause}${prev}. Perjalanan karier saya telah membentuk kemampuan analitis dan eksekusi yang siap saya terapkan pada peran baru ini.`;
    }
    const expPart = hasWorkYears
      ? ` dengan pengalaman ${years} tahun${currentRole ? ` sebagai ${currentRole}` : ""}`
      : currentRole
        ? ` sebagai ${currentRole}`
        : "";
    return `Saya menulis untuk menyampaikan ketertarikan saya pada posisi ${role} di ${company}${sourceClause}${expPart}. Saya siap berkontribusi langsung terhadap target tim Anda.`;
  }

  // English
  const sourceClause = source ? ` as advertised on ${source}` : "";
  if (doc.careerSituation === "fresh-graduate" || doc.careerSituation === "internship") {
    const opener =
      doc.tone === "enthusiastic"
        ? `I am excited to apply for the ${role} position at ${company}${sourceClause}.`
        : `I am writing to express my interest in the ${role} position at ${company}${sourceClause}.`;
    if (doc.length === "short") return opener;
    const eduClause = edu
      ? ` As a ${edu} candidate, I have built practical foundations through academic coursework and hands-on projects.`
      : " Through my academic coursework and hands-on projects, I have developed practical skills ready to contribute to your team.";
    return `${opener}${eduClause}`;
  }

  if (doc.careerSituation === "career-switcher") {
    const prevClause = currentRole
      ? ` Building on my background as a ${currentRole},`
      : "";
    return `I am writing to apply for the ${role} role at ${company}${sourceClause}.${prevClause} I bring transferable problem-solving skills and focused preparation to make an immediate impact.`;
  }

  const expPhrase = hasWorkYears
    ? ` with ${years} years of experience${currentRole ? ` as a ${currentRole}` : ""}`
    : currentRole
      ? ` as a ${currentRole}`
      : "";
  if (doc.tone === "concise") {
    return `I am applying for the ${role} role at ${company}${sourceClause}${expPhrase}.`;
  }
  return `I am pleased to apply for the ${role} position at ${company}${sourceClause}${expPhrase}. Your team's focus aligns closely with the work I have delivered and the impact I aim to create next.`;
}

function generateExperienceParagraph(doc: CoverLetterDocument): string {
  const skills = joinNaturalList(doc.background.technicalSkills, doc.language);
  const soft = joinNaturalList(doc.background.softSkills, doc.language);
  const certs = joinNaturalList(doc.background.certifications, doc.language);
  const experiences = doc.background.experiences;
  const achievements = doc.background.achievements.map((a) => a.trim()).filter(Boolean);
  const bestFit = doc.motivation.bestFitExperience.trim();
  const keyAch = doc.motivation.keyAchievement.trim();

  const parts: string[] = [];

  if (doc.language === "id") {
    if (experiences.length > 0) {
      const primary = experiences[0];
      const kindLabel =
        primary.type === "project"
          ? "proyek"
          : primary.type === "internship"
            ? "program magang"
            : primary.type === "volunteer"
              ? "kegiatan sukarela"
              : "peran";
      const highlight = primary.highlights.find((h) => h.trim()) ?? "";
      parts.push(
        `Pada ${kindLabel} ${primary.role}${primary.organization ? ` di ${primary.organization}` : ""}, ${highlight || "saya terlibat aktif dalam perencanaan dan penyelesaian tugas tim secara terstruktur."}`
      );
    } else if (bestFit) {
      parts.push(bestFit);
    }

    if (skills) {
      parts.push(
        `Saya terbiasa menggunakan ${skills}${soft ? `, serta mengedepankan ${soft}` : ""}.`
      );
    } else if (soft) {
      parts.push(`Dalam bekerja, saya mengedepankan ${soft}.`);
    }

    if (keyAch) {
      parts.push(keyAch);
    } else if (achievements.length > 0 && doc.length !== "short") {
      parts.push(`Salah satu pencapaian yang relevan adalah: ${achievements[0]}`);
    }

    if (certs && doc.length === "detailed") {
      parts.push(`Kualifikasi saya juga didukung oleh sertifikasi ${certs}.`);
    }

    if (parts.length === 0) {
      return "Saya memiliki komitmen tinggi untuk menerapkan keterampilan yang saya miliki serta berkolaborasi secara efektif dengan tim.";
    }
    return parts.join(" ");
  }

  // English
  if (experiences.length > 0) {
    const primary = experiences[0];
    const context =
      primary.type === "project"
        ? `During my ${primary.role}${primary.organization ? ` at ${primary.organization}` : ""}`
        : primary.type === "internship"
          ? `In my internship as ${primary.role}${primary.organization ? ` at ${primary.organization}` : ""}`
          : primary.type === "volunteer"
            ? `While serving as ${primary.role}${primary.organization ? ` with ${primary.organization}` : ""}`
            : `In my role as ${primary.role}${primary.organization ? ` at ${primary.organization}` : ""}`;
    const highlight = primary.highlights.find((h) => h.trim());
    if (highlight) {
      parts.push(`${context}, ${highlight.charAt(0).toLowerCase()}${highlight.slice(1)}`);
    } else {
      parts.push(
        `${context}, I contributed directly to delivering reliable outcomes with the team.`
      );
    }
  } else if (bestFit) {
    parts.push(bestFit);
  }

  if (skills) {
    parts.push(
      `My core toolkit includes ${skills}${soft ? `, complemented by ${soft}` : ""}.`
    );
  } else if (soft) {
    parts.push(`I bring strong ${soft} to collaborative environments.`);
  }

  if (keyAch) {
    parts.push(keyAch);
  } else if (achievements.length > 0 && doc.length !== "short") {
    parts.push(
      `Notably, ${achievements[0].charAt(0).toLowerCase()}${achievements[0].slice(1)}`
    );
  }

  if (certs && doc.length === "detailed") {
    parts.push(`I also hold certifications in ${certs}.`);
  }

  if (parts.length === 0) {
    return "I am eager to apply my foundational skills, learn quickly, and contribute reliably to your team's goals.";
  }

  return parts.join(" ");
}

function generateMotivationParagraph(doc: CoverLetterDocument): string {
  const company =
    doc.job.companyName.trim() ||
    (doc.language === "id" ? "perusahaan Anda" : "your organization");
  const whyRole = doc.motivation.whyRole.trim();
  const whyCompany = doc.motivation.whyCompany.trim();
  const valueProp = doc.motivation.valueProposition.trim();
  const switchReason = doc.motivation.careerSwitchReason.trim();

  const parts: string[] = [];

  if (doc.language === "id") {
    if (whyCompany) {
      parts.push(`Saya tertarik bergabung dengan ${company} karena ${whyCompany}.`);
    } else {
      parts.push(
        `Saya sangat menghargai visi dan standar kerja yang dibangun oleh ${company}.`
      );
    }
    if (whyRole) {
      parts.push(`Peran ini selaras dengan minat saya dalam ${whyRole}.`);
    }
    if (doc.careerSituation === "career-switcher" && switchReason) {
      parts.push(switchReason);
    }
    if (valueProp) {
      parts.push(
        `Dengan ${valueProp}, saya yakin dapat memberikan kontribusi yang bermakna bagi tim.`
      );
    }
    return parts.join(" ");
  }

  // English
  if (whyCompany) {
    parts.push(`I am particularly drawn to ${company} because of ${whyCompany}.`);
  } else {
    parts.push(
      `I admire ${company}'s work and would welcome the opportunity to contribute to your team.`
    );
  }
  if (whyRole) {
    parts.push(`This position aligns directly with my focus on ${whyRole}.`);
  }
  if (doc.careerSituation === "career-switcher" && switchReason) {
    parts.push(switchReason);
  }
  if (valueProp) {
    parts.push(
      `By bringing ${valueProp}, I aim to support your team's priorities from day one.`
    );
  }
  return parts.join(" ");
}

function generateClosingParagraph(doc: CoverLetterDocument): string {
  const company =
    doc.job.companyName.trim() || (doc.language === "id" ? "tim Anda" : "your team");
  if (doc.language === "id") {
    if (doc.tone === "concise") {
      return `Terima kasih atas waktu dan pertimbangan Bapak/Ibu. Saya siap mengikuti tahap wawancara untuk berdiskusi lebih lanjut.`;
    }
    return `Terima kasih atas perhatian dan waktu Bapak/Ibu dalam meninjau lamaran saya. Saya sangat berharap dapat berdiskusi lebih lanjut mengenai bagaimana saya dapat berkontribusi di ${company}.`;
  }

  if (doc.tone === "concise") {
    return `Thank you for your time and consideration. I welcome the chance to discuss how I can contribute to ${company}.`;
  }
  return `Thank you for considering my application. I would welcome the opportunity to discuss my background and how I can support ${company}'s goals in an interview.`;
}

export function generateSectionBody(
  doc: CoverLetterDocument,
  sectionId: DocumentSectionId
): string {
  switch (sectionId) {
    case "opening":
      return generateOpeningParagraph(doc);
    case "experience":
      return generateExperienceParagraph(doc);
    case "motivation":
      return generateMotivationParagraph(doc);
    case "closing":
      return generateClosingParagraph(doc);
  }
}

/**
 * Generates or updates document sections while respecting manual edits unless forced.
 */
export function generateCoverLetterSections(
  doc: CoverLetterDocument,
  forceOverwrite = false
): DocumentSection[] {
  return doc.sections.map((section) => {
    if (section.manuallyEdited && !forceOverwrite) {
      return section;
    }
    return {
      ...section,
      body: generateSectionBody(doc, section.id),
      manuallyEdited: false,
    };
  });
}

export function buildAchievementStatement(params: {
  language: DocumentLanguage;
  action: string;
  task: string;
  tools: string;
  result: string;
  metric?: string;
}): string {
  const action = params.action.trim();
  const task = params.task.trim();
  const tools = params.tools.trim();
  const result = params.result.trim();
  const metric = params.metric?.trim();

  if (!action) return "";

  if (params.language === "id") {
    const pieces = [action];
    if (task) pieces.push(`untuk ${task}`);
    if (tools) pieces.push(`menggunakan ${tools}`);
    if (result && metric) {
      pieces.push(`sehingga menghasilkan ${result} (${metric})`);
    } else if (result) {
      pieces.push(`yang menghasilkan ${result}`);
    } else if (metric) {
      pieces.push(`dengan capaian ${metric}`);
    }
    return `${pieces.join(" ")}.`;
  }

  const pieces = [action];
  if (task) pieces.push(task);
  if (tools) pieces.push(`using ${tools}`);
  if (result && metric) {
    pieces.push(`resulting in ${result} (${metric})`);
  } else if (result) {
    pieces.push(`resulting in ${result}`);
  } else if (metric) {
    pieces.push(`achieving ${metric}`);
  }
  return `${pieces.join(" ")}.`;
}

export interface ParagraphStarter {
  id: string;
  category: string;
  labelEn: string;
  labelId: string;
  textEn: string;
  textId: string;
}

export const OPENING_STARTERS: ParagraphStarter[] = [
  {
    id: "open-direct",
    category: "direct",
    labelEn: "Direct Professional",
    labelId: "Langsung & Profesional",
    textEn:
      "I am writing to apply for the [Target Position] role at [Company Name]. With a focus on delivering reliable results and collaborating across teams, I am excited about the opportunity to contribute.",
    textId:
      "Melalui surat ini, saya mengajukan lamaran untuk posisi [Posisi yang Dilamar] di [Nama Perusahaan]. Saya siap berkontribusi secara terstruktur dan berkolaborasi efektif dengan tim Anda.",
  },
  {
    id: "open-grad",
    category: "fresh-graduate",
    labelEn: "Fresh Graduate / Project-Focused",
    labelId: "Lulusan Baru / Berbasis Proyek",
    textEn:
      "I am excited to apply for the [Target Position] position at [Company Name]. Through my academic projects and hands-on technical practice, I have built a strong foundation ready to support your team.",
    textId:
      "Saya sangat antusias melamar posisi [Posisi yang Dilamar] di [Nama Perusahaan]. Melalui proyek akademik dan praktik langsung, saya telah membangun fondasi keterampilan yang siap mendukung tim Anda.",
  },
  {
    id: "open-switch",
    category: "career-switcher",
    labelEn: "Career Transition",
    labelId: "Transisi Karier",
    textEn:
      "I am applying for the [Target Position] role at [Company Name]. My previous experience has equipped me with transferable problem-solving and communication skills that align well with this transition.",
    textId:
      "Saya mengajukan lamaran untuk posisi [Posisi yang Dilamar] di [Nama Perusahaan]. Pengalaman saya sebelumnya membentuk kemampuan pemecahan masalah dan komunikasi yang relevan untuk peran ini.",
  },
];

export const CLOSING_STARTERS: ParagraphStarter[] = [
  {
    id: "close-formal",
    category: "formal",
    labelEn: "Formal Closing",
    labelId: "Penutup Resmi",
    textEn:
      "Thank you for your time and consideration. I look forward to the opportunity to discuss my qualifications in further detail.",
    textId:
      "Terima kasih atas waktu dan perhatian Bapak/Ibu. Saya berharap dapat berkesempatan mengikuti tahap wawancara untuk berdiskusi lebih lanjut.",
  },
  {
    id: "close-concise",
    category: "concise",
    labelEn: "Concise Closing",
    labelId: "Penutup Ringkas",
    textEn:
      "Thank you for reviewing my application. I would be glad to speak with you about how I can contribute to [Company Name].",
    textId:
      "Terima kasih telah meninjau lamaran saya. Saya siap berdiskusi mengenai kontribusi yang dapat saya berikan di [Nama Perusahaan].",
  },
];

export function generateApplicationEmail(
  doc: CoverLetterDocument,
  includeAttachmentNote: boolean
): { subject: string; body: string } {
  const role =
    doc.job.targetJobTitle.trim() || (doc.language === "id" ? "[Posisi]" : "[Position]");
  const name =
    doc.applicant.fullName.trim() ||
    (doc.language === "id" ? "[Nama Anda]" : "[Your Name]");
  const bodySections = doc.sections
    .filter((s) => s.enabled && s.body.trim())
    .map((s) => s.body.trim());

  if (doc.language === "id") {
    const subject = `Lamaran Pekerjaan: ${role} - ${name}`;
    const attachmentLine = includeAttachmentNote
      ? "\nSebagai bahan pertimbangan, saya lampirkan CV dan surat lamaran lengkap bersama email ini."
      : "";
    const contactLine = [doc.applicant.phone, doc.applicant.email, doc.applicant.linkedin]
      .filter(Boolean)
      .join(" | ");
    return {
      subject,
      body: `${doc.greeting}\n\n${bodySections.join("\n\n")}${attachmentLine}\n\n${doc.signOff}\n${name}${contactLine ? `\n${contactLine}` : ""}`,
    };
  }

  const subject = `Application for ${role} - ${name}`;
  const attachmentLine = includeAttachmentNote
    ? "\n\nPlease find my resume and full cover letter attached for your review."
    : "";
  const contactLine = [doc.applicant.phone, doc.applicant.email, doc.applicant.linkedin]
    .filter(Boolean)
    .join(" | ");
  return {
    subject,
    body: `${doc.greeting}\n\n${bodySections.join("\n\n")}${attachmentLine}\n\n${doc.signOff}\n${name}${contactLine ? `\n${contactLine}` : ""}`,
  };
}
