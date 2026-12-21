"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  AudioLines,
  Download,
  Pause,
  Play,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react";
import { trackToolUsed } from "@/lib/browser/analytics";
import { RangeInput } from "@/components/ui/range-input";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { CustomSelect } from "@/components/ui/custom-select";
import { useI18n } from "@/lib/i18n/context";
import styles from "../voice-studio.module.css";

interface TtsPanelProps {
  text: string;
  selectedText: string;
  language: string;
  onLoadSample: () => void;
}

export function TtsPanel({ text, selectedText, language, onLoadSample }: TtsPanelProps) {
  const { t } = useI18n();
  const c = t.voiceStudio.tts;
  const [voice, setVoice] = useState("F1");
  const [rate, setRate] = useState(1);
  const [status, setStatus] = useState<"loading" | "generating" | "idle" | "error">(
    "idle"
  );
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<{ url: string; peaks: Float32Array }>();
  const url = result?.url;
  const lastRequest = useRef({ content: "", rate: 1 });
  const worker = useRef<Worker | null>(null);
  const busy = status === "loading" || status === "generating";
  const input = selectedText.trim() || text.trim();
  const voices = ["F", "M"].flatMap((prefix) =>
    Array.from({ length: 5 }, (_, i) => ({
      value: prefix + (i + 1),
      label: (prefix === "F" ? c.female : c.male) + " " + (i + 1),
    }))
  );

  useEffect(() => () => worker.current?.terminate(), []);
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url]
  );

  function stop(error = false) {
    worker.current?.terminate();
    worker.current = null;
    setStatus(error ? "error" : "idle");
  }
  function generate(content: string, selectedVoice = voice) {
    lastRequest.current = { content, rate };
    setResult(undefined);
    setProgress(0);
    setStatus("loading");
    try {
      if (!worker.current) {
        const current = new Worker("/supertonic/worker.js", { type: "module" });
        current.onerror = () => {
          if (worker.current === current) stop(true);
        };
        current.onmessage = ({ data }) => {
          if (worker.current !== current) return;
          if (data.error) return stop(true);
          if (data.buffer) {
            setResult({
              url: URL.createObjectURL(new Blob([data.buffer], { type: "audio/wav" })),
              peaks: data.peaks,
            });
            setStatus("idle");
            trackToolUsed("text-to-speech");
          } else {
            setStatus(data.loading ? "loading" : "generating");
            setProgress(Math.round(data.progress));
          }
        };
        worker.current = current;
      }
      worker.current.postMessage({
        text: content,
        lang: language.split("-")[0],
        voice: selectedVoice,
        rate,
      });
    } catch {
      stop(true);
    }
  }
  const invalidateAudio = useEffectEvent(() => {
    if (busy) stop();
    setResult(undefined);
    setStatus("idle");
  });

  useEffect(() => {
    invalidateAudio();
  }, [text]);

  function commitRate() {
    if (result && lastRequest.current.rate !== rate) {
      generate(lastRequest.current.content);
    }
  }

  return (
    <div className={styles.controlPanel}>
      <div className={styles.panelActions}>
        <strong>Supertonic 3</strong>
        <small>
          {c.modelHint}{" "}
          <a
            href="https://huggingface.co/Supertone/supertonic-3/blob/main/LICENSE"
            target="_blank"
            rel="noreferrer"
          >
            OpenRAIL
          </a>
        </small>
      </div>
      <div className={styles.ttsControlsGrid}>
        <div className={styles.ttsVoiceItem}>
          <Volume2 size={16} />
          <CustomSelect
            value={voice}
            onChange={(nextVoice) => {
              if (nextVoice === voice) return;
              setVoice(nextVoice);
              if (result) generate(lastRequest.current.content, nextVoice);
            }}
            options={voices}
            label={c.voiceLabel}
            ariaLabel={c.voiceAria}
            disabled={busy}
            variant="basic"
          />
        </div>
        <div className={styles.ttsSliderItem}>
          <label htmlFor="tts-speed">{c.speedLabel}</label>
          <RangeInput
            id="tts-speed"
            min="0.7"
            max="1.5"
            step="0.1"
            value={rate}
            disabled={busy}
            onChange={(e) => setRate(e.currentTarget.valueAsNumber)}
            onPointerUp={commitRate}
            onLostPointerCapture={commitRate}
            onKeyUp={commitRate}
            onBlur={commitRate}
          />
          <span>{rate.toFixed(1)}x</span>
        </div>
        <ActionButton
          variant="secondary"
          disabled={busy}
          onClick={() =>
            generate(
              language === "id-ID"
                ? "Selamat pagi! Apa kabar hari ini?"
                : input.slice(0, 100) || c.sampleText
            )
          }
        >
          {c.preview}
        </ActionButton>
      </div>
      <div className={styles.panelActions}>
        {busy ? (
          <>
            <ActionButton variant="secondary" onClick={() => stop()}>
              <Square size={15} />
              {c.stop}
            </ActionButton>
            <span role="status">
              {status === "loading" ? c.loading : c.generating} {progress}%
            </span>
          </>
        ) : (
          <>
            <ActionButton
              variant="primary"
              disabled={!input || input.length > 5000}
              onClick={() => generate(input)}
            >
              <AudioLines size={15} />
              {selectedText.trim() ? c.readSelection : c.playText}
            </ActionButton>
            {!input && (
              <ActionButton variant="secondary" onClick={onLoadSample}>
                {c.loadSample}
              </ActionButton>
            )}
          </>
        )}
      </div>
      {busy && (
        <div className={styles.ttsProgressTrack}>
          <div className={styles.ttsProgressFill} style={{ width: progress + "%" }} />
        </div>
      )}
      {input.length > 5000 && (
        <Alert variant="warning" size="sm">
          {c.limit}
        </Alert>
      )}
      {status === "error" && (
        <Alert variant="warning" size="sm">
          {c.failed}
        </Alert>
      )}
      {result && <SpeechPlayer key={result.url} {...result} />}
    </div>
  );
}

