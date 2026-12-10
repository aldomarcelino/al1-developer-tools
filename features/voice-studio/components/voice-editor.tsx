"use client";

import React, { useCallback, useMemo } from "react";
import { Copy, Trash2, Download, ArrowRight, Type, FileText, Clock } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { calculateTextMetrics, transformCase } from "../lib/text-metrics";
import { downloadBlob } from "@/lib/browser/download";
import { useI18n } from "@/lib/i18n/context";
import styles from "../voice-studio.module.css";

const copyByLocale = {
  en: {
    noTextCopy: "No text to copy.",
    copied: "Text copied to clipboard.",
    copyFailed: "Failed to copy text. Please copy manually.",
    cleared: "Editor cleared.",
    convertedCase: (label: string) => `Converted to ${label}.`,
    noTextExport: "No text to export.",
    downloadedAs: (fmt: string) => `Downloaded as .${fmt}`,
    textEditor: "Text Editor",
    copyAllTitle: "Copy all text to clipboard",
    copy: "Copy",
    upperTitle: "Convert to UPPERCASE",
    lowerTitle: "Convert to lowercase",
    titleTitle: "Convert to Title Case",
    downloadTxtTitle: "Download as Plain Text file",
    downloadMdTitle: "Download as Markdown file",
    clearTitle: "Clear editor",
    clear: "Clear",
    listening: (interim: string) => `Listening… "${interim}"`,
    placeholderStt:
      "Click 'Start Dictation' and begin speaking, or type/paste your text here...",
    placeholderTts:
      "Type or paste your text here, then click 'Play' to hear it spoken aloud...",
    characters: "Characters:",
    words: "Words:",
    sentences: "Sentences:",
    estSpeechTime: "Est. Speech Time:",
    switchToTts: "Listen to this text in Text-to-Speech",
    switchToStt: "Continue dictating with Speech-to-Text",
  },
  id: {
    noTextCopy: "Belum ada teks untuk disalin.",
    copied: "Teks disalin ke clipboard.",
    copyFailed: "Gagal menyalin teks. Silakan salin secara manual.",
    cleared: "Editor dikosongkan.",
    convertedCase: (label: string) => `Diubah ke ${label}.`,
    noTextExport: "Belum ada teks untuk diekspor.",
    downloadedAs: (fmt: string) => `Diunduh sebagai .${fmt}`,
    textEditor: "Editor Teks",
    copyAllTitle: "Salin semua teks ke clipboard",
    copy: "Salin",
    upperTitle: "Ubah ke HURUF BESAR",
    lowerTitle: "Ubah ke huruf kecil",
    titleTitle: "Ubah ke Kapitalisasi Judul",
    downloadTxtTitle: "Unduh sebagai file Teks Polos",
    downloadMdTitle: "Unduh sebagai file Markdown",
    clearTitle: "Kosongkan editor",
    clear: "Hapus",
    listening: (interim: string) => `Mendengarkan… "${interim}"`,
    placeholderStt:
      "Klik 'Mulai Dikte' lalu mulai berbicara, atau ketik/tempel teks Anda di sini...",
    placeholderTts:
      "Ketik atau tempel teks di sini, lalu klik 'Putar Teks' untuk mendengarkannya...",
    characters: "Karakter:",
    words: "Kata:",
    sentences: "Kalimat:",
    estSpeechTime: "Est. Durasi Bicara:",
    switchToTts: "Dengarkan teks ini di Text-to-Speech",
    switchToStt: "Lanjutkan dikte dengan Speech-to-Text",
  },
} as const;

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
  const { locale } = useI18n();
  const copy = copyByLocale[locale];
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
      onNotify(copy.noTextCopy);
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      onNotify(copy.copied);
    } catch {
      onNotify(copy.copyFailed);
    }
  }, [text, onNotify, copy.noTextCopy, copy.copied, copy.copyFailed]);

  const handleClear = useCallback(() => {
    if (!text) return;
    setText("");
    onSelectionChange("");
    onNotify(copy.cleared);
  }, [text, setText, onSelectionChange, onNotify, copy.cleared]);

  const handleCase = useCallback(
    (style: "upper" | "lower" | "title") => {
      if (!text) return;
      setText(transformCase(text, style));
      onNotify(
        copy.convertedCase(
          style === "upper" ? "UPPERCASE" : style === "lower" ? "lowercase" : "Title Case"
        )
      );
    },
    [text, setText, onNotify, copy]
  );

  const handleDownload = useCallback(
    (format: "txt" | "md") => {
      if (!text) {
        onNotify(copy.noTextExport);
        return;
      }
      const timestamp = new Date().toISOString().slice(0, 10);
      const filename = `voice-studio-${timestamp}.${format}`;
      const mime =
        format === "txt" ? "text/plain;charset=utf-8" : "text/markdown;charset=utf-8";
      const blob = new Blob([text], { type: mime });
      downloadBlob(blob, filename);
      onNotify(copy.downloadedAs(format));
    },
    [text, onNotify, copy]
  );

  return (
    <div className={styles.editorCard}>
      {/* Editor Header Toolbar */}
      <div className={styles.editorHeader}>
        <span className={styles.editorHeaderTitle}>{copy.textEditor}</span>

        <div className={styles.editorActions}>
          <ActionButton
            size="sm"
            variant="secondary"
            disabled={!text}
            onClick={handleCopy}
            title={copy.copyAllTitle}
          >
            <Copy size={13} />
            <span>{copy.copy}</span>
          </ActionButton>

          <ActionButton
            size="sm"
            variant="secondary"
            disabled={!text}
            onClick={() => handleCase("upper")}
            title={copy.upperTitle}
          >
            <Type size={13} />
            <span>UPPER</span>
          </ActionButton>

          <ActionButton
            size="sm"
            variant="secondary"
            disabled={!text}
            onClick={() => handleCase("lower")}
            title={copy.lowerTitle}
          >
            <Type size={13} />
            <span>lower</span>
          </ActionButton>

          <ActionButton
            size="sm"
            variant="secondary"
            disabled={!text}
            onClick={() => handleCase("title")}
            title={copy.titleTitle}
          >
            <Type size={13} />
            <span>Title</span>
          </ActionButton>

          <ActionButton
            size="sm"
            variant="secondary"
            disabled={!text}
            onClick={() => handleDownload("txt")}
            title={copy.downloadTxtTitle}
          >
            <Download size={13} />
            <span>.TXT</span>
          </ActionButton>

          <ActionButton
            size="sm"
            variant="secondary"
            disabled={!text}
            onClick={() => handleDownload("md")}
            title={copy.downloadMdTitle}
          >
            <FileText size={13} />
            <span>.MD</span>
          </ActionButton>

          <ActionButton
            size="sm"
            variant="danger"
            disabled={!text}
            onClick={handleClear}
            title={copy.clearTitle}
          >
            <Trash2 size={13} />
            <span>{copy.clear}</span>
          </ActionButton>
        </div>
      </div>

      {/* Interim Live Transcript Preview Banner */}
      {interimTranscript && mode === "stt" && (
        <div className={styles.interimBanner}>
          <span>{copy.listening(interimTranscript)}</span>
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
            mode === "stt" ? copy.placeholderStt : copy.placeholderTts
          }
          spellCheck
        />
      </div>

      {/* Editor Footer: Real-time Statistics & Quick Mode Handoff */}
      <div className={styles.editorFooter}>
        <div className={styles.statsBar}>
          <div className={styles.statItem}>
            <span>{copy.characters}</span>
            <strong>{metrics.characters}</strong>
          </div>
          <div className={styles.statItem}>
            <span>{copy.words}</span>
            <strong>{metrics.words}</strong>
          </div>
          <div className={styles.statItem}>
            <span>{copy.sentences}</span>
            <strong>{metrics.sentences}</strong>
          </div>
          <div className={styles.statItem}>
            <Clock size={12} style={{ color: "var(--muted)" }} />
            <span>{copy.estSpeechTime}</span>
            <strong>{metrics.formattedSpeakingTime}</strong>
          </div>
        </div>

        {text.trim().length > 0 && mode === "stt" && (
          <button
            type="button"
            className={styles.quickSwitchBtn}
            onClick={() => onSwitchMode("tts")}
          >
            <span>{copy.switchToTts}</span>
            <ArrowRight size={13} />
          </button>
        )}

        {text.trim().length > 0 && mode === "tts" && (
          <button
            type="button"
            className={styles.quickSwitchBtn}
            onClick={() => onSwitchMode("stt")}
          >
            <span>{copy.switchToStt}</span>
            <ArrowRight size={13} />
          </button>
        )}
      </div>
    </div>
  );
}
