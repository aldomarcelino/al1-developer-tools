"use client";

import { useMemo, useState } from "react";
import { Check, Copy, MessageSquareText, FileText, Trash2 } from "lucide-react";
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

export function CaptionWorkspace() {
  const { t } = useI18n();
  const labels = t.captionFormatter;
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
            <FileText size={14} aria-hidden="true" /> {labels.example}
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
              <span
                className={`${styles.partDot} ${styles.partDotInput}`}
                aria-hidden="true"
              />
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
              <span
                className={`${styles.partDot} ${styles.partDotOutput}`}
                aria-hidden="true"
              />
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
