"use client";

import { TextField, TextAreaField } from "@/components/ui/text-field";
import { useRef, useState } from "react";
import { Download, IdCard, Printer, Sparkles } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { useI18n } from "@/lib/i18n/context";
import { trackToolUsed } from "@/lib/browser/analytics";
import { downloadBlob } from "@/lib/browser/download";
import ui from "@/styles/shared/toolkit.module.css";
import { createCvDocx, cvLines, cvSections, type CvDraft } from "../lib/cv";
import styles from "./cv-workspace.module.css";
import { printCv } from "../lib/print-cv";

const emptyDraft: CvDraft = {
  name: "",
  contact: "",
  summary: "",
  experience: "",
  education: "",
  skills: "",
};

const copy = {
  en: {
    title: "CV Builder",
    name: "Full name",
    contact: "Contact details",
    sections: {
      summary: "Summary",
      experience: "Experience & projects",
      education: "Education",
      skills: "Skills",
    },
    preview: "CV preview",
    empty: "Enter your name and add the sections you want to include.",
    docx: "Download Word",
    print: "Print / Save as PDF",
    failed: "Could not export the CV. Please try again.",
    example: "Try example",
    printHint:
      "Choose Save as PDF in your browser’s print dialog. Turn off headers and footers if they are enabled.",
    sample: {
      name: "Dara Pratama",
      contact: "Bandung · dara@example.com",
      summary: "Information systems student interested in data analysis and research.",
      experience:
        "Campus survey project | 2026\nCleaned 320 responses and presented the findings to the project team.",
      education: "BSc Information Systems | 2023–present",
      skills: "Excel, SQL, data visualization",
    },
  },
  id: {
    title: "Pembuat CV",
    name: "Nama lengkap",
    contact: "Informasi kontak",
    sections: {
      summary: "Ringkasan",
      experience: "Pengalaman dan proyek",
      education: "Pendidikan",
      skills: "Keahlian",
    },
    preview: "Pratinjau CV",
    empty: "Isi nama dan tambahkan bagian yang ingin dicantumkan.",
    docx: "Unduh Word",
    print: "Cetak / Simpan sebagai PDF",
    failed: "CV gagal diekspor. Coba lagi.",
    example: "Coba contoh",
    printHint:
      "Pilih Simpan sebagai PDF di dialog cetak browser. Nonaktifkan header dan footer jika aktif.",
    sample: {
      name: "Dara Pratama",
      contact: "Bandung · dara@example.com",
      summary: "Mahasiswa sistem informasi yang tertarik pada analisis data dan riset.",
      experience:
        "Proyek survei kampus | 2026\nMembersihkan 320 respons dan mempresentasikan hasil kepada tim.",
      education: "S1 Sistem Informasi | 2023–sekarang",
      skills: "Excel, SQL, visualisasi data",
    },
  },
};

export function CvWorkspace() {
  const { locale } = useI18n();
  const labels = copy[locale];
  const [draft, setDraft] = useState(emptyDraft);
  const [exporting, setExporting] = useState<"docx" | "print" | null>(null);
  const preview = useRef<HTMLDivElement>(null);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();
  const name = draft.name.trim();

  function update(field: keyof CvDraft, value: string) {
    setDraft((previous) => ({ ...previous, [field]: value }));
  }

  async function exportCv(format: "docx" | "print") {
    if (!name || !preview.current || exporting) return;
    setExporting(format);
    try {
      if (format === "docx") {
        const blob = await createCvDocx(draft, labels.sections);
        const filename = name.replace(/[<>:"/\\|?*\p{Cc}]/gu, "-").replace(/[. ]+$/g, "");
        downloadBlob(blob, `${filename || "resume"}-CV.docx`);
      } else {
        printCv(preview.current, `${name} - CV`);
      }
      trackToolUsed("cv-builder");
    } catch {
      showSnackbar(labels.failed, "error");
    } finally {
      setExporting(null);
    }
  }

  return (
    <section className={`workspace-page page-width ${ui.toolkit}`}>
      <ToolHeader title={labels.title} icon={<IdCard size={24} />} />
      <div className={ui.layout}>
        <div className={`${ui.panel} ${ui.stack}`}>
          <TextField
            value={draft.name}
            maxLength={100}
            autoComplete="name"
            onChange={(event) => update("name", event.target.value)}
            label={labels.name}
            fieldClassName={ui.field}
          />
          <TextField
            value={draft.contact}
            maxLength={240}
            onChange={(event) => update("contact", event.target.value)}
            label={labels.contact}
            fieldClassName={ui.field}
          />
          {cvSections.map((section) => (
            <label className={ui.field} key={section}>
              {labels.sections[section]}
              <TextAreaField
                value={draft[section]}
                maxLength={4000}
                rows={3}
                onChange={(event) => update(section, event.target.value)}
                standalone
              />
            </label>
          ))}
          <div className={ui.row}>
            <ActionButton
              onClick={() => setDraft(labels.sample)}
              disabled={Boolean(exporting)}
            >
              <Sparkles size={16} aria-hidden="true" /> {labels.example}
            </ActionButton>
          </div>
        </div>

        <div className={`${ui.panel} ${ui.stack}`}>
          <h2>{labels.preview}</h2>
          {name ? (
            <div ref={preview} className={styles.paper}>
              <h2 className={styles.name}>{name}</h2>
              {draft.contact.trim() && <p>{draft.contact.trim()}</p>}
              {cvSections.map((section) => {
                const lines = cvLines(draft[section]);
                if (!lines.length) return null;
                return (
                  <section key={section}>
                    <h3>{labels.sections[section]}</h3>
                    {lines.map((line, index) => (
                      <p key={index}>{line}</p>
                    ))}
                  </section>
                );
              })}
            </div>
          ) : (
            <p className={ui.hint}>{labels.empty}</p>
          )}
          <div className={ui.row}>
            <ActionButton
              variant="primary"
              disabled={!name || Boolean(exporting)}
              loading={exporting === "docx"}
              onClick={() => exportCv("docx")}
            >
              <Download size={16} aria-hidden="true" /> {labels.docx}
            </ActionButton>
            <ActionButton
              disabled={!name || Boolean(exporting)}
              loading={exporting === "print"}
              onClick={() => exportCv("print")}
            >
              <Printer size={16} aria-hidden="true" /> {labels.print}
            </ActionButton>
          </div>
          <p className={ui.hint}>{labels.printHint}</p>
        </div>
      </div>
      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </section>
  );
}
