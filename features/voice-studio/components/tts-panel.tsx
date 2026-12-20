"use client";

import { trackToolUsed } from "@/lib/browser/analytics";

import React, { useEffect, useState, useRef, useCallback, useMemo } from "react";
import {
  Play,
  Pause,
  Square,
  Volume2,
  TextSelect,
  RotateCcw,
  FileText,
} from "lucide-react";
import { RangeInput } from "@/components/ui/range-input";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { CustomSelect, type SelectOption } from "@/components/ui/custom-select";
import { useI18n } from "@/lib/i18n/context";
import { filterVoicesByLanguage } from "../lib/voice-languages";
import { isSpeechSynthesisSupported } from "../lib/speech-recognition";
import styles from "../voice-studio.module.css";

interface TtsPanelProps {
  text: string;
  selectedText: string;
  language: string;
  onClashPrevent: () => void;
  onLoadSample?: () => void;
  onPlayStateChange?: (playing: boolean) => void;
}

export function TtsPanel({
  text,
  selectedText,
  language,
  onClashPrevent,
  onLoadSample,
  onPlayStateChange,
}: TtsPanelProps) {
  const { t } = useI18n();
  const c = t.voiceStudio.tts;
  const [supported, setSupported] = useState(true);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string>("");
  const [rate, setRate] = useState<number>(1.0);
  const [pitch, setPitch] = useState<number>(1.0);
  const [playbackState, setPlaybackState] = useState<"idle" | "playing" | "paused">(
    "idle"
  );
  const [spokenWord, setSpokenWord] = useState<string>("");
  const [progress, setProgress] = useState<number>(0);

  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  // Check support
  useEffect(() => {
    setSupported(isSpeechSynthesisSupported());
  }, []);

  // Populate voices and listen to voiceschanged
  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      setVoices(list);
    };

    loadVoices();
    window.speechSynthesis.addEventListener("voiceschanged", loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", loadVoices);
    };
  }, []);

  // Available voices filtered by language
  const filteredVoices = filterVoicesByLanguage(voices, language);

  const voiceOptions: SelectOption[] = useMemo(() => {
    if (filteredVoices.length === 0) {
      return [
        {
          value: "",
          label: c.defaultVoice,
        },
      ];
    }
    return filteredVoices.map((v) => ({
      value: v.voiceURI,
      label: `${v.name} (${v.lang})`,
    }));
  }, [filteredVoices, c.defaultVoice]);

  // Auto-pick appropriate voice when language changes
  useEffect(() => {
    if (filteredVoices.length > 0) {
      // Pick first matching voice if currently selected voice isn't in filtered list
      const exists = filteredVoices.some((v) => v.voiceURI === selectedVoiceURI);
      if (!exists) {
        setSelectedVoiceURI(filteredVoices[0].voiceURI);
      }
    }
  }, [language, filteredVoices, selectedVoiceURI]);

  useEffect(() => {
    onPlayStateChange?.(playbackState === "playing");
  }, [playbackState, onPlayStateChange]);

  const handleStop = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setPlaybackState("idle");
    setSpokenWord("");
    setProgress(0);
  }, []);

  const handlePlay = useCallback(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

    // Prevent audio feedback with STT microphone
    onClashPrevent();
    window.speechSynthesis.cancel();

    const textToRead = selectedText.trim() ? selectedText : text;
    if (!textToRead.trim()) return;

    const utterance = new SpeechSynthesisUtterance(textToRead);
    utterance.rate = rate;
    utterance.pitch = pitch;
    utterance.lang = language;

    const chosenVoice = voices.find((v) => v.voiceURI === selectedVoiceURI);
    if (chosenVoice) {
      utterance.voice = chosenVoice;
    }

    utterance.onstart = () => {
      trackToolUsed("text-to-speech");
      setPlaybackState("playing");
    };

    utterance.onpause = () => {
      setPlaybackState("paused");
    };

    utterance.onresume = () => {
      setPlaybackState("playing");
    };

    utterance.onend = () => {
      setPlaybackState("idle");
      setSpokenWord("");
      setProgress(0);
    };

    utterance.onerror = () => {
      setPlaybackState("idle");
      setSpokenWord("");
      setProgress(0);
    };

    utterance.onboundary = (event) => {
      if (event.name === "word") {
        const word = textToRead.slice(
          event.charIndex,
          event.charIndex + (event.charLength || 10)
        );
        setSpokenWord(word.trim());
        if (textToRead.length > 0) {
          const pct = Math.min(
            100,
            Math.round(
              ((event.charIndex + (event.charLength || 1)) / textToRead.length) * 100
            )
          );
          setProgress(pct);
        }
      }
    };

    utteranceRef.current = utterance;
    window.speechSynthesis.speak(utterance);
    setPlaybackState("playing");
  }, [
    selectedText,
    text,
    rate,
    pitch,
    language,
    selectedVoiceURI,
    voices,
    onClashPrevent,
  ]);

  const handlePause = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.pause();
      setPlaybackState("paused");
    }
  };

  const handleResume = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.resume();
      setPlaybackState("playing");
    }
  };

  // Stop synthesis on unmount
  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleResetSettings = () => {
    setRate(1.0);
    setPitch(1.0);
  };

  const hasContentToRead = (selectedText.trim() || text.trim()).length > 0;
  const isModifiedSettings = rate !== 1.0 || pitch !== 1.0;

  return (
    <div className={styles.controlPanel}>
      {!supported && (
        <Alert variant="warning" size="sm">
          {c.notSupported}
        </Alert>
      )}

      {/* Main playback control bar */}
      <div className={styles.panelRow}>
        <div className={styles.panelActions}>
          {playbackState === "idle" && (
            <ActionButton
              variant="primary"
              disabled={!supported || !hasContentToRead}
              onClick={handlePlay}
            >
              <Play size={15} />
              <span>{selectedText.trim() ? c.readSelection : c.playText}</span>
            </ActionButton>
          )}

          {playbackState === "playing" && (
            <ActionButton variant="secondary" onClick={handlePause}>
              <Pause size={15} />
              <span>{c.pause}</span>
            </ActionButton>
          )}

          {playbackState === "paused" && (
            <ActionButton variant="primary" onClick={handleResume}>
              <Play size={15} />
              <span>{c.resume}</span>
            </ActionButton>
          )}

          {playbackState !== "idle" && (
            <ActionButton variant="secondary" onClick={handleStop}>
              <Square size={15} />
              <span>{c.stop}</span>
            </ActionButton>
          )}

          {!hasContentToRead && onLoadSample && (
            <ActionButton variant="secondary" size="sm" onClick={onLoadSample}>
              <FileText size={14} />
              <span>{c.loadSample}</span>
            </ActionButton>
          )}

          {playbackState !== "idle" && (
            <span
              className={`${styles.statusBadge} ${
                playbackState === "playing"
                  ? styles.statusBadgePlaying
                  : styles.statusBadgePaused
              }`}
            >
              {playbackState === "playing" && <span className={styles.statusDot} />}
              <span>
                {playbackState === "playing" ? c.speakingStatus : c.pausedStatus}
              </span>
            </span>
          )}

          {selectedText.trim().length > 0 && (
            <span className={styles.selectionBadge}>
              <TextSelect size={13} />
              {c.readingSelection.replace("{len}", String(selectedText.trim().length))}
            </span>
          )}

          {spokenWord && playbackState === "playing" && (
            <span className={styles.interimBanner}>
              {c.readingWord.replace("{word}", spokenWord)}
            </span>
          )}
        </div>
      </div>

      {playbackState !== "idle" && progress > 0 && (
        <div
          className={styles.ttsProgressTrack}
          role="progressbar"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className={styles.ttsProgressFill} style={{ width: `${progress}%` }} />
        </div>
      )}

      {/* Voice and Voice modulation sliders */}
      <div className={styles.ttsControlsGrid}>
        <div className={styles.ttsVoiceItem}>
          <Volume2 size={16} style={{ color: "var(--muted)", flexShrink: 0 }} />
          <CustomSelect
            value={selectedVoiceURI}
            onChange={(uri) => setSelectedVoiceURI(uri)}
            options={voiceOptions}
            label={c.voiceLabel}
            ariaLabel={c.voiceAria}
            disabled={filteredVoices.length === 0}
            variant="basic"
          />
        </div>

        <div className={styles.ttsSliderItem}>
          <label htmlFor="tts-speed">{c.speedLabel}</label>
          <RangeInput
            id="tts-speed"
            min="0.5"
            max="2.0"
            step="0.1"
            value={rate}
            onChange={(e) => setRate(parseFloat(e.target.value))}
          />
          <span>{rate.toFixed(1)}x</span>
        </div>

        <div className={styles.ttsSliderItem}>
          <label htmlFor="tts-pitch">{c.pitchLabel}</label>
          <RangeInput
            id="tts-pitch"
            min="0.5"
            max="1.5"
            step="0.1"
            value={pitch}
            onChange={(e) => setPitch(parseFloat(e.target.value))}
          />
          <span>{pitch.toFixed(1)}</span>
        </div>

        {isModifiedSettings && (
          <ActionButton
            variant="secondary"
            size="sm"
            onClick={handleResetSettings}
            title={c.resetSettings}
          >
            <RotateCcw size={13} />
            <span>{c.resetSettings}</span>
          </ActionButton>
        )}
      </div>
    </div>
  );
}
