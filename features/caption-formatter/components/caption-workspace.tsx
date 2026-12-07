"use client";

import { useMemo, useState } from "react";
import { Copy, MessageSquareText, Sparkles } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { useI18n } from "@/lib/i18n/context";
import { trackToolUsed } from "@/lib/browser/analytics";
import ui from "@/styles/shared/toolkit.module.css";
import { formatCaption } from "../lib/caption";

const copy = {
  en: {
    title: "Social Caption Formatter",
    draft: "Caption draft",
    tags: "Extra hashtags",
    tagsHint: "Separate tags with spaces or commas. The # is optional.",
    invalid: "Use only letters, numbers, or underscores in hashtags.",
    preview: "Formatted caption",
    copy: "Copy caption",
    copied: "Caption copied.",
    failed: "Could not copy. Select and copy the caption manually.",
    example: "Try example",
    sample: "Behind the scenes of our campus event.\n\n\nThanks for coming! #Campus",
    sampleTags: "#campus #StudentLife",
    stats: (characters: number, tags: number) =>
      `${characters} characters · ${tags} unique hashtags`,
  },
  id: {
    title: "Rapikan Caption Media Sosial",
    draft: "Draf caption",
    tags: "Hashtag tambahan",
    tagsHint: "Pisahkan dengan spasi atau koma. Tanda # boleh dihilangkan.",
    invalid: "Gunakan hanya huruf, angka, atau garis bawah pada hashtag.",
    preview: "Caption siap disalin",
    copy: "Salin caption",
    copied: "Caption disalin.",
    failed: "Gagal menyalin. Pilih dan salin caption secara manual.",
    example: "Coba contoh",
    sample: "Di balik layar acara kampus kami.\n\n\nTerima kasih sudah datang! #Kampus",
    sampleTags: "#kampus #AcaraKampus",
    stats: (characters: number, tags: number) =>
      `${characters} karakter · ${tags} hashtag unik`,
  },
};

export function CaptionWorkspace() {
  const { locale } = useI18n();
  const labels = copy[locale];
  const [draft, setDraft] = useState("");
  const [tags, setTags] = useState("");
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();
  const result = useMemo(() => formatCaption(draft, tags), [draft, tags]);

  async function copyCaption() {
    try {
      await navigator.clipboard.writeText(result.text);
      trackToolUsed("caption-formatter");
      showSnackbar(labels.copied);
    } catch {
      showSnackbar(labels.failed, "error");
    }
  }

  return (
    <section className={`workspace-page page-width ${ui.toolkit}`}>
      <ToolHeader title={labels.title} icon={<MessageSquareText size={24} />} />
      <div className={ui.layout}>
        <div className={`${ui.panel} ${ui.stack}`}>
          <label className={ui.field}>
            {labels.draft}
            <textarea
              rows={8}
              value={draft}
              maxLength={10000}
              onChange={(event) => setDraft(event.target.value)}
            />
          </label>
          <label className={ui.field}>
            {labels.tags}
            <input
              value={tags}
              maxLength={2000}
              onChange={(event) => setTags(event.target.value)}
              aria-invalid={result.invalidTags}
              aria-describedby="caption-tags-hint"
            />
            <span
              id="caption-tags-hint"
              className={result.invalidTags ? ui.error : ui.hint}
            >
              {result.invalidTags ? labels.invalid : labels.tagsHint}
            </span>
          </label>
          <div className={ui.row}>
            <ActionButton
              onClick={() => {
                setDraft(labels.sample);
                setTags(labels.sampleTags);
              }}
            >
              <Sparkles size={16} aria-hidden="true" /> {labels.example}
            </ActionButton>
          </div>
        </div>
        <div className={`${ui.panel} ${ui.stack}`}>
          <label className={ui.field}>
            {labels.preview}
            <textarea rows={8} readOnly value={result.text} />
          </label>
          <p className={ui.hint}>
            {labels.stats(result.characters, result.hashtagCount)}
          </p>
          <div className={ui.row}>
            <ActionButton
              variant="primary"
              disabled={!result.text || result.invalidTags}
              onClick={copyCaption}
            >
              <Copy size={16} aria-hidden="true" /> {labels.copy}
            </ActionButton>
          </div>
        </div>
      </div>
      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </section>
  );
}
