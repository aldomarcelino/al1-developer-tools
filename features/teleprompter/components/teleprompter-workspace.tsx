"use client";

import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  Camera,
  Download,
  Edit3,
  FlipHorizontal2,
  FlipVertical2,
  Lock,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ScrollText,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Video,
  VideoOff,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { useI18n } from "@/lib/i18n/context";
import shared from "@/styles/shared/toolkit.module.css";
import {
  aspectDimensions,
  computeScrollStep,
  computeTimedScrollSpeed,
  detectSupportedVideoMime,
  mirrorTransformCss,
} from "../lib/playback-engine";
import {
  computeScriptStats,
  exportScriptToDocx,
  formatDurationClock,
  importSrtOrVtt,
  normalizeScriptWhitespace,
  parseScriptLines,
} from "../lib/script-parser";
import {
  createEmptyScript,
  createInitialTeleprompterWorkspace,
  exportTeleprompterJson,
  loadTeleprompterWorkspace,
  parseTeleprompterBackupJson,
  saveTeleprompterWorkspace,
} from "../lib/storage";
import {
  createScriptFromTemplate,
  DISPLAY_PRESETS,
  makeTeleprompterId,
  SCRIPT_TEMPLATES,
  STARTER_PROFILES,
} from "../lib/templates";
import type {
  AspectRatioPreset,
  DisplayPresetId,
  GuideStyle,
  ScrollMode,
  TeleprompterDisplaySettings,
  TeleprompterScript,
  TeleprompterWorkspaceData,
  WorkspaceMode,
} from "../lib/types";
import styles from "../styles.module.css";

