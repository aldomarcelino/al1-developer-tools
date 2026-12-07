"use client";

import { useState } from "react";
import { Copy, Link2, Sparkles } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { useI18n } from "@/lib/i18n/context";
import { trackToolUsed } from "@/lib/browser/analytics";
import ui from "@/styles/shared/toolkit.module.css";
import {
  buildCampaignUrl,
  campaignFields,
  parseCampaignDestination,
  type CampaignFields,
} from "../lib/campaign-url";

const emptyFields: CampaignFields = {
  source: "",
  medium: "",
  campaign: "",
  content: "",
  term: "",
};
const exampleFields: CampaignFields = {
  source: "instagram",
  medium: "social",
  campaign: "campus-event",
  content: "story",
  term: "",
};

const copy = {
  en: {
    title: "UTM Link Builder",
    destination: "Destination URL",
    invalid: "Enter a full HTTP or HTTPS URL without login credentials.",
    labels: {
      source: "Source",
      medium: "Medium",
      campaign: "Campaign",
      content: "Content (optional)",
      term: "Term (optional)",
    },
    link: "Campaign URL",
    hint: "Enter a destination, source, medium, and campaign. Existing tags are kept when a field is blank.",
    copy: "Copy link",
    copied: "Campaign link copied.",
    failed: "Could not copy. Select and copy the URL manually.",
    example: "Try example",
  },
  id: {
    title: "Pembuat Link UTM",
    destination: "URL tujuan",
    invalid: "Masukkan URL HTTP atau HTTPS lengkap tanpa informasi login.",
    labels: {
      source: "Sumber",
      medium: "Medium",
      campaign: "Kampanye",
      content: "Konten (opsional)",
      term: "Kata kunci (opsional)",
    },
    link: "URL kampanye",
    hint: "Isi URL tujuan, sumber, medium, dan kampanye. Tag yang sudah ada dipertahankan jika kolomnya kosong.",
    copy: "Salin link",
    copied: "Link kampanye disalin.",
    failed: "Gagal menyalin. Pilih dan salin URL secara manual.",
    example: "Coba contoh",
  },
};

export function UtmWorkspace() {
  const { locale } = useI18n();
  const labels = copy[locale];
  const [destination, setDestination] = useState("");
  const [fields, setFields] = useState(emptyFields);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();
  const url = parseCampaignDestination(destination);
  const invalid = Boolean(destination.trim() && !url);
  const output = buildCampaignUrl(url, fields);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(output);
      trackToolUsed("utm-link-builder");
      showSnackbar(labels.copied);
    } catch {
      showSnackbar(labels.failed, "error");
    }
  }

  return (
    <section className={`workspace-page page-width ${ui.toolkit}`}>
      <ToolHeader title={labels.title} icon={<Link2 size={24} />} />
      <div className={ui.layout}>
        <div className={`${ui.panel} ${ui.stack}`}>
          <label className={ui.field}>
            {labels.destination}
            <input
              type="url"
              value={destination}
              placeholder="https://example.com/events"
              maxLength={8192}
              onChange={(event) => setDestination(event.target.value)}
              aria-invalid={invalid}
              aria-describedby={invalid ? "utm-url-error" : undefined}
            />
            {invalid && (
              <span id="utm-url-error" className={ui.error}>
                {labels.invalid}
              </span>
            )}
          </label>
          <div className={ui.row}>
            {campaignFields.map((field) => (
              <label key={field} className={ui.field}>
                {labels.labels[field]}
                <input
                  type="text"
                  value={fields[field]}
                  maxLength={256}
                  onChange={(event) =>
                    setFields({ ...fields, [field]: event.target.value })
                  }
                />
              </label>
            ))}
          </div>
          <div className={ui.row}>
            <ActionButton
              onClick={() => {
                setDestination("https://example.com/events?lang=id#schedule");
                setFields(exampleFields);
              }}
            >
              <Sparkles size={16} aria-hidden="true" /> {labels.example}
            </ActionButton>
          </div>
        </div>
        <div className={`${ui.panel} ${ui.stack}`}>
          <label className={ui.field}>
            {labels.link}
            <textarea rows={5} readOnly value={output} aria-describedby="utm-hint" />
          </label>
          <p className={ui.hint} id="utm-hint">
            {labels.hint}
          </p>
          <div className={ui.row}>
            <ActionButton variant="primary" disabled={!output} onClick={copyLink}>
              <Copy size={16} aria-hidden="true" /> {labels.copy}
            </ActionButton>
          </div>
        </div>
      </div>
      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </section>
  );
}
