"use client";

import { useMemo, useState } from "react";
import { Check, Copy, MessageSquareText, Sparkles, Trash2 } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { Snackbar } from "@/components/ui/snackbar";
import { TextAreaField, TextField } from "@/components/ui/text-field";
import { useSnackbar } from "@/hooks/use-snackbar";
import { useI18n } from "@/lib/i18n/context";
import { trackToolUsed } from "@/lib/browser/analytics";
import { formatCaption } from "../lib/caption";
import styles from "../styles.module.css";

const copy = {
  en: {
    title: "Social Caption Formatter",
    inputTitle: "Draft & Hashtags",
    draft: "Caption draft",
    draftPlaceholder: "Write or paste your social media caption here...",
    tags: "Extra hashtags",
    tagsPlaceholder: "#campus #StudentLife",
    tagsHint: "Separate tags with spaces or commas. The # is optional.",
    invalid: "Use only letters, numbers, or underscores in hashtags.",
    preview: "Formatted caption",
    copy: "Copy caption",
    copied: "Caption copied.",
    copiedBtn: "Copied",
    failed: "Could not copy. Select and copy the caption manually.",
    example: "Try example",
    exampleLoaded: "Example caption loaded.",
    clear: "Clear",
    cleared: "Caption cleared.",
    sample: "Behind the scenes of our campus event.\n\n\nThanks for coming! #Campus",
    sampleTags: "#campus #StudentLife",
    statChars: "Characters",
    statTags: "Unique Tags",
    statIg: "IG Limit",
    hashtagLimitWarn:
      "You have more than 30 hashtags. Instagram captions allow up to 30 hashtags per post.",
    infoNotice:
      "Normalizes extra blank lines, deduplicates hashtags case-insensitively, and formats locally in your browser.",
  },
  id: {
    title: "Rapikan Caption Media Sosial",
    inputTitle: "Draf & Hashtag",
    draft: "Draf caption",
    draftPlaceholder: "Tulis atau tempel draf caption media sosial Anda di sini...",
    tags: "Hashtag tambahan",
    tagsPlaceholder: "#kampus #AcaraKampus",
    tagsHint: "Pisahkan dengan spasi atau koma. Tanda # boleh dihilangkan.",
    invalid: "Gunakan hanya huruf, angka, atau garis bawah pada hashtag.",
    preview: "Caption siap disalin",
    copy: "Salin caption",
    copied: "Caption disalin.",
    copiedBtn: "Disalin",
    failed: "Gagal menyalin. Pilih dan salin caption secara manual.",
    example: "Coba contoh",
    exampleLoaded: "Contoh caption dimuat.",
    clear: "Bersihkan",
    cleared: "Caption dibersihkan.",
    sample: "Di balik layar acara kampus kami.\n\n\nTerima kasih sudah datang! #Kampus",
    sampleTags: "#kampus #AcaraKampus",
    statChars: "Karakter",
    statTags: "Hashtag Unik",
    statIg: "Batas IG",
    hashtagLimitWarn:
      "Jumlah hashtag lebih dari 30. Caption Instagram maksimal mendukung 30 hashtag per postingan.",
    infoNotice:
      "Merapikan baris kosong berlebih, menghapus duplikat hashtag, dan memformat secara lokal di browser.",
  },
};

