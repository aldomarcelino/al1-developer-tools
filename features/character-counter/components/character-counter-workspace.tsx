"use client";

import { useToolText } from "@/hooks/use-tool-file";
import { TextAreaField } from "@/components/ui/text-field";
import { useMemo, useRef, useState } from "react";
import {
  Check,
  ClipboardPaste,
  Copy,
  FileText,
  TextCursorInput,
  Trash2,
  Undo2,
} from "lucide-react";
import { trackToolUsed } from "@/lib/browser/analytics";
import { countText } from "@/features/character-counter/lib/character-count";
import { useI18n } from "@/lib/i18n/context";
import { useSnackbar } from "@/hooks/use-snackbar";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { Snackbar } from "@/components/ui/snackbar";
import styles from "../styles.module.css";

const sample =
  "Hello, Ramupod! 👋\nA little clarity. More room to build.\nTry café, 你好, or a family emoji: 👨‍👩‍👧‍👦";
const maxLength = 200_000;

export function CharacterCounterWorkspace() {
  const { locale, t } = useI18n();
  const labels = t.characterCounter;
  const format = (value: number) =>
    value.toLocaleString(locale === "id" ? "id-ID" : "en-US");
  const [text, setText] = useState("");
  const [copied, setCopied] = useState(false);
  const [clearedText, setClearedText] = useState<string | null>(null);
  const [pending, setPending] = useState<"paste" | "copy" | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();
  const counts = useMemo(() => countText(text), [text]);

  async function paste() {
    setPending("paste");
    try {
      const value = await navigator.clipboard.readText();
      if (!value) {
        showSnackbar(labels.emptyClipboard, "info");
        return;
      }
      setText(value.slice(0, maxLength));
      trackToolUsed("character-counter");
      setClearedText(null);
      setCopied(false);
      input.current?.focus();
      showSnackbar(
        value.length > maxLength ? labels.pasteTruncated : labels.pasted,
        value.length > maxLength ? "info" : "success"
      );
    } catch {
      showSnackbar(labels.pasteFailed, "error");
      input.current?.focus();
    } finally {
      setPending(null);
    }
  }

  async function copy() {
    setPending("copy");
    try {
      await navigator.clipboard.writeText(text);
      trackToolUsed("character-counter");
      setCopied(true);
      showSnackbar(labels.copiedNotice, "success");
    } catch {
      showSnackbar(labels.copyFailed, "error");
    } finally {
      setPending(null);
    }
  }

  useToolText("character-counter", setText);

  return (
    <div className={`workspace-page page-width character-counter ${styles.scope}`}>
      <ToolHeader
        toolSlug="character-counter"
        title="Character Counter"
        icon={<TextCursorInput size={22} />}
      />

      <div className="counter-layout">
        <section className="counter-editor" aria-label={labels.input}>
          <div className="counter-toolbar">
            <label htmlFor="counter-text" className="counter-section-pill">
              {labels.text}
            </label>
            <div className="counter-actions" role="group" aria-label={labels.actions}>
              <ActionButton
                variant="primary"
                size="sm"
                loading={pending === "paste"}
                disabled={pending !== null}
                onClick={paste}
              >
                <ClipboardPaste size={14} aria-hidden="true" />
                {labels.paste}
              </ActionButton>
              <ActionButton
                variant="secondary"
                size="sm"
                loading={pending === "copy"}
                success={copied && !!snackbar}
                disabled={!text || pending !== null}
                onClick={copy}
              >
                {copied && snackbar ? (
                  <Check size={14} aria-hidden="true" />
                ) : (
                  <Copy size={14} aria-hidden="true" />
                )}
                {copied && snackbar ? labels.copied : labels.copy}
              </ActionButton>
              <ActionButton
                variant="ghost"
                size="sm"
                dangerHover
                disabled={!text || pending !== null}
                onClick={() => {
                  setClearedText(text);
                  setText("");
                  setCopied(false);
                  showSnackbar(labels.cleared, "info");
                }}
              >
                <Trash2 size={14} aria-hidden="true" />
                {labels.clear}
              </ActionButton>
            </div>
          </div>

          <TextAreaField
            id="counter-text"
            ref={input}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              if (event.target.value) trackToolUsed("character-counter");
              setCopied(false);
              setClearedText(null);
            }}
            maxLength={maxLength}
            placeholder={labels.placeholder}
            spellCheck={false}
            aria-describedby="counter-limit"
            standalone
          />

          <div className="counter-editor-footer">
            <span id="counter-limit">
              {format(text.length)} / {format(maxLength)} {labels.utf16}
            </span>
            <ActionButton
              variant="ghost"
              size="sm"
              disabled={pending !== null}
              onClick={() => {
                setText(locale === "id" ? labels.sample : sample);
                setClearedText(null);
                setCopied(false);
                input.current?.focus();
                showSnackbar(labels.sampleLoaded, "success");
              }}
            >
              <FileText size={14} aria-hidden="true" />
              {labels.tryExample}
            </ActionButton>
          </div>
        </section>

        <aside className="counter-results" aria-label={labels.results}>
          <div className="counter-total">
            <span className="counter-eyebrow">{labels.eyebrow}</span>
            <strong>{format(counts.characters)}</strong>
            <span>{labels.characters}</span>
            <p>{labels.charactersHint}</p>
          </div>
          <dl className="counter-stat-grid">
            {(
              [
                [labels.withoutSpaces, counts.withoutWhitespace],
                [labels.words, counts.words],
                [labels.lines, counts.lines],
                [labels.bytes, counts.bytes],
              ] as const
            ).map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{format(value)}</dd>
              </div>
            ))}
          </dl>
          <div className="counter-technical">
            <span>
              <span>{labels.unicode}</span>
              <strong>{format(counts.codePoints)}</strong>
            </span>
            <span>
              <span>{labels.utf16}</span>
              <strong>{format(counts.codeUnits)}</strong>
            </span>
          </div>
        </aside>
      </div>

      {clearedText !== null && !text && (
        <Alert
          variant="info"
          className={styles.undoAlert}
          action={
            <ActionButton
              size="sm"
              onClick={() => {
                setText(clearedText);
                setClearedText(null);
                showSnackbar(labels.restored, "success");
                input.current?.focus();
              }}
            >
              <Undo2 size={14} aria-hidden="true" />
              {labels.undo}
            </ActionButton>
          }
        >
          {labels.cleared}
        </Alert>
      )}

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