function timestamp(seconds: number) {
  return (
    Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0")
  );
}

function SpeechPlayer({ url, peaks }: { url: string; peaks: Float32Array }) {
  const c = useI18n().t.voiceStudio.tts;
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const max = Math.max(0.001, ...peaks);
  const wave = Array.from(peaks, (peak, i) => {
    const height = Math.max(1, 15 * Math.sqrt(peak / max));
    return `M${i * 4 + 2} ${16 - height}v${height * 2}`;
  }).join("");
  const progress = duration ? (100 * time) / duration : 0;
  return (
    <div className={styles.player}>
      <audio
        ref={audio}
        autoPlay
        src={url}
        muted={muted}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
      <ActionButton
        iconOnly
        variant="primary"
        aria-label={playing ? c.pauseAudio : c.playAudio}
        onClick={() => {
          const el = audio.current;
          if (el?.paused) void el.play().catch(() => setPlaying(false));
          else el?.pause();
        }}
      >
        {playing ? <Pause /> : <Play />}
      </ActionButton>
      <div className={styles.wave}>
        <svg
          aria-hidden="true"
          viewBox="0 0 640 32"
          preserveAspectRatio="none"
          strokeWidth="2.6"
        >
          <path d={wave} stroke="var(--muted)" opacity=".46" />
          <path
            d={wave}
            stroke="var(--text)"
            style={{ clipPath: `inset(0 ${100 - progress}% 0 0)` }}
          />
        </svg>
        <span style={{ left: progress + "%" }} />
        <RangeInput
          overlay
          aria-label={c.seek}
          aria-valuetext={timestamp(time) + " / " + timestamp(duration)}
          min={0}
          max={duration}
          step={0.1}
          value={time}
          disabled={!duration}
          onChange={(e) => {
            const next = e.currentTarget.valueAsNumber;
            if (audio.current) audio.current.currentTime = next;
            setTime(next);
          }}
        />
      </div>
      <span className={styles.timer}>
        {timestamp(time)} / {timestamp(duration)}
      </span>
      <ActionButton
        iconOnly
        variant="ghost"
        aria-label={muted ? c.unmute : c.mute}
        onClick={() => setMuted(!muted)}
      >
        {muted ? <VolumeX /> : <Volume2 />}
      </ActionButton>
      <a
        className={`action-button action-button--secondary action-button--md ${styles.download}`}
        download="supertonic-3.wav"
        href={url}
      >
        <Download />
        {c.download}
      </a>
    </div>
  );
}
