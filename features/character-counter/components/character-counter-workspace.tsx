"use client";

import { trackToolUsed } from "@/lib/browser/analytics";

import styles from "../styles.module.css";

import { useMemo, useRef, useState } from "react";
import {
  Check,
  ClipboardPaste,
  Copy,
  LoaderCircle,
  Sparkles,
  TextCursorInput,
  Trash2,
  Undo2,
} from "lucide-react";
import { countText } from "@/features/character-counter/lib/character-count";
import { useI18n } from "@/lib/i18n/context";
import { ToolHeader } from "@/components/cummon/tool-header";

const sample =
  "Hello, Ramupod! 👋\nA little clarity. More room to build.\nTry café, 你好, or a family emoji: 👨‍👩‍👧‍👦";
const maxLength = 200_000;

export function CharacterCounterWorkspace() {
  const { locale, t } = useI18n();
  const labels = t.characterCounter;
  const format = (value: number) => value.toLocaleString(locale === "id" ? "id-ID" : "en-US");
  const [text, setText] = useState("");
  const [notice, setNotice] = useState("");
  const [clearedText, setClearedText] = useState<string | null>(null);
  const [pending, setPending] = useState<"paste" | "copy" | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const copied = notice === labels.copiedNotice;
  const counts = useMemo(() => countText(text), [text]);

  async function paste() {
    setPending("paste");
    try {
      const value = await navigator.clipboard.readText();
      if (!value) {
        setNotice(labels.emptyClipboard);
        return;
      }
      setText(value.slice(0, maxLength));
      if (value) trackToolUsed("character-counter");
      setClearedText(null);
      input.current?.focus();
      setNotice(
        value.length > maxLength
          ? labels.pasteTruncated
          : labels.pasted
      );
    } catch {
      setNotice(labels.pasteFailed);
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
      setNotice(labels.copiedNotice);
    } catch {
      setNotice(labels.copyFailed);
    } finally {
      setPending(null);
    }
  }

  return (
    <div className={`workspace-page page-width character-counter ${styles.scope}`}>
      <ToolHeader toolSlug="character-counter" title="Character Counter" icon={<TextCursorInput size={24} />} />
      <div className="counter-layout">
        <section className="counter-editor" aria-label={labels.input}>
          <div className="counter-toolbar">
            <label htmlFor="counter-text">{labels.text}</label>
            <div className="counter-actions" role="group" aria-label={labels.actions}>
              <button
                type="button"
                className="button primary counter-action"
                onClick={paste}
                disabled={pending !== null}
                aria-busy={pending === "paste"}
              >
                {pending === "paste" ? (
                  <LoaderCircle size={15} className="counter-spinner" />
                ) : (
                  <ClipboardPaste size={15} />
                )}
                {labels.paste}
              </button>
              <button
                type="button"
                className={`button counter-action${copied ? " is-copied" : ""}`}
                onClick={copy}
                disabled={!text || pending !== null}
                aria-busy={pending === "copy"}
              >
                {pending === "copy" ? (
                  <LoaderCircle size={15} className="counter-spinner" />
                ) : copied ? (
                  <Check size={15} />
                ) : (
                  <Copy size={15} />
                )}
                {copied ? labels.copied : labels.copy}
              </button>
              <button
                type="button"
                className="button counter-action counter-clear"

                onClick={() => {
                  setClearedText(text);
                  setText("");
                  setNotice(labels.cleared);
                }}
                disabled={!text || pending !== null}
              >
                <Trash2 size={15} /> {labels.clear}
              </button>
            </div>
          </div>
          <textarea
            id="counter-text"
            ref={input}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              if (event.target.value) trackToolUsed("character-counter");
              setNotice("");
              setClearedText(null);
            }}
            maxLength={maxLength}
            placeholder={labels.placeholder}
            spellCheck={false}
            aria-describedby="counter-limit"
          />
          <div className="counter-editor-footer">
            <span id="counter-limit">{format(text.length)} / {format(maxLength)} {labels.utf16}</span>
            <button
              type="button"
              className="counter-example"
              disabled={pending !== null}
              onClick={() => {
                setText(locale === "id" ? labels.sample : sample);
                setClearedText(null);
                input.current?.focus();
                setNotice(labels.sampleLoaded);
              }}
            >
              <Sparkles size={14} /> {labels.tryExample}
            </button>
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
      <div className="counter-feedback">
        <p className="counter-notice" role="status">
          {notice}
        </p>
        {clearedText !== null && !text && (
          <button
            type="button"
            className="counter-undo"
            onClick={() => {
              setText(clearedText);
              setClearedText(null);
              setNotice(labels.restored);
              input.current?.focus();
            }}
          >
            <Undo2 size={14} /> {labels.undo}
          </button>
        )}
      </div>
    </div>
  );
}
