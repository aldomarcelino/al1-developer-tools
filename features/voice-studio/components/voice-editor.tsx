"use client";

import React, { useCallback, useMemo } from "react";
import { Copy, Trash2, Download, ArrowRight, Type, FileText, Clock } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { calculateTextMetrics, transformCase } from "../lib/text-metrics";
import { downloadBlob } from "@/lib/browser/download";
import { useI18n } from "@/lib/i18n/context";
import styles from "../voice-studio.module.css";

interface VoiceEditorProps {
  text: string;
  setText: (text: string) => void;
  mode: "stt" | "tts";
  interimTranscript: string;
  onSwitchMode: (mode: "stt" | "tts") => void;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  onSelectionChange: (selected: string) => void;
  onNotify: (msg: string) => void;
}

export function VoiceEditor({
  text,
  setText,
  mode,
  interimTranscript,
  onSwitchMode,
  textareaRef,
  onSelectionChange,
  onNotify,
}: VoiceEditorProps) {
  const { t } = useI18n();
  const c = t.voiceStudio.editor;
  const metrics = useMemo(() => calculateTextMetrics(text), [text]);

  const handleSelect = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    if (start !== end) {
      onSelectionChange(text.slice(start, end));
    } else {
      onSelectionChange("");
    }
  }, [text, textareaRef, onSelectionChange]);

  const handleCopy = useCallback(async () => {
    if (!text) {
      onNotify(c.noTextCopy);
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      onNotify(c.copied);
    } catch {
      onNotify(c.copyFailed);
    }
  }, [text, onNotify, c.noTextCopy, c.copied, c.copyFailed]);

  const handleClear = useCallback(() => {
    if (!text) return;
    setText("");
    onSelectionChange("");
    onNotify(c.cleared);
  }, [text, setText, onSelectionChange, onNotify, c.cleared]);

  const handleCase = useCallback(
    (style: "upper" | "lower" | "title") => {
      if (!text) return;
      setText(transformCase(text, style));
      onNotify(
        c.convertedCase.replace(
          "{label}",
          style === "upper" ? "UPPERCASE" : style === "lower" ? "lowercase" : "Title Case"
        )
      );
    },
    [text, setText, onNotify, c]
  );

  const handleDownload = useCallback(
    (format: "txt" | "md") => {
      if (!text) {
        onNotify(c.noTextExport);
        return;
      }
      const timestamp = new Date().toISOString().slice(0, 10);
      const filename = `voice-studio-${timestamp}.${format}`;
      const mime =
        format === "txt" ? "text/plain;charset=utf-8" : "text/markdown;charset=utf-8";
      const blob = new Blob([text], { type: mime });
      downloadBlob(blob, filename);
      onNotify(c.downloadedAs.replace("{fmt}", format));
    },
    [text, onNotify, c]
  );

  return (
    <div className={styles.editorCard}>
      {/* Editor Header Toolbar */}
      <div className={styles.editorHeader}>
        <span className={styles.editorHeaderTitle}>{c.textEditor}</span>

        <div className={styles.editorActions}>
          <ActionButton
            size="sm"
            variant="secondary"
            disabled={!text}
            onClick={handleCopy}
            title={c.copyAllTitle}
          >
            <Copy size={13} />
            <span>{c.copy}</span>
          </ActionButton>

          <ActionButton
            size="sm"
            variant="secondary"
            disabled={!text}
            onClick={() => handleCase("upper")}
            title={c.upperTitle}
          >
            <Type size={13} />
            <span>UPPER</span>
          </ActionButton>

          <ActionButton
            size="sm"
            variant="secondary"
            disabled={!text}
            onClick={() => handleCase("lower")}
            title={c.lowerTitle}
          >
            <Type size={13} />
            <span>lower</span>
          </ActionButton>

          <ActionButton
            size="sm"
            variant="secondary"
            disabled={!text}
            onClick={() => handleCase("title")}
            title={c.titleTitle}
          >
            <Type size={13} />
            <span>Title</span>
          </ActionButton>

          <ActionButton
            size="sm"
            variant="secondary"
            disabled={!text}
            onClick={() => handleDownload("txt")}
            title={c.downloadTxtTitle}
          >
            <Download size={13} />
            <span>.TXT</span>
          </ActionButton>

          <ActionButton
            size="sm"
            variant="secondary"
            disabled={!text}
            onClick={() => handleDownload("md")}
            title={c.downloadMdTitle}
          >
            <FileText size={13} />
            <span>.MD</span>
          </ActionButton>

          <ActionButton
            size="sm"
            variant="danger"
            disabled={!text}
            onClick={handleClear}
            title={c.clearTitle}
          >
            <Trash2 size={13} />
            <span>{c.clear}</span>
          </ActionButton>
        </div>
      </div>

      {/* Interim Live Transcript Preview Banner */}
      {interimTranscript && mode === "stt" && (
        <div className={styles.interimBanner}>
          <span>{c.listening.replace("{interim}", interimTranscript)}</span>
        </div>
      )}

      {/* Main Textarea */}
      <div className={styles.editorWrapper}>
        <textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onSelect={handleSelect}
          onKeyUp={handleSelect}
          onMouseUp={handleSelect}
          className={styles.textarea}
          placeholder={
            mode === "stt" ? c.placeholderStt : c.placeholderTts
          }
          spellCheck
        />
      </div>

      {/* Editor Footer: Real-time Statistics & Quick Mode Handoff */}
      <div className={styles.editorFooter}>
        <div className={styles.statsBar}>
          <div className={styles.statItem}>
            <span>{c.characters}</span>
            <strong>{metrics.characters}</strong>
          </div>
          <div className={styles.statItem}>
            <span>{c.words}</span>
            <strong>{metrics.words}</strong>
          </div>
          <div className={styles.statItem}>
            <span>{c.sentences}</span>
            <strong>{metrics.sentences}</strong>
          </div>
          <div className={styles.statItem}>
            <Clock size={12} style={{ color: "var(--muted)" }} />
            <span>{c.estSpeechTime}</span>
            <strong>{metrics.formattedSpeakingTime}</strong>
          </div>
        </div>

        {text.trim().length > 0 && mode === "stt" && (
          <button
            type="button"
            className={styles.quickSwitchBtn}
            onClick={() => onSwitchMode("tts")}
          >
            <span>{c.switchToTts}</span>
            <ArrowRight size={13} />
          </button>
        )}

        {text.trim().length > 0 && mode === "tts" && (
          <button
            type="button"
            className={styles.quickSwitchBtn}
            onClick={() => onSwitchMode("stt")}
          >
            <span>{c.switchToStt}</span>
            <ArrowRight size={13} />
          </button>
        )}
      </div>
    </div>
  );
}
