"use client";

import { trackToolUsed } from "@/lib/browser/analytics";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { Mic, MicOff, MessageSquareCode, RotateCcw } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { useI18n } from "@/lib/i18n/context";
import {
  getSpeechRecognitionClass,
  isSpeechRecognitionSupported,
  checkMicrophonePermission,
  subscribeMicrophonePermission,
  requestMicrophoneAccess,
  type ISpeechRecognition,
} from "../lib/speech-recognition";
import { applyVoicePunctuation } from "../lib/voice-punctuation";
import styles from "../voice-studio.module.css";

interface SttPanelProps {
  language: string;
  onTranscriptFinal: (transcript: string) => void;
  onInterimChange: (interim: string) => void;
  isListening: boolean;
  setIsListening: (listening: boolean) => void;
  onClashPrevent: () => void;
}

export function SttPanel({
  language,
  onTranscriptFinal,
  onInterimChange,
  isListening,
  setIsListening,
  onClashPrevent,
}: SttPanelProps) {
  const { t } = useI18n();
  const c = t.voiceStudio.stt;
  const [supported, setSupported] = useState(true);
  const [punctuationEnabled, setPunctuationEnabled] = useState(true);
  const [seconds, setSeconds] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const recognitionRef = useRef<ISpeechRecognition | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const restartTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isStartingRef = useRef(false);
  const shouldListenRef = useRef(false);
  const retryCountRef = useRef(0);

  // Keep fresh references to callbacks and settings to prevent stale closures during continuous dictation
  const onTranscriptFinalRef = useRef(onTranscriptFinal);
  const onInterimChangeRef = useRef(onInterimChange);
  const punctuationEnabledRef = useRef(punctuationEnabled);

  useEffect(() => {
    onTranscriptFinalRef.current = onTranscriptFinal;
    onInterimChangeRef.current = onInterimChange;
    punctuationEnabledRef.current = punctuationEnabled;
  });

  // Check Web Speech API support & listen for browser mic permission changes
  useEffect(() => {
    setSupported(isSpeechRecognitionSupported());
    return subscribeMicrophonePermission((state) => {
      if (state === "granted") {
        setErrorMessage(null);
      }
    });
  }, []);

  // Timer counter when listening
  useEffect(() => {
    if (isListening) {
      setSeconds(0);
      timerRef.current = setInterval(() => {
        setSeconds((prev) => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isListening]);

  // Safely clean up and detach any previous speech recognition session
  const cleanupActiveRecognition = useCallback(() => {
    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    if (recognitionRef.current) {
      const rec = recognitionRef.current;
      recognitionRef.current = null;
      // Strip all event handlers before aborting so orphaned callbacks never fire
      rec.onstart = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.abort();
      } catch {
        // Safe ignore
      }
    }
  }, []);

  const stopListening = useCallback(() => {
    shouldListenRef.current = false;
    isStartingRef.current = false;
    retryCountRef.current = 0;
    cleanupActiveRecognition();
    setIsListening(false);
    onInterimChangeRef.current("");
  }, [cleanupActiveRecognition, setIsListening]);

  const prevIsListeningRef = useRef(isListening);

  // If external state turns off isListening (e.g., TTS playback starts or mode switches), stop recognition
  useEffect(() => {
    if (prevIsListeningRef.current && !isListening && shouldListenRef.current) {
      stopListening();
    }
    prevIsListeningRef.current = isListening;
  }, [isListening, stopListening]);

  const startListening = useCallback(async () => {
    setErrorMessage(null);
    onClashPrevent();

    const RecognitionClass = getSpeechRecognitionClass();
    if (!RecognitionClass) {
      setSupported(false);
      return;
    }

    if (isStartingRef.current) return;
    isStartingRef.current = true;

    // Fully tear down any old instances to avoid microphone session collisions
    cleanupActiveRecognition();
    shouldListenRef.current = true;
    retryCountRef.current = 0;

    // Verify microphone availability and prompt for permission if not already granted
    try {
      const permState = await checkMicrophonePermission();
      if (permState !== "granted") {
        const micCheck = await requestMicrophoneAccess();
        if (!micCheck.ok) {
          shouldListenRef.current = false;
          isStartingRef.current = false;
          setErrorMessage(
            micCheck.message || c.micDeniedInit
          );
          setIsListening(false);
          return;
        }
      }
    } catch {
      // Proceed to direct recognition if check fails
    }

    const launchRecognition = () => {
      if (!shouldListenRef.current) {
        isStartingRef.current = false;
        return;
      }

      cleanupActiveRecognition();

      try {
        const recognition = new RecognitionClass();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = language;
        recognition.maxAlternatives = 1;

        recognition.onstart = () => {
          trackToolUsed("speech-to-text");
          isStartingRef.current = false;
          retryCountRef.current = 0;
          setIsListening(true);
        };

        recognition.onresult = (event) => {
          let interim = "";
          let finalChunk = "";

          for (let i = event.resultIndex; i < event.results.length; ++i) {
            const result = event.results[i];
            const text = result[0]?.transcript || "";
            if (result.isFinal) {
              finalChunk += text;
            } else {
              interim += text;
            }
          }

          if (interim) {
            onInterimChangeRef.current(interim);
          } else {
            onInterimChangeRef.current("");
          }

          if (finalChunk.trim()) {
            const processed = applyVoicePunctuation(
              finalChunk,
              punctuationEnabledRef.current
            );
            onTranscriptFinalRef.current(processed);
          }
        };

        recognition.onerror = async (event) => {
          if (event.error === "no-speech") {
            // Normal silence, keep listening
            return;
          }

          if (event.error === "not-allowed") {
            // Verify if permission is actually granted in browser settings
            const perm = await checkMicrophonePermission();
            if (perm === "granted") {
              // Browser permission IS granted. This is a temporary audio capture hiccup or restart race.
              if (shouldListenRef.current && retryCountRef.current < 3) {
                retryCountRef.current += 1;
                restartTimerRef.current = setTimeout(() => {
                  if (shouldListenRef.current) {
                    launchRecognition();
                  }
                }, 350);
                return;
              }

              // After 3 retries, report transient error instead of falsely claiming user blocked mic
              shouldListenRef.current = false;
              setIsListening(false);
              isStartingRef.current = false;
              setErrorMessage(c.tempInterrupted);
              onInterimChangeRef.current("");
              return;
            }

            // Check if permission is actually denied in browser settings vs prompt/unsupported
            if (perm === "denied") {
              shouldListenRef.current = false;
              setIsListening(false);
              isStartingRef.current = false;
              setErrorMessage(c.micDeniedSettings);
              onInterimChangeRef.current("");
              return;
            }

            // Permission is "prompt" or "unsupported" (e.g. Safari or OS-level block)
            const micCheck = await requestMicrophoneAccess();
            shouldListenRef.current = false;
            setIsListening(false);
            isStartingRef.current = false;
            setErrorMessage(micCheck.ok ? c.micDeniedInit : micCheck.message || c.micDeniedInit);
            onInterimChangeRef.current("");
            return;
          }

          if (event.error === "network") {
            shouldListenRef.current = false;
            setIsListening(false);
            isStartingRef.current = false;
            setErrorMessage(c.networkUnavailable);
            onInterimChangeRef.current("");
            return;
          }

          if (event.error === "audio-capture") {
            shouldListenRef.current = false;
            setIsListening(false);
            isStartingRef.current = false;
            setErrorMessage(c.audioCaptureFailed);
            onInterimChangeRef.current("");
            return;
          }

          if (event.error !== "aborted") {
            console.warn("Speech recognition warning:", event.error);
          }
        };

        recognition.onend = () => {
          // Auto-reconnect if continuous dictation is desired (handles browser silence timeouts)
          if (shouldListenRef.current) {
            // Delay 200ms so the browser audio hardware releases cleanly before recreating session
            restartTimerRef.current = setTimeout(() => {
              if (shouldListenRef.current) {
                launchRecognition();
              }
            }, 200);
            return;
          }

          setIsListening(false);
          isStartingRef.current = false;
          onInterimChangeRef.current("");
        };

        recognitionRef.current = recognition;
        recognition.start();
      } catch (err) {
        isStartingRef.current = false;
        shouldListenRef.current = false;
        setErrorMessage(
          err instanceof Error ? err.message : c.startFailed
        );
        setIsListening(false);
      }
    };

    launchRecognition();
  }, [
    language,
    setIsListening,
    onClashPrevent,
    cleanupActiveRecognition,
    c.micDeniedInit,
    c.tempInterrupted,
    c.micDeniedSettings,
    c.networkUnavailable,
    c.audioCaptureFailed,
    c.startFailed,
  ]);

  // Cleanup on unmount or language change
  useEffect(() => {
    return () => {
      shouldListenRef.current = false;
      isStartingRef.current = false;
      cleanupActiveRecognition();
    };
  }, [language, cleanupActiveRecognition]);

  const toggleRecording = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  };

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const isIndonesian = language.toLowerCase().startsWith("id");
  const punctuationHints = isIndonesian
    ? "titik, koma, enter, baris baru"
    : "period, comma, enter, new line";

  return (
    <div className={styles.controlPanel}>
      {!supported && (
        <Alert variant="warning" size="sm" title={c.notSupportedTitle}>
          {c.notSupportedBody}
        </Alert>
      )}

      {errorMessage && (
        <Alert
          variant="error"
          size="sm"
          onDismiss={() => setErrorMessage(null)}
          dismissLabel={c.dismiss}
          action={
            <ActionButton
              size="sm"
              variant="secondary"
              onClick={startListening}
            >
              <RotateCcw size={13} />
              <span>{c.tryAgain}</span>
            </ActionButton>
          }
        >
          {errorMessage}
        </Alert>
      )}

      <div className={styles.panelRow}>
        <div className={styles.panelActions}>
          <ActionButton
            variant={isListening ? "danger" : "primary"}
            disabled={!supported}
            onClick={toggleRecording}
            className={styles.recButton}
          >
            {isListening ? (
              <>
                <MicOff size={16} />
                <span>{c.stopDictation}</span>
              </>
            ) : (
              <>
                <Mic size={16} />
                <span>{c.startDictation}</span>
              </>
            )}
          </ActionButton>

          {isListening && (
            <div className={styles.recBadge} role="status">
              <span className={styles.recDot} aria-hidden="true" />
              <span>{c.recording}</span>
              <span className={styles.timer}>[{formatTimer(seconds)}]</span>
            </div>
          )}
        </div>

        <label className={styles.toggleLabel}>
          <Checkbox
            checked={punctuationEnabled}
            onChange={(e) => setPunctuationEnabled(e.target.checked)}
          />
          <MessageSquareCode size={15} style={{ color: "var(--green)" }} />
          <span>{c.voicePunctuation.replace("{hints}", punctuationHints)}</span>
        </label>
      </div>
    </div>
  );
}
