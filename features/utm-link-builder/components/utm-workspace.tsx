"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Link2,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { Snackbar } from "@/components/ui/snackbar";
import { TextAreaField, TextField } from "@/components/ui/text-field";
import { useSnackbar } from "@/hooks/use-snackbar";
import { useI18n } from "@/lib/i18n/context";
import { trackToolUsed } from "@/lib/browser/analytics";
import ui from "@/styles/shared/toolkit.module.css";
import s from "../styles.module.css";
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

const channelPresets: {
  id: string;
  destination: string;
  fields: CampaignFields;
}[] = [
  {
    id: "instagram",
    destination: "https://example.com/events?lang=id#schedule",
    fields: {
      source: "instagram",
      medium: "social",
      campaign: "campus-event",
      content: "story",
      term: "",
    },
  },
  {
    id: "newsletter",
    destination: "https://example.com/launch",
    fields: {
      source: "newsletter",
      medium: "email",
      campaign: "weekly-digest",
      content: "hero-cta",
      term: "",
    },
  },
  {
    id: "google",
    destination: "https://example.com/pricing",
    fields: {
      source: "google",
      medium: "cpc",
      campaign: "brand-search",
      content: "ad-v1",
      term: "developer tools",
    },
  },
  {
    id: "whatsapp",
    destination: "https://example.com/promo",
    fields: {
      source: "whatsapp",
      medium: "referral",
      campaign: "community-share",
      content: "group-chat",
      term: "",
    },
  },
];

const copy = {
  en: {
    title: "UTM Link Builder",
    presets: "Presets",
    presetNames: {
      instagram: "Instagram",
      newsletter: "Newsletter",
      google: "Google Ads",
      whatsapp: "WhatsApp",
    } as Record<string, string>,
    parametersSection: "Campaign Parameters",
    outputSection: "Generated Campaign URL",
    destination: "Destination URL",
    invalid: "Enter a full HTTP or HTTPS URL without login credentials.",
    labels: {
      source: "Source (utm_source)",
      medium: "Medium (utm_medium)",
      campaign: "Campaign (utm_campaign)",
      content: "Content (optional)",
      term: "Term (optional)",
    },
    placeholders: {
      source: "instagram, google, newsletter",
      medium: "social, cpc, email",
      campaign: "spring-launch",
      content: "hero-cta",
      term: "running-shoes",
    },
    link: "Campaign URL",
    outputPlaceholder: "Your tagged campaign URL will appear here...",
    hint: "Enter a destination, source, medium, and campaign. Existing tags are kept when a field is blank.",
    copy: "Copy link",
    copiedBtn: "Copied",
    copied: "Campaign link copied.",
    failed: "Could not copy. Select and copy the URL manually.",
    openUrl: "Open URL",
    example: "Try example",
    reset: "Reset",
    resetDone: "Cleared campaign fields.",
    readyStatus: "Campaign URL is ready ({count} active UTM tags).",
    pendingStatus:
      "Fill Destination URL, Source, Medium, and Campaign to generate a valid UTM link.",
    tagsCount: "{count} tags",
  },
  id: {
    title: "Pembuat Link UTM",
    presets: "Preset",
    presetNames: {
      instagram: "Instagram",
      newsletter: "Newsletter",
      google: "Google Ads",
      whatsapp: "WhatsApp",
    } as Record<string, string>,
    parametersSection: "Parameter Kampanye",
    outputSection: "URL Kampanye",
    destination: "URL Tujuan",
    invalid: "Masukkan URL HTTP atau HTTPS lengkap tanpa informasi login.",
    labels: {
      source: "Sumber (utm_source)",
      medium: "Medium (utm_medium)",
      campaign: "Kampanye (utm_campaign)",
      content: "Konten (opsional)",
      term: "Kata kunci (opsional)",
    },
    placeholders: {
      source: "instagram, google, newsletter",
      medium: "social, cpc, email",
      campaign: "promo-kampus",
      content: "tombol-utama",
      term: "kata-kunci",
    },
    link: "URL Kampanye",
    outputPlaceholder: "URL kampanye dengan parameter UTM akan muncul di sini...",
    hint: "Isi URL tujuan, sumber, medium, dan kampanye. Tag yang sudah ada dipertahankan jika kolomnya kosong.",
    copy: "Salin link",
    copiedBtn: "Tersalin",
    copied: "Link kampanye disalin.",
    failed: "Gagal menyalin. Pilih dan salin URL secara manual.",
    openUrl: "Buka URL",
    example: "Coba contoh",
    reset: "Reset",
    resetDone: "Kolom kampanye dikosongkan.",
    readyStatus: "URL kampanye siap ({count} tag UTM aktif).",
    pendingStatus:
      "Isi URL tujuan, Sumber, Medium, dan Kampanye untuk menghasilkan link UTM.",
    tagsCount: "{count} tag",
  },
};

