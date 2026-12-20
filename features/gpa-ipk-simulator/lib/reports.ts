import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { calculateCumulativeMetrics, calculateSemesterMetrics } from "./calculators.ts";
import { formatGpa } from "./grading.ts";
import { restoreGpaWorkspace } from "./storage.ts";
import type { AcademicProfile, GpaWorkspaceData } from "./types.ts";

export function exportGpaJson(data: GpaWorkspaceData): string {
  return JSON.stringify(
    {
      ramupodTool: "gpa-ipk-simulator",
      exportedAt: new Date().toISOString(),
      ...data,
    },
    null,
    2
  );
}

export function parseGpaBackupJson(rawText: string): GpaWorkspaceData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error("Invalid JSON file.");
  }
  return restoreGpaWorkspace(parsed);
}

function csvCell(v: string | number | undefined): string {
  const s = v === undefined ? "" : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function exportProfileCoursesCsv(profile: AcademicProfile): string {
  const header = [
    "Semester",
    "Academic Year",
    "Semester Status",
    "Course Code",
    "Course Name",
    "Credits",
    "Grade",
    "Course Status",
  ].join(",");

  const rows: string[] = [];
  for (const sem of profile.semesters) {
    if (sem.entryMode === "summary") {
      rows.push(
        [
          csvCell(sem.name),
          csvCell(sem.academicYear),
          csvCell(sem.status),
          "",
          csvCell("Semester Summary"),
          csvCell(sem.summaryCredits ?? 0),
          csvCell(sem.summaryGpa ?? ""),
          "summary",
        ].join(",")
      );
    } else {
      for (const c of sem.courses) {
        rows.push(
          [
            csvCell(sem.name),
            csvCell(sem.academicYear),
            csvCell(sem.status),
            csvCell(c.code),
            csvCell(c.name),
            csvCell(c.credits),
            csvCell(c.grade),
            csvCell(c.status),
          ].join(",")
        );
      }
    }
  }
  return [header, ...rows].join("\n");
}

function sanitizePdfText(t: string): string {
  return t.replace(/[^\x20-\x7E\xA0-\xFF]/g, " ");
}

export async function generateAcademicSummaryPdf(
  profile: AcademicProfile,
  locale: "en" | "id" = "en"
): Promise<Blob> {
  const id = locale === "id";
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  let page = pdf.addPage([595.28, 841.89]);
  let y = 794;

  const line = (
    text: string,
    size = 10,
    isBold = false,
    color = rgb(0.08, 0.09, 0.09)
  ) => {
    if (y - size - 8 < 48) {
      page = pdf.addPage([595.28, 841.89]);
      y = 794;
    }
    page.drawText(sanitizePdfText(text), {
      x: 48,
      y,
      size,
      font: isBold ? bold : font,
      color,
    });
    y -= size + 6;
  };

  const cum = calculateCumulativeMetrics(profile.semesters, profile.policy);

  line(
    id
      ? "Ringkasan Perencanaan Akademik (Dokumen Tidak Resmi) - Ramupod"
      : "Unofficial Academic Planning Summary - Ramupod",
    14,
    true,
    rgb(0.95, 0.45, 0.05)
  );
  line(`${id ? "Profil:" : "Profile:"} ${profile.name}`, 10, true);
  line(
    `${id ? "IPK Saat Ini:" : "Current Cumulative GPA:"} ${formatGpa(
      cum.cumulativeGpa,
      locale
    )} / ${formatGpa(profile.policy.maxGpa, locale)} | ${
      id ? "SKS Lulus:" : "Earned Credits:"
    } ${cum.totalEarnedCredits}`,
    11,
    true
  );
  y -= 6;

  line(id ? "Riwayat Semester:" : "Semester History:", 12, true);
  for (const sem of profile.semesters) {
    const m = calculateSemesterMetrics(sem, profile.policy);
    line(
      `- ${sem.name} (${sem.academicYear}) [${sem.status}]: ${
        id ? "IPS" : "GPA"
      } ${formatGpa(m.gpa, locale)} | ${m.gpaBearingCredits} ${id ? "SKS" : "credits"}`,
      10
    );
  }
  y -= 8;

  if (profile.targets.length > 0) {
    line(id ? "Target Akademik:" : "Academic Targets:", 12, true);
    for (const tgt of profile.targets) {
      line(`- ${tgt.label}: ${formatGpa(tgt.targetGpa, locale)}`, 10);
    }
    y -= 8;
  }

  line(
    id
      ? "Catatan: Dokumen ini adalah alat bantu perencanaan akademik tidak resmi dan tidak menggantikan transkrip resmi universitas."
      : "Disclaimer: This is an unofficial academic planning summary and does not replace an official university transcript.",
    8,
    false,
    rgb(0.35, 0.35, 0.35)
  );

  const bytes = await pdf.save();
  return new Blob([bytes.buffer as ArrayBuffer], { type: "application/pdf" });
}
