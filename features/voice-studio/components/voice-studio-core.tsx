"use client";

import { useToolFile } from "@/hooks/use-tool-file";
import React, { useState, useRef, useCallback, useEffect, useMemo } from "react";
import { Mic, Volume2, Globe } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { SegmentedTabs, type TabOption } from "@/components/ui/segmented-tabs";
import {
  SearchableSelect,
  type SearchableSelectOption,
} from "@/components/ui/searchable-select";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { SttPanel } from "./stt-panel";
import { TtsPanel } from "./tts-panel";
import { VoiceEditor } from "./voice-editor";
import { SUPPORTED_LANGUAGES } from "../lib/voice-languages";
import { useI18n } from "@/lib/i18n/context";
import styles from "../voice-studio.module.css";

export interface VoiceStudioCoreProps {
  defaultMode?: "stt" | "tts";
}

export function VoiceStudioCore({ defaultMode = "stt" }: VoiceStudioCoreProps) {
  const { t, locale } = useI18n();
  const c = t.voiceStudio.core;
  const [mode, setMode] = useState<"stt" | "tts">(defaultMode);
  const [text, setText] = useState<string>(() =>
    defaultMode === "tts" ? t.voiceStudio.tts.sampleText : ""
  );
  const [selectedText, setSelectedText] = useState<string>("");
  const [language, setLanguage] = useState<string>(() =>
    locale === "id" ? "id-ID" : "en-US"
  );
  const [isListening, setIsListening] = useState<boolean>(false);
  const [interimTranscript, setInterimTranscript] = useState<string>("");

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  useToolFile("text-to-speech", (file) => {
    void file
      .text()
      .then((text) => {
        setMode("tts");
        setText(text);
      })
      .catch(() => showSnackbar(t.common.importFileError, "error"));
  });

  // Mode switcher options
  const modeOptions: TabOption<"stt" | "tts">[] = [
    {
      value: "stt",
      title: c.sttTitle,
      label: (
        <span className={styles.tabContent}>
          <Mic size={15} className={styles.tabIcon} />
          <span className={styles.tabLabelFull}>{c.sttFull}</span>
          <span className={styles.tabLabelShort}>{c.sttShort}</span>
          <span className={styles.tabSuffix}>{c.sttSuffix}</span>
        </span>
      ),
    },
    {
      value: "tts",
      title: c.ttsTitle,
      label: (
        <span className={styles.tabContent}>
          <Volume2 size={15} className={styles.tabIcon} />
          <span className={styles.tabLabelFull}>{c.ttsFull}</span>
          <span className={styles.tabLabelShort}>{c.ttsShort}</span>
          <span className={styles.tabSuffix}>{c.ttsSuffix}</span>
        </span>
      ),
    },
  ];

  // Stop any active speech or mic when switching modes or navigating
  const cancelAllAudio = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsListening(false);
    setInterimTranscript("");
  }, []);

  const handleModeSwitch = useCallback(
    (newMode: "stt" | "tts") => {
      cancelAllAudio();
      setMode(newMode);
      // Synchronize URL path smoothly if in browser
      if (typeof window !== "undefined") {
        const targetPath =
          newMode === "stt" ? "/tools/speech-to-text" : "/tools/text-to-speech";
        if (window.location.pathname !== targetPath) {
          window.history.replaceState(null, "", targetPath);
        }
      }
    },
    [cancelAllAudio]
  );

  // Prevent TTS and STT from clashing
  const handleSttStartClashPrevent = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const handleTtsPlayClashPrevent = useCallback(() => {
    setIsListening(false);
    setInterimTranscript("");
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cancelAllAudio();
    };
  }, [cancelAllAudio]);

  // Insert recognized speech at cursor position or append to continuous story
  const handleTranscriptFinal = useCallback((finalChunk: string) => {
    if (!finalChunk) return;

    setText((prevText) => {
      const textarea = textareaRef.current;
      let start = prevText.length;
      let end = prevText.length;

      // If textarea is actively focused, insert at user's cursor position; otherwise append to end
      if (
        textarea &&
        document.activeElement === textarea &&
        typeof textarea.selectionStart === "number"
      ) {
        start = textarea.selectionStart;
        end = textarea.selectionEnd;
      }

      let insertion = finalChunk;
      const charBefore = prevText.slice(Math.max(0, start - 1), start);
      const isPunctuation = /^[.,?!:;\n]/.test(insertion);
      if (start > 0 && !/\s$/.test(charBefore) && !isPunctuation) {
        insertion = " " + insertion;
      }

      const before = prevText.slice(0, start);
      const after = prevText.slice(end);
      const updated = before + insertion + after;
      const newCursor = start + insertion.length;

      requestAnimationFrame(() => {
        if (textareaRef.current) {
          textareaRef.current.selectionStart = newCursor;
          textareaRef.current.selectionEnd = newCursor;
        }
      });

      return updated;
    });
  }, []);

  const languageOptions: SearchableSelectOption[] = useMemo(
    () =>
      SUPPORTED_LANGUAGES.map((item) => ({
        value: item.code,
        label: `${item.flag} ${item.name} (${item.nativeName})`,
        keywords: [item.code, item.name, item.nativeName],
      })),
    []
  );

  return (
    <div className={`workspace-page page-width ${styles.scope}`}>
      <ToolHeader
        title={mode === "stt" ? c.sttTitle : c.ttsTitle}
        icon={mode === "stt" ? <Mic size={24} /> : <Volume2 size={24} />}
      />

      {/* Top Bar: Mode Switcher & Global Language Selector */}
      <div className={styles.topBar}>
        <div className={styles.modeSwitchWrap}>
          <SegmentedTabs
            value={mode}
            onChange={handleModeSwitch}
            options={modeOptions}
            size="sm"
            ariaLabel={c.modeAria}
          />
        </div>

        <div className={styles.langWrap}>
          <Globe size={16} style={{ color: "var(--muted)", flexShrink: 0 }} />
          <span className={styles.langLabel}>{c.langLabel}</span>
          <SearchableSelect
            variant="compact"
            className={styles.langSelect}
            value={language}
            onChange={(val) => {
              cancelAllAudio();
              setLanguage(val);
            }}
            options={languageOptions}
            ariaLabel={c.langAria}
            searchPlaceholder={c.langSearchPlaceholder}
            emptyMessage={c.langEmpty}
          />
        </div>
      </div>

      {/* Active Mode Control Panel */}
      {mode === "stt" ? (
        <SttPanel
          language={language}
          onTranscriptFinal={handleTranscriptFinal}
          onInterimChange={setInterimTranscript}
          isListening={isListening}
          setIsListening={setIsListening}
          onClashPrevent={handleSttStartClashPrevent}
        />
      ) : (
        <TtsPanel
          text={text}
          selectedText={selectedText}
          language={language}
          onClashPrevent={handleTtsPlayClashPrevent}
          onLoadSample={() => setText(t.voiceStudio.tts.sampleText)}
        />
      )}

      {/* Text Editor */}
      <VoiceEditor
        text={text}
        setText={setText}
        mode={mode}
        interimTranscript={interimTranscript}
        textareaRef={textareaRef}
        onSelectionChange={setSelectedText}
        onNotify={showSnackbar}
      />

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