export function UtmWorkspace() {
  const { locale } = useI18n();
  const labels = copy[locale];
  const [destination, setDestination] = useState("");
  const [fields, setFields] = useState(emptyFields);
  const [copied, setCopied] = useState(false);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const url = parseCampaignDestination(destination);
  const invalid = Boolean(destination.trim() && !url);
  const output = buildCampaignUrl(url, fields);

  const activeTags = output
    ? campaignFields
        .map((field) => {
          const val = new URL(output).searchParams.get(`utm_${field}`);
          return val ? { key: `utm_${field}`, value: val } : null;
        })
        .filter((item): item is { key: string; value: string } => item !== null)
    : [];

  async function copyLink() {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(output);
      trackToolUsed("utm-link-builder");
      setCopied(true);
      showSnackbar(labels.copied, "success");
    } catch {
      showSnackbar(labels.failed, "error");
    }
  }

  function applyPreset(preset: (typeof channelPresets)[number]) {
    setDestination(preset.destination);
    setFields(preset.fields);
    setCopied(false);
    trackToolUsed("utm-link-builder");
  }

  function handleReset() {
    setDestination("");
    setFields(emptyFields);
    setCopied(false);
    showSnackbar(labels.resetDone, "info");
  }

  return (
    <div className={`workspace-page page-width ${ui.toolkit} ${s.shell}`}>
      <ToolHeader
        toolSlug="utm-link-builder"
        title={labels.title}
        icon={<Link2 size={22} />}
      />

      <div className={`workspace-toolbar ${s.toolbar}`}>
        <div className="toolbar-group">
          <span className={s.presetLabel}>{labels.presets}</span>
          {channelPresets.map((preset) => (
            <ActionButton
              key={preset.id}
              size="sm"
              active={
                destination === preset.destination &&
                fields.source === preset.fields.source &&
                fields.medium === preset.fields.medium
              }
              onClick={() => applyPreset(preset)}
            >
              {labels.presetNames[preset.id]}
            </ActionButton>
          ))}
        </div>

        <div className="toolbar-group">
          <ActionButton
            size="sm"
            onClick={() => applyPreset(channelPresets[0])}
          >
            <Sparkles size={14} aria-hidden="true" />
            {labels.example}
          </ActionButton>
          <ActionButton size="sm" variant="ghost" onClick={handleReset}>
            <RotateCcw size={14} aria-hidden="true" />
            {labels.reset}
          </ActionButton>
        </div>
      </div>

      <div className={s.grid2}>
        <section className={s.panel} aria-label={labels.parametersSection}>
          <div className={s.panelHeader}>
            <span className={s.sectionPill}>{labels.parametersSection}</span>
          </div>

          <TextField
            variant="basic"
            mono
            type="url"
            label={labels.destination}
            placeholder="https://example.com/events"
            maxLength={8192}
            value={destination}
            error={invalid ? labels.invalid : undefined}
            onChange={(event) => {
              setDestination(event.target.value);
              setCopied(false);
            }}
          />

          <div className={s.fieldsGrid}>
            {campaignFields.map((field) => (
              <TextField
                key={field}
                variant="basic"
                label={labels.labels[field]}
                placeholder={labels.placeholders[field]}
                maxLength={256}
                fieldClassName={field === "campaign" ? s.fieldSpan2 : undefined}
                value={fields[field]}
                onChange={(event) => {
                  setFields({ ...fields, [field]: event.target.value });
                  setCopied(false);
                }}
              />
            ))}
          </div>
        </section>

        <section className={s.panel} aria-label={labels.outputSection}>
          <div className={s.panelHeader}>
            <span className={`${s.sectionPill} ${s.sectionPillGreen}`}>
              {labels.outputSection}
            </span>
            {activeTags.length > 0 && (
              <span className={s.metaPill}>
                {labels.tagsCount.replace("{count}", String(activeTags.length))}
              </span>
            )}
          </div>

          <TextAreaField
            variant="basic"
            mono
            readOnly
            label={labels.link}
            placeholder={labels.outputPlaceholder}
            className={s.outputArea}
            value={output}
          />

          {activeTags.length > 0 && (
            <div className={s.tagList}>
              {activeTags.map((tag) => (
                <span key={tag.key} className={s.tagPill}>
                  <span className={s.tagKey}>{tag.key}=</span>
                  <span>{tag.value}</span>
                </span>
              ))}
            </div>
          )}

          <div className={s.panelFooter}>
            <p className={s.hintText}>{labels.hint}</p>
            <div className={s.panelActions}>
              <ActionButton
                variant="primary"
                size="sm"
                success={copied && !!snackbar}
                disabled={!output}
                onClick={copyLink}
              >
                {copied && snackbar ? (
                  <Check size={14} aria-hidden="true" />
                ) : (
                  <Copy size={14} aria-hidden="true" />
                )}
                {copied && snackbar ? labels.copiedBtn : labels.copy}
              </ActionButton>
              {output && (
                <ActionButton
                  variant="secondary"
                  size="sm"
                  onClick={() => window.open(output, "_blank", "noopener,noreferrer")}
                >
                  <ExternalLink size={14} aria-hidden="true" />
                  {labels.openUrl}
                </ActionButton>
              )}
            </div>
          </div>
        </section>
      </div>

      <Alert
        variant={invalid ? "error" : output ? "success" : "info"}
        className={s.statusAlert}
      >
        {invalid
          ? labels.invalid
          : output
            ? labels.readyStatus.replace("{count}", String(activeTags.length))
            : labels.pendingStatus}
      </Alert>

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