export function CaptionWorkspace() {
  const { locale } = useI18n();
  const labels = copy[locale];
  const [draft, setDraft] = useState(() => labels.sample);
  const [tags, setTags] = useState(() => labels.sampleTags);
  const [copiedFlag, setCopiedFlag] = useState(false);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();
  const result = useMemo(() => formatCaption(draft, tags), [draft, tags]);

  async function copyCaption() {
    try {
      await navigator.clipboard.writeText(result.text);
      trackToolUsed("caption-formatter");
      setCopiedFlag(true);
      setTimeout(() => setCopiedFlag(false), 1800);
      showSnackbar(labels.copied, "success");
    } catch {
      showSnackbar(labels.failed, "error");
    }
  }

  return (
    <section className={`workspace-page page-width ${styles.scope}`}>
      <ToolHeader title={labels.title} icon={<MessageSquareText size={24} />} />

      <div className={styles.topBar}>
        <div className={styles.topBarGroup}>
          <ActionButton
            variant="secondary"
            size="sm"
            onClick={() => {
              setDraft(labels.sample);
              setTags(labels.sampleTags);
              showSnackbar(labels.exampleLoaded, "info");
            }}
          >
            <Sparkles size={14} aria-hidden="true" /> {labels.example}
          </ActionButton>
          <ActionButton
            variant="primary"
            size="sm"
            success={copiedFlag}
            disabled={!result.text || result.invalidTags}
            onClick={copyCaption}
          >
            {copiedFlag ? (
              <Check size={14} aria-hidden="true" />
            ) : (
              <Copy size={14} aria-hidden="true" />
            )}
            {copiedFlag ? labels.copiedBtn : labels.copy}
          </ActionButton>
        </div>

        <ActionButton
          variant="danger"
          size="sm"
          disabled={!draft && !tags}
          onClick={() => {
            setDraft("");
            setTags("");
            showSnackbar(labels.cleared, "info");
          }}
        >
          <Trash2 size={14} aria-hidden="true" /> {labels.clear}
        </ActionButton>
      </div>

      <div className={styles.layout}>
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <span className={styles.cardTitleGroup}>
              <span className={`${styles.partDot} ${styles.partDotInput}`} aria-hidden="true" />
              <h2>{labels.inputTitle}</h2>
            </span>
          </div>
          <div className={styles.cardBody}>
            <TextAreaField
              variant="basic"
              label={labels.draft}
              placeholder={labels.draftPlaceholder}
              fieldClassName={styles.editorField}
              className={styles.editorTextarea}
              value={draft}
              maxLength={10000}
              onChange={(event) => setDraft(event.target.value)}
            />
            <TextField
              variant="basic"
              mono
              label={labels.tags}
              placeholder={labels.tagsPlaceholder}
              value={tags}
              maxLength={2000}
              onChange={(event) => setTags(event.target.value)}
              error={result.invalidTags ? labels.invalid : null}
              hint={!result.invalidTags ? labels.tagsHint : undefined}
            />
          </div>
        </div>

        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <span className={styles.cardTitleGroup}>
              <span className={`${styles.partDot} ${styles.partDotOutput}`} aria-hidden="true" />
              <h2>{labels.preview}</h2>
            </span>
            <ActionButton
              variant="ghost"
              size="sm"
              iconOnly
              success={copiedFlag}
              disabled={!result.text || result.invalidTags}
              onClick={copyCaption}
              title={labels.copy}
              aria-label={labels.copy}
            >
              {copiedFlag ? <Check size={14} /> : <Copy size={14} />}
            </ActionButton>
          </div>
          <div className={styles.cardBody}>
            <TextAreaField
              variant="basic"
              label={labels.preview}
              hideLabel
              fieldClassName={styles.editorField}
              className={styles.editorTextarea}
              readOnly
              value={result.text}
            />
            <div className={styles.statsGrid}>
              <div className={styles.statCard}>
                <span className={styles.statLabel}>{labels.statChars}</span>
                <span className={styles.statValue}>{result.characters}</span>
              </div>
              <div className={styles.statCard}>
                <span className={styles.statLabel}>{labels.statTags}</span>
                <span className={styles.statValue}>{result.hashtagCount}</span>
              </div>
              <div className={styles.statCard}>
                <span className={styles.statLabel}>{labels.statIg}</span>
                <span className={styles.statValue}>{result.characters}/2200</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className={styles.statusAlert}>
        {result.invalidTags ? (
          <Alert variant="error">{labels.invalid}</Alert>
        ) : result.hashtagCount > 30 ? (
          <Alert variant="warning">{labels.hashtagLimitWarn}</Alert>
        ) : (
          <Alert variant="info">{labels.infoNotice}</Alert>
        )}
      </div>

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </section>
  );
}