type Translate = (en: string, id: string) => string;

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function TeleprompterWorkspace() {
  const { locale } = useI18n();
  const t: Translate = (en, id) => (locale === "id" ? id : en);

  const [ws, setWs] = useState<TeleprompterWorkspaceData>(() =>
    createInitialTeleprompterWorkspace(locale)
  );
  const [mode, setMode] = useState<WorkspaceMode>("write");
  const [findText, setFindText] = useState("");
  const [replaceText, setReplaceText] = useState("");
  const [showFindReplace, setShowFindReplace] = useState(false);

  // Playback state
  const [isPlaying, setIsPlaying] = useState(false);
  const [countdownLeft, setCountdownLeft] = useState<number | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [pauseCount, setPauseCount] = useState(0);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsLocked, setControlsLocked] = useState(false);
  const [pauseCueBanner, setPauseCueBanner] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const scrollOffsetRef = useRef(0);
  const lastFrameRef = useRef<number | null>(null);
  const pauseUntilRef = useRef<number>(0);
  const triggeredCuesRef = useRef<Set<number>>(new Set());
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);
  const broadcastRef = useRef<BroadcastChannel | null>(null);

  // Camera & Recording state (never auto-activated)
  const [aspectRatio, setAspectRatio] = useState<AspectRatioPreset>("16:9");
  const [camActive, setCamActive] = useState(false);
  const [camMuted, setCamMuted] = useState(false);
  const [camError, setCamError] = useState<string | null>(null);
  const [micLevel, setMicLevel] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [recordedExt, setRecordedExt] = useState<"webm" | "mp4">("webm");
  const [recordedName, setRecordedName] = useState("teleprompter-take");

  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const canvasRafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    const loaded = loadTeleprompterWorkspace();
    if (loaded) setWs(loaded);
  }, []);

  const updateWs = useCallback(
    (updater: (prev: TeleprompterWorkspaceData) => TeleprompterWorkspaceData) => {
      setWs((prev) => {
        const next = updater(prev);
        saveTeleprompterWorkspace(next);
        return next;
      });
    },
    []
  );

  const script: TeleprompterScript =
    ws.scripts.find((s) => s.id === ws.activeScriptId) ?? ws.scripts[0];

  const updateScript = useCallback(
    (updater: (prev: TeleprompterScript) => TeleprompterScript) => {
      updateWs((prev) => ({
        ...prev,
        scripts: prev.scripts.map((s) =>
          s.id === script.id
            ? { ...updater(s), updatedAt: new Date().toISOString() }
            : s
        ),
      }));
    },
    [script.id, updateWs]
  );

  const updateSettings = useCallback(
    (patch: Partial<TeleprompterDisplaySettings>) => {
      updateScript((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
    },
    [updateScript]
  );

  const stats = useMemo(
    () => computeScriptStats(script.content, script.wpm),
    [script.content, script.wpm]
  );
  const parsedLines = useMemo(
    () => parseScriptLines(script.content),
    [script.content]
  );

  // Release Wake Lock on unmount or pause
  const releaseWakeLock = useCallback(() => {
    if (wakeLockRef.current) {
      wakeLockRef.current.release().catch(() => {});
      wakeLockRef.current = null;
    }
  }, []);

  // Same-origin BroadcastChannel sync
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const ch = new BroadcastChannel("ramupod-teleprompter-sync");
    broadcastRef.current = ch;
    ch.onmessage = (ev) => {
      const msg = ev.data as { type?: string; speed?: number };
      if (msg?.type === "toggle") setIsPlaying((p) => !p);
      else if (msg?.type === "restart") {
        scrollOffsetRef.current = 0;
        if (viewportRef.current) viewportRef.current.scrollTop = 0;
        setElapsedSec(0);
      } else if (msg?.type === "speed" && typeof msg.speed === "number") {
        updateSettings({ scrollSpeed: msg.speed });
      }
    };
    return () => {
      ch.close();
      broadcastRef.current = null;
    };
  }, [updateSettings]);

  // Smooth requestAnimationFrame scrolling loop
  useEffect(() => {
    if (!isPlaying || script.settings.scrollMode === "manual") {
      lastFrameRef.current = null;
      releaseWakeLock();
      return;
    }

    if (typeof navigator !== "undefined" && "wakeLock" in navigator) {
      (navigator as Navigator & { wakeLock: { request: (t: string) => Promise<{ release: () => Promise<void> }> } })
        .wakeLock.request("screen")
        .then((wl) => {
          wakeLockRef.current = wl;
        })
        .catch(() => {});
    }

    let rafId = 0;
    const tick = (now: number) => {
      if (lastFrameRef.current === null) {
        lastFrameRef.current = now;
      }
      const deltaMs = now - lastFrameRef.current;
      lastFrameRef.current = now;

      if (now < pauseUntilRef.current) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      setPauseCueBanner(null);

      const vp = viewportRef.current;
      if (vp) {
        const maxOffset = Math.max(0, vp.scrollHeight - vp.clientHeight);
        const speed =
          script.settings.scrollMode === "timed"
            ? computeTimedScrollSpeed(maxOffset, script.settings.targetDurationSec)
            : script.settings.scrollSpeed;

        const step = computeScrollStep({
          deltaMs,
          speedPxPerSec: speed,
          currentOffset: scrollOffsetRef.current,
          maxOffset,
        });
        scrollOffsetRef.current = step.nextOffset;
        vp.scrollTop = step.nextOffset;
        setScrollProgress(maxOffset > 0 ? Math.round((step.nextOffset / maxOffset) * 100) : 0);

        // Check if a timed [PAUSE Xs] cue crossed the reading line
        const lineEls = vp.querySelectorAll<HTMLElement>("[data-pause-sec]");
        const guideY = vp.getBoundingClientRect().top + (vp.clientHeight * script.settings.verticalGuidePercent) / 100;
        for (const el of lineEls) {
          const lineIdx = Number(el.dataset.lineIdx ?? -1);
          const pauseSec = Number(el.dataset.pauseSec ?? 0);
          if (pauseSec > 0 && !triggeredCuesRef.current.has(lineIdx)) {
            const rect = el.getBoundingClientRect();
            if (rect.top <= guideY && rect.bottom >= guideY - 24) {
              triggeredCuesRef.current.add(lineIdx);
              pauseUntilRef.current = now + pauseSec * 1000;
              setPauseCueBanner(`${t("Pause", "Jeda")} ${pauseSec}s`);
              break;
            }
          }
        }

        if (step.reachedEnd) {
          setIsPlaying(false);
          return;
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      releaseWakeLock();
    };
  }, [
    isPlaying,
    releaseWakeLock,
    script.settings.scrollMode,
    script.settings.scrollSpeed,
    script.settings.targetDurationSec,
    script.settings.verticalGuidePercent,
    t,
  ]);

  // Elapsed rehearsal clock
  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [isPlaying]);

  const startPlaybackWithCountdown = useCallback(() => {
    if (isPlaying) {
      setIsPlaying(false);
      setPauseCount((c) => c + 1);
      return;
    }
    const cd = script.settings.countdownSec;
    if (cd <= 0) {
      setIsPlaying(true);
      return;
    }
    setCountdownLeft(cd);
  }, [isPlaying, script.settings.countdownSec]);

  useEffect(() => {
    if (countdownLeft === null) return;
    if (countdownLeft <= 0) {
      setCountdownLeft(null);
      setIsPlaying(true);
      return;
    }
    const id = window.setTimeout(() => setCountdownLeft((c) => (c !== null ? c - 1 : null)), 1000);
    return () => window.clearTimeout(id);
  }, [countdownLeft]);

  const restartPlayback = useCallback(() => {
    setIsPlaying(false);
    setCountdownLeft(null);
    setElapsedSec(0);
    setPauseCount(0);
    setScrollProgress(0);
    scrollOffsetRef.current = 0;
    triggeredCuesRef.current.clear();
    pauseUntilRef.current = 0;
    setPauseCueBanner(null);
    if (viewportRef.current) viewportRef.current.scrollTop = 0;
  }, []);

  const jumpScroll = useCallback((deltaPx: number) => {
    const vp = viewportRef.current;
    if (!vp) return;
    const maxOffset = Math.max(0, vp.scrollHeight - vp.clientHeight);
    const next = Math.max(0, Math.min(maxOffset, vp.scrollTop + deltaPx));
    scrollOffsetRef.current = next;
    vp.scrollTop = next;
  }, []);

  const toggleFullscreen = useCallback(async () => {
    if (!isFullscreen) {
      setIsFullscreen(true);
      try {
        await stageRef.current?.requestFullscreen?.();
      } catch {
        // Fallback CSS fullscreen still works
      }
    } else {
      setIsFullscreen(false);
      if (document.fullscreenElement) {
        await document.exitFullscreen().catch(() => {});
      }
    }
  }, [isFullscreen]);

  // Keyboard shortcuts during Rehearse / Record
  useEffect(() => {
    if (mode === "write") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing || e.keyCode === 229) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        startPlaybackWithCountdown();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        updateSettings({ scrollSpeed: Math.max(12, script.settings.scrollSpeed - 8) });
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        updateSettings({ scrollSpeed: Math.min(240, script.settings.scrollSpeed + 8) });
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        jumpScroll(-140);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        jumpScroll(140);
      } else if (e.key === "Home") {
        e.preventDefault();
        restartPlayback();
      } else if (e.key.toLowerCase() === "f") {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.key.toLowerCase() === "m") {
        e.preventDefault();
        updateSettings({ mirrorH: !script.settings.mirrorH });
      } else if (e.key === "Escape" && isFullscreen) {
        toggleFullscreen();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    isFullscreen,
    jumpScroll,
    mode,
    restartPlayback,
    script.settings.mirrorH,
    script.settings.scrollSpeed,
    startPlaybackWithCountdown,
    toggleFullscreen,
    updateSettings,
  ]);

  // Clean up camera/microphone resources when leaving Record mode or unmounting
  const stopCameraTracks = useCallback(() => {
    if (canvasRafRef.current !== null) {
      cancelAnimationFrame(canvasRafRef.current);
      canvasRafRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((tr) => tr.stop());
      mediaStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setCamActive(false);
    setMicLevel(0);
  }, []);

  useEffect(() => {
    if (mode !== "record" && camActive) {
      stopCameraTracks();
    }
  }, [camActive, mode, stopCameraTracks]);

  useEffect(() => {
    return () => {
      stopCameraTracks();
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    };
  }, [recordedUrl, stopCameraTracks]);

  const activateCamera = async () => {
    setCamError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamError(t("Camera/microphone API is unavailable in this browser.", "Kamera/mikrofon tidak didukung di browser ini."));
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: true,
      });
      mediaStreamRef.current = stream;
      setCamActive(true);
      if (videoPreviewRef.current) {
        videoPreviewRef.current.srcObject = stream;
      }

      // Mic level meter
      try {
        const ctx = new AudioContext();
        audioCtxRef.current = ctx;
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        const buf = new Uint8Array(analyser.frequencyBinCount);
        const pollMic = () => {
          if (!audioCtxRef.current) return;
          analyser.getByteFrequencyData(buf);
          const avg = buf.reduce((s, v) => s + v, 0) / buf.length;
          setMicLevel(Math.min(100, Math.round((avg / 128) * 100)));
          requestAnimationFrame(pollMic);
        };
        pollMic();
      } catch {
        // Ignore Web Audio meter errors
      }
    } catch (err) {
      setCamError(
        err instanceof Error
          ? err.message
          : t("Camera or microphone permission was denied.", "Izin kamera atau mikrofon ditolak.")
      );
    }
  };

  const startRecording = () => {
    const stream = mediaStreamRef.current;
    const videoEl = videoPreviewRef.current;
    if (!stream || !videoEl) return;

    if (recordedUrl) {
      URL.revokeObjectURL(recordedUrl);
      setRecordedUrl(null);
      setRecordedBlob(null);
    }

    // Compose clean camera-only canvas at chosen aspect ratio (teleprompter text NEVER burned in)
    const dims = aspectDimensions(aspectRatio);
    const canvas = document.createElement("canvas");
    canvas.width = dims.width;
    canvas.height = dims.height;
    const ctx = canvas.getContext("2d");

    const drawLoop = () => {
      if (ctx && videoEl.readyState >= 2) {
        const vw = videoEl.videoWidth || dims.width;
        const vh = videoEl.videoHeight || dims.height;
        const scale = Math.max(dims.width / vw, dims.height / vh);
        const sw = dims.width / scale;
        const sh = dims.height / scale;
        const sx = (vw - sw) / 2;
        const sy = (vh - sh) / 2;
        ctx.drawImage(videoEl, sx, sy, sw, sh, 0, 0, dims.width, dims.height);
      }
      canvasRafRef.current = requestAnimationFrame(drawLoop);
    };
    drawLoop();

    const canvasStream = canvas.captureStream(30);
    stream.getAudioTracks().forEach((tr) => canvasStream.addTrack(tr));

    const { mimeType, extension } = detectSupportedVideoMime();
    setRecordedExt(extension);
    const recorder = mimeType
      ? new MediaRecorder(canvasStream, { mimeType })
      : new MediaRecorder(canvasStream);

    chunksRef.current = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunksRef.current.push(ev.data);
    };
    recorder.onstop = () => {
      if (canvasRafRef.current !== null) {
        cancelAnimationFrame(canvasRafRef.current);
        canvasRafRef.current = null;
      }
      const blob = new Blob(chunksRef.current, { type: mimeType || "video/webm" });
      setRecordedBlob(blob);
      setRecordedUrl(URL.createObjectURL(blob));
      setIsRecording(false);
    };

    recorderRef.current = recorder;
    recorder.start(500);
    setIsRecording(true);
    startPlaybackWithCountdown();
  };

  const stopRecording = () => {
    setIsPlaying(false);
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  };

  const saveRehearsalSession = () => {
    updateWs((prev) => ({
      ...prev,
      sessions: [
        {
          id: makeTeleprompterId("ses"),
          scriptId: script.id,
          scriptTitle: script.title,
          recordedAt: new Date().toISOString(),
          wordCount: stats.wordCount,
          estimatedDurationSec: stats.estimatedDurationSec,
          actualDurationSec: elapsedSec,
          targetDurationSec: script.settings.targetDurationSec,
          pauseCount,
          completed: scrollProgress >= 90,
          notes: "",
        },
        ...prev.sessions.slice(0, 19),
      ],
    }));
  };

  return (
    <div className={`${shared.shell} page-width ${styles.shell}`}>
      <ToolHeader
        title={t("Teleprompter Studio", "Studio Teleprompter")}
        toolSlug="teleprompter"
        icon={<ScrollText size={22} />}
        showBreadcrumbs
      />

      {/* Top Mode Navigation */}
      <div className={styles.topbar}>
        <div className={styles.modeBar} role="tablist" aria-label={t("Teleprompter modes", "Mode teleprompter")}>
          {(
            [
              ["write", t("Write", "Tulis"), Edit3],
              ["rehearse", t("Rehearse", "Latihan"), Play],
              ["record", t("Record", "Rekam"), Video],
            ] as const
          ).map(([id, lbl, Icon]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={mode === id}
              className={`${styles.modeTab} ${mode === id ? styles.modeTabActive : ""}`}
              onClick={() => {
                setIsPlaying(false);
                setMode(id);
              }}
            >
              <Icon size={15} /> {lbl}
            </button>
          ))}
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <span className={styles.badge}>
            {stats.wordCount} {t("words", "kata")} • ~{formatDurationClock(stats.estimatedDurationSec)}
          </span>
          <button
            type="button"
            className={styles.primaryBtn}
            onClick={() => setMode("rehearse")}
          >
            <Play size={14} /> {t("Start Teleprompter", "Mulai Teleprompter")}
          </button>
        </div>
      </div>

      {/* Onboarding Banner */}
      {!ws.onboardingDismissed && (
        <section
          className={styles.panel}
          style={{
            background: "color-mix(in srgb, #f6fa70 28%, var(--surface))",
            flexDirection: "row",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: "1.15rem", fontWeight: 900 }}>
              {t("Say it like you mean it.", "Sampaikan dengan penuh keyakinan.")}
            </h2>
            <p style={{ margin: "4px 0 0", fontSize: "0.86rem", color: "var(--muted)" }}>
              {t(
                "Write your script, find your rhythm, and speak confidently without memorizing every word.",
                "Tulis naskah, temukan ritme bicara Anda, dan tampil percaya diri tanpa menghafal setiap kata."
              )}
            </p>
          </div>
          <button
            type="button"
            className={styles.btn}
            onClick={() => updateWs((p) => ({ ...p, onboardingDismissed: true }))}
          >
            {t("Dismiss", "Tutup")}
          </button>
        </section>
      )}

      {/* MODE 1: WRITE */}
      {mode === "write" && (
        <div className={styles.writeGrid}>
          {/* Left: Script Library & Templates */}
          <aside className={styles.panel}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong style={{ fontSize: "0.9rem" }}>{t("Scripts", "Daftar Naskah")}</strong>
              <button
                type="button"
                className={styles.btn}
                style={{ minHeight: 28, padding: "4px 8px" }}
                onClick={() => {
                  const s = createEmptyScript(t("New Script", "Naskah Baru"), "");
                  updateWs((p) => ({
                    ...p,
                    activeScriptId: s.id,
                    scripts: [s, ...p.scripts],
                  }));
                }}
              >
                <Plus size={13} /> {t("New", "Baru")}
              </button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {ws.scripts.map((s) => (
                <div
                  key={s.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 6,
                    padding: "8px 10px",
                    borderRadius: 12,
                    border: s.id === script.id ? "2px solid var(--ink)" : "1px solid var(--border)",
                    background: s.id === script.id ? "var(--control-hover-bg)" : "var(--surface-inset)",
                    cursor: "pointer",
                  }}
                  onClick={() => updateWs((p) => ({ ...p, activeScriptId: s.id }))}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: "0.84rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {s.title}
                    </div>
                    <div style={{ fontSize: "0.72rem", color: "var(--muted)" }}>
                      {computeScriptStats(s.content, s.wpm).wordCount} {t("words", "kata")}
                    </div>
                  </div>
                  {ws.scripts.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        updateWs((p) => {
                          const rem = p.scripts.filter((x) => x.id !== s.id);
                          return {
                            ...p,
                            scripts: rem,
                            activeScriptId: p.activeScriptId === s.id ? rem[0].id : p.activeScriptId,
                          };
                        });
                      }}
                      style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)" }}
                      aria-label={t("Delete script", "Hapus naskah")}
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div style={{ borderTop: "1px solid var(--border)", paddingTop: 10 }}>
              <strong style={{ fontSize: "0.8rem", color: "var(--muted)" }}>
                {t("STARTER TEMPLATES", "TEMPLATE AWAL")}
              </strong>
              <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 6 }}>
                {SCRIPT_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    className={styles.btn}
                    style={{ justifyContent: "flex-start", textAlign: "left" }}
                    onClick={() => {
                      const created = createScriptFromTemplate(tpl, locale);
                      updateWs((p) => ({
                        ...p,
                        activeScriptId: created.id,
                        scripts: [created, ...p.scripts],
                      }));
                    }}
                  >
                    <Sparkles size={13} color={tpl.color} />
                    {locale === "id" ? tpl.titleId : tpl.title}
                  </button>
                ))}
              </div>
            </div>
          </aside>

          {/* Center: Script Editor */}
          <section className={styles.panel}>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <input
                type="text"
                className={styles.input}
                style={{ flex: 1, fontWeight: 800, fontSize: "1rem" }}
                value={script.title}
                aria-label={t("Script title", "Judul naskah")}
                onChange={(e) => updateScript((s) => ({ ...s, title: e.target.value }))}
              />
              <button
                type="button"
                className={styles.btn}
                onClick={() => setShowFindReplace((v) => !v)}
              >
                {t("Find & Replace", "Cari & Ganti")}
              </button>
              <label className={styles.btn} style={{ cursor: "pointer" }}>
                <Upload size={14} /> {t("Import", "Impor")}
                <input
                  type="file"
                  accept=".txt,.md,.srt,.vtt"
                  hidden
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const text = await f.text();
                    const content =
                      f.name.endsWith(".srt") || f.name.endsWith(".vtt")
                        ? importSrtOrVtt(text, true)
                        : text;
                    updateScript((s) => ({
                      ...s,
                      title: f.name.replace(/\.[^.]+$/, ""),
                      content,
                    }));
                  }}
                />
              </label>
            </div>

            {showFindReplace && (
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <input
                  type="text"
                  className={styles.input}
                  style={{ flex: 1 }}
                  placeholder={t("Find...", "Cari...")}
                  value={findText}
                  onChange={(e) => setFindText(e.target.value)}
                />
                <input
                  type="text"
                  className={styles.input}
                  style={{ flex: 1 }}
                  placeholder={t("Replace with...", "Ganti dengan...")}
                  value={replaceText}
                  onChange={(e) => setReplaceText(e.target.value)}
                />
                <button
                  type="button"
                  className={styles.btn}
                  onClick={() => {
                    if (!findText) return;
                    updateScript((s) => ({
                      ...s,
                      content: s.content.replaceAll(findText, replaceText),
                    }));
                  }}
                >
                  {t("Replace All", "Ganti Semua")}
                </button>
              </div>
            )}

            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {["[PAUSE 3s]", "[SMILE]", "[LOOK AT CAMERA]", "[BREATHE]", "[EMPHASIS]", "[NEXT SLIDE]"].map((cue) => (
                <button
                  key={cue}
                  type="button"
                  className={styles.btn}
                  style={{ minHeight: 28, padding: "2px 8px", fontSize: "0.74rem" }}
                  onClick={() =>
                    updateScript((s) => ({
                      ...s,
                      content: s.content ? `${s.content}\n\n${cue}\n` : `${cue}\n`,
                    }))
                  }
                >
                  + {cue}
                </button>
              ))}
              <button
                type="button"
                className={styles.btn}
                style={{ minHeight: 28, padding: "2px 8px", fontSize: "0.74rem" }}
                onClick={() =>
                  updateScript((s) => ({
                    ...s,
                    content: normalizeScriptWhitespace(s.content),
                  }))
                }
              >
                {t("Clean Spacing", "Rapikan Spasi")}
              </button>
            </div>

            <textarea
              className={styles.editorTextarea}
              placeholder={t(
                "Write or paste your script here. Use # for sections and [PAUSE 3s] for delivery cues...",
                "Tulis atau tempel naskah Anda di sini. Gunakan # untuk bagian dan [PAUSE 3s] untuk jeda..."
              )}
              aria-label={t("Script editor", "Editor naskah")}
              value={script.content}
              onChange={(e) => updateScript((s) => ({ ...s, content: e.target.value }))}
            />
          </section>

          {/* Right: Stats & Export */}
          <aside className={styles.panel}>
            <strong style={{ fontSize: "0.9rem" }}>{t("Speaking Pace & Stats", "Kecepatan & Statistik")}</strong>
            <label className={styles.label}>
              {t("Speaking Rate (WPM)", "Kecepatan Bicara (WPM)")}
              <select
                className={styles.select}
                value={[100, 120, 150, 180].includes(script.wpm) ? String(script.wpm) : "custom"}
                onChange={(e) => {
                  if (e.target.value !== "custom") {
                    updateScript((s) => ({ ...s, wpm: Number(e.target.value) }));
                  }
                }}
              >
                <option value="100">{t("Slow (100 WPM)", "Lambat (100 WPM)")}</option>
                <option value="120">{t("Relaxed (120 WPM)", "Santai (120 WPM)")}</option>
                <option value="150">{t("Natural (150 WPM)", "Natural (150 WPM)")}</option>
                <option value="180">{t("Fast (180 WPM)", "Cepat (180 WPM)")}</option>
              </select>
            </label>

            <div style={{ fontSize: "0.84rem", display: "flex", flexDirection: "column", gap: 4 }}>
              <div>{t("Spoken words:", "Kata diucapkan:")} <strong>{stats.wordCount}</strong></div>
              <div>{t("Characters:", "Karakter:")} <strong>{stats.characterCount}</strong></div>
              <div>{t("Estimated duration:", "Estimasi durasi:")} <strong>{formatDurationClock(stats.estimatedDurationSec)}</strong></div>
              <div style={{ fontSize: "0.74rem", color: "var(--muted)" }}>
                {t(
                  "Delivery cues are excluded from word count; actual timing depends on pauses and pacing.",
                  "Isyarat penyampaian tidak dihitung sebagai kata; durasi aktual bergantung pada jeda dan intonasi."
                )}
              </div>
            </div>

            <div style={{ borderTop: "1px solid var(--border)", paddingTop: 10, display: "flex", flexDirection: "column", gap: 6 }}>
              <strong style={{ fontSize: "0.84rem" }}>{t("Export Script", "Ekspor Naskah")}</strong>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                <button
                  type="button"
                  className={styles.btn}
                  onClick={() =>
                    triggerDownload(
                      new Blob([script.content], { type: "text/plain" }),
                      `${script.title || "script"}.txt`
                    )
                  }
                >
                  .TXT
                </button>
                <button
                  type="button"
                  className={styles.btn}
                  onClick={() =>
                    triggerDownload(
                      new Blob([`# ${script.title}\n\n${script.content}`], { type: "text/markdown" }),
                      `${script.title || "script"}.md`
                    )
                  }
                >
                  .MD
                </button>
                <button
                  type="button"
                  className={styles.btn}
                  onClick={async () => {
                    const blob = await exportScriptToDocx(script);
                    triggerDownload(blob, `${script.title || "script"}.docx`);
                  }}
                >
                  .DOCX
                </button>
                <button
                  type="button"
                  className={styles.btn}
                  onClick={() =>
                    triggerDownload(
                      new Blob([exportTeleprompterJson(ws)], { type: "application/json" }),
                      "ramupod-teleprompter-backup.json"
                    )
                  }
                >
                  JSON
                </button>
              </div>
              <label className={styles.btn} style={{ cursor: "pointer" }}>
                <Upload size={13} /> {t("Restore JSON Backup", "Pulihkan Cadangan JSON")}
                <input
                  type="file"
                  accept=".json,application/json"
                  hidden
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const restored = parseTeleprompterBackupJson(await f.text());
                    setWs(restored);
                    saveTeleprompterWorkspace(restored);
                  }}
                />
              </label>
            </div>
          </aside>
        </div>
      )}

      {/* MODE 2 & 3: REHEARSE OR RECORD */}
      {(mode === "rehearse" || mode === "record") && (
        <div className={styles.rehearseGrid}>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {/* Camera Setup & Preview (Record Mode) */}
            {mode === "record" && (
              <div className={styles.panel}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    {!camActive ? (
                      <button type="button" className={styles.primaryBtn} onClick={activateCamera}>
                        <Camera size={15} /> {t("Enable Camera & Mic", "Aktifkan Kamera & Mikrofon")}
                      </button>
                    ) : (
                      <>
                        {!isRecording ? (
                          <button type="button" className={styles.primaryBtn} onClick={startRecording}>
                            <Video size={15} /> {t("Start Recording", "Mulai Rekam")}
                          </button>
                        ) : (
                          <button type="button" className={styles.primaryBtn} style={{ background: "var(--error)", borderColor: "var(--error)", color: BRAND_COLORS.surface }} onClick={stopRecording}>
                            <Square size={14} /> {t("Stop Recording", "Stop Rekam")}
                          </button>
                        )}
                        <button
                          type="button"
                          className={styles.btn}
                          onClick={() => {
                            const next = !camMuted;
                            setCamMuted(next);
                            mediaStreamRef.current?.getAudioTracks().forEach((tr) => {
                              tr.enabled = !next;
                            });
                          }}
                        >
                          {camMuted ? <MicOff size={14} /> : <Mic size={14} />}
                          {camMuted ? t("Muted", "Bisukan") : `${t("Mic", "Mik")} ${micLevel}%`}
                        </button>
                        <button type="button" className={styles.btn} onClick={stopCameraTracks}>
                          <VideoOff size={14} /> {t("Turn Off", "Matikan")}
                        </button>
                      </>
                    )}
                  </div>

                  <select
                    className={styles.select}
                    style={{ width: "auto" }}
                    value={aspectRatio}
                    aria-label={t("Recording aspect ratio", "Rasio aspek rekaman")}
                    onChange={(e) => setAspectRatio(e.target.value as AspectRatioPreset)}
                  >
                    <option value="16:9">16:9 (YouTube)</option>
                    <option value="9:16">9:16 (TikTok / Reels)</option>
                    <option value="1:1">1:1 (Square)</option>
                    <option value="4:5">4:5 (Portrait)</option>
                  </select>
                </div>

                {camError && <div style={{ color: "var(--error)", fontSize: "0.84rem" }}>{camError}</div>}

                <video
                  ref={videoPreviewRef}
                  autoPlay
                  muted
                  playsInline
                  style={{
                    display: camActive ? "block" : "none",
                    width: "100%",
                    maxHeight: 280,
                    borderRadius: 14,
                    background: "var(--ink)",
                    objectFit: "cover",
                  }}
                />
                <div style={{ fontSize: "0.75rem", color: "var(--muted)" }}>
                  {t(
                    "Teleprompter text stays private and is never burned into your exported video.",
                    "Teks teleprompter bersifat privat dan tidak akan ikut terekam ke dalam video ekspor."
                  )}
                </div>

                {recordedUrl && recordedBlob && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8, borderTop: "1px solid var(--border)", paddingTop: 10 }}>
                    <video src={recordedUrl} controls style={{ width: "100%", maxHeight: 280, borderRadius: 12 }} />
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                      <input
                        type="text"
                        className={styles.input}
                        style={{ width: 180 }}
                        value={recordedName}
                        onChange={(e) => setRecordedName(e.target.value)}
                      />
                      <button
                        type="button"
                        className={styles.primaryBtn}
                        onClick={() =>
                          triggerDownload(recordedBlob, `${recordedName || "recording"}.${recordedExt}`)
                        }
                      >
                        <Download size={14} /> {t("Download", "Unduh")} .{recordedExt.toUpperCase()}
                      </button>
                      <Link href="/tools/video-studio" className={styles.btn} style={{ textDecoration: "none" }}>
                        {t("Open in Video Studio", "Buka di Studio Video")}
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Teleprompter Reading Stage */}
            <div
              ref={stageRef}
              className={`${styles.prompterStage} ${isFullscreen ? styles.prompterFullscreen : ""}`}
              style={{
                backgroundColor: script.settings.bgColor,
                color: script.settings.textColor,
              }}
            >
              {/* Reading Guide Overlay */}
              {script.settings.guideStyle !== "none" && (
                <div
                  className={styles.guideOverlay}
                  style={{
                    top: `${script.settings.verticalGuidePercent}%`,
                    opacity: script.settings.guideOpacity,
                    borderTop:
                      script.settings.guideStyle === "line"
                        ? "2px solid #ff861f"
                        : undefined,
                    background:
                      script.settings.guideStyle === "band"
                        ? "rgba(255, 130, 28, 0.16)"
                        : undefined,
                    height: script.settings.guideStyle === "band" ? 64 : 28,
                    transform: "translateY(-50%)",
                  }}
                >
                  {script.settings.guideStyle === "arrows" && (
                    <>
                      <span style={{ color: "var(--palette-orange)", fontWeight: 900, fontSize: "1.4rem" }}>▶</span>
                      <span style={{ color: "var(--palette-orange)", fontWeight: 900, fontSize: "1.4rem" }}>◀</span>
                    </>
                  )}
                </div>
              )}

              {/* Countdown Overlay */}
              {countdownLeft !== null && (
                <div className={styles.countdownOverlay}>
                  <div className={styles.countdownCircle}>{countdownLeft}</div>
                </div>
              )}

              {pauseCueBanner && (
                <div
                  style={{
                    position: "absolute",
                    top: 14,
                    right: 14,
                    zIndex: 12,
                    padding: "5px 12px",
                    borderRadius: 999,
                    background: "var(--palette-lime)",
                    color: "var(--ink)",
                    fontWeight: 800,
                    fontSize: "0.82rem",
                  }}
                >
                  {pauseCueBanner}
                </div>
              )}

              {/* Scrollable Reading Surface (Mirror applies ONLY here) */}
              <div
                ref={viewportRef}
                className={styles.prompterViewport}
                onScroll={(e) => {
                  const vp = e.currentTarget;
                  scrollOffsetRef.current = vp.scrollTop;
                  const maxOff = Math.max(1, vp.scrollHeight - vp.clientHeight);
                  setScrollProgress(Math.round((vp.scrollTop / maxOff) * 100));
                }}
                style={{
                  transform: mirrorTransformCss(
                    script.settings.mirrorH,
                    script.settings.mirrorV
                  ),
                }}
              >
                <div
                  className={styles.prompterContent}
                  style={{
                    width: `${script.settings.columnWidth}%`,
                    fontSize: `${script.settings.fontSize}px`,
                    fontWeight: script.settings.fontWeight,
                    lineHeight: script.settings.lineHeight,
                    letterSpacing: `${script.settings.letterSpacing}px`,
                    textAlign: script.settings.textAlign,
                    fontFamily:
                      script.settings.fontFamily === "serif"
                        ? "Georgia, serif"
                        : script.settings.fontFamily === "mono"
                          ? "var(--font-code)"
                          : "var(--font-ui)",
                  }}
                >
                  {parsedLines.map((tok) => {
                    if (tok.kind === "empty") return <div key={tok.lineIndex} style={{ height: "0.5em" }} />;
                    if (tok.kind === "heading") {
                      return (
                        <h3
                          key={tok.lineIndex}
                          id={tok.sectionId}
                          style={{
                            margin: "0.9em 0 0.4em",
                            fontSize: "0.75em",
                            opacity: 0.72,
                            textTransform: "uppercase",
                            letterSpacing: "0.06em",
                          }}
                        >
                          {tok.raw}
                        </h3>
                      );
                    }
                    if (tok.kind === "cue") {
                      return (
                        <div
                          key={tok.lineIndex}
                          data-line-idx={tok.lineIndex}
                          data-pause-sec={tok.pauseSeconds}
                        >
                          <span className={styles.cuePill}>{tok.raw}</span>
                        </div>
                      );
                    }
                    return (
                      <p key={tok.lineIndex} style={{ margin: "0 0 0.75em" }}>
                        {tok.raw}
                      </p>
                    );
                  })}
                </div>
              </div>

              {/* Playback Controls Bar (never mirrored) */}
              <div className={styles.controlsBar}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <button
                    type="button"
                    className={styles.primaryBtn}
                    disabled={controlsLocked}
                    onClick={startPlaybackWithCountdown}
                  >
                    {isPlaying ? <Pause size={15} /> : <Play size={15} />}
                    {isPlaying ? t("Pause", "Jeda") : t("Play", "Mulai")}
                  </button>
                  <button
                    type="button"
                    className={styles.btn}
                    disabled={controlsLocked}
                    onClick={restartPlayback}
                    aria-label={t("Restart", "Ulangi")}
                  >
                    <RotateCcw size={14} />
                  </button>
                  <button
                    type="button"
                    className={styles.btn}
                    disabled={controlsLocked}
                    onClick={() =>
                      updateSettings({ scrollSpeed: Math.max(12, script.settings.scrollSpeed - 8) })
                    }
                    aria-label={t("Slower", "Lebih lambat")}
                  >
                    <ArrowDown size={14} />
                  </button>
                  <span style={{ fontSize: "0.78rem", fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
                    {script.settings.scrollSpeed} px/s
                  </span>
                  <button
                    type="button"
                    className={styles.btn}
                    disabled={controlsLocked}
                    onClick={() =>
                      updateSettings({ scrollSpeed: Math.min(240, script.settings.scrollSpeed + 8) })
                    }
                    aria-label={t("Faster", "Lebih cepat")}
                  >
                    <ArrowUp size={14} />
                  </button>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.8rem", fontVariantNumeric: "tabular-nums" }}>
                  <span>
                    {formatDurationClock(elapsedSec)} / {formatDurationClock(script.settings.targetDurationSec)}
                    {elapsedSec > script.settings.targetDurationSec && (
                      <strong style={{ color: "var(--palette-orange)", marginLeft: 4 }}>+OT</strong>
                    )}
                  </span>
                  <span>{scrollProgress}%</span>
                  <button
                    type="button"
                    className={styles.btn}
                    onClick={() => setControlsLocked((v) => !v)}
                    title={t("Lock controls", "Kunci kontrol")}
                  >
                    <Lock size={13} />
                  </button>
                  <button
                    type="button"
                    className={styles.btn}
                    onClick={saveRehearsalSession}
                    title={t("Save rehearsal session", "Simpan sesi latihan")}
                  >
                    {t("Save Log", "Simpan Sesi")}
                  </button>
                  <button
                    type="button"
                    className={styles.btn}
                    onClick={toggleFullscreen}
                    aria-label={t("Fullscreen", "Layar penuh")}
                  >
                    {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Display & Playback Settings */}
          <aside className={styles.panel}>
            <strong style={{ fontSize: "0.92rem" }}>{t("Display & Playback Settings", "Pengaturan Tampilan & Putar")}</strong>

            <label className={styles.label}>
              {t("Starter Profile", "Profil Cepat")}
              <select
                className={styles.select}
                value=""
                onChange={(e) => {
                  const prof = STARTER_PROFILES.find((p) => p.id === e.target.value);
                  if (prof) updateSettings(prof.patch);
                }}
              >
                <option value="">{t("Apply starter profile...", "Terapkan profil...")}</option>
                {STARTER_PROFILES.map((p) => (
                  <option key={p.id} value={p.id}>
                    {locale === "id" ? p.nameId : p.name}
                  </option>
                ))}
              </select>
            </label>

            <label className={styles.label}>
              {t("Scroll Mode", "Mode Gulir")}
              <select
                className={styles.select}
                value={script.settings.scrollMode}
                onChange={(e) => updateSettings({ scrollMode: e.target.value as ScrollMode })}
              >
                <option value="continuous">{t("Continuous Scroll", "Gulir Otomatis")}</option>
                <option value="manual">{t("Manual Scroll", "Gulir Manual")}</option>
                <option value="timed">{t("Timed Delivery (Estimate)", "Durasi Target (Estimasi)")}</option>
              </select>
            </label>

            <label className={styles.label}>
              {t("Target Duration (seconds)", "Target Durasi (detik)")}
              <input
                type="number"
                min={15}
                max={3600}
                className={styles.input}
                value={script.settings.targetDurationSec}
                onChange={(e) =>
                  updateSettings({ targetDurationSec: Math.max(15, parseInt(e.target.value, 10) || 180) })
                }
              />
            </label>

            <label className={styles.label}>
              {t("Font Size", "Ukuran Teks")}: {script.settings.fontSize}px
              <input
                type="range"
                min={20}
                max={84}
                value={script.settings.fontSize}
                onChange={(e) => updateSettings({ fontSize: Number(e.target.value) })}
              />
            </label>

            <label className={styles.label}>
              {t("Text Column Width", "Lebar Kolom Teks")}: {script.settings.columnWidth}%
              <input
                type="range"
                min={35}
                max={96}
                value={script.settings.columnWidth}
                onChange={(e) => updateSettings({ columnWidth: Number(e.target.value) })}
              />
            </label>

            <label className={styles.label}>
              {t("Display Theme", "Tema Layar Baca")}
              <select
                className={styles.select}
                value={script.settings.presetId}
                onChange={(e) => {
                  const pid = e.target.value as DisplayPresetId;
                  if (pid !== "custom") {
                    const p = DISPLAY_PRESETS[pid];
                    updateSettings({ presetId: pid, textColor: p.textColor, bgColor: p.bgColor });
                  }
                }}
              >
                <option value="classic">{t("Classic (White on Black)", "Klasik (Putih di Hitam)")}</option>
                <option value="paper">{t("Paper (Ink on Warm White)", "Kertas Hangat")}</option>
                <option value="high_contrast">{t("High Contrast (Yellow on Black)", "Kontras Tinggi")}</option>
                <option value="studio">{t("Studio Charcoal", "Studio Abu Gelap")}</option>
              </select>
            </label>

            <label className={styles.label}>
              {t("Reading Guide", "Panduan Baca")}
              <select
                className={styles.select}
                value={script.settings.guideStyle}
                onChange={(e) => updateSettings({ guideStyle: e.target.value as GuideStyle })}
              >
                <option value="arrows">{t("Side Arrows", "Panah Samping")}</option>
                <option value="line">{t("Horizontal Line", "Garis Horizontal")}</option>
                <option value="band">{t("Highlighted Band", "Pita Sorotan")}</option>
                <option value="none">{t("None", "Tidak ada")}</option>
              </select>
            </label>

            <label className={styles.label}>
              {t("Countdown", "Hitung Mundur")}
              <select
                className={styles.select}
                value={script.settings.countdownSec}
                onChange={(e) =>
                  updateSettings({ countdownSec: Number(e.target.value) as 0 | 3 | 5 | 10 })
                }
              >
                <option value={0}>{t("No countdown", "Tanpa hitung mundur")}</option>
                <option value={3}>3s</option>
                <option value={5}>5s</option>
                <option value={10}>10s</option>
              </select>
            </label>

            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                className={styles.btn}
                style={{ flex: 1, borderColor: script.settings.mirrorH ? BRAND_COLORS.orange : undefined }}
                onClick={() => updateSettings({ mirrorH: !script.settings.mirrorH })}
              >
                <FlipHorizontal2 size={14} /> {t("Mirror H", "Cermin H")}
              </button>
              <button
                type="button"
                className={styles.btn}
                style={{ flex: 1, borderColor: script.settings.mirrorV ? BRAND_COLORS.orange : undefined }}
                onClick={() => updateSettings({ mirrorV: !script.settings.mirrorV })}
              >
                <FlipVertical2 size={14} /> {t("Flip V", "Balik V")}
              </button>
            </div>

            {ws.sessions.length > 0 && (
              <div style={{ borderTop: "1px solid var(--border)", paddingTop: 10 }}>
                <strong style={{ fontSize: "0.8rem", color: "var(--muted)" }}>
                  {t("REHEARSAL HISTORY", "RIWAYAT LATIHAN")}
                </strong>
                <div style={{ display: "flex", flexDirection: "column", gap: 4, marginTop: 6 }}>
                  {ws.sessions.slice(0, 4).map((ses) => (
                    <div key={ses.id} style={{ fontSize: "0.76rem", display: "flex", justifyContent: "space-between" }}>
                      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {ses.scriptTitle}
                      </span>
                      <strong>{formatDurationClock(ses.actualDurationSec)}</strong>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
