"use client";

import { useToolFile } from "@/hooks/use-tool-file";
import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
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
  LayoutTemplate,
  Square,
  Trash2,
  Unlock,
  Upload,
  Video,
  VideoOff,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { Accordion } from "@/components/ui/accordion";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CustomSelect } from "@/components/ui/custom-select";
import { RangeInput } from "@/components/ui/range-input";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { StatTile } from "@/components/ui/stat-tile";
import { TextAreaField, TextField } from "@/components/ui/text-field";
import { useSnackbar } from "@/hooks/use-snackbar";
import { useI18n } from "@/lib/i18n/context";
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

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function TeleprompterWorkspace() {
  const { locale, t: dict } = useI18n();
  const copy = dict.teleprompter;
  const { snackbar, dismissSnackbar, showSnackbar } = useSnackbar();

  const [ws, setWs] = useState<TeleprompterWorkspaceData>(() =>
    createInitialTeleprompterWorkspace(locale)
  );
  const [mode, setMode] = useState<WorkspaceMode>("write");
  const [findText, setFindText] = useState("");
  const [replaceText, setReplaceText] = useState("");
  const [showFindReplace, setShowFindReplace] = useState(false);
  const [backupToRestore, setBackupToRestore] =
    useState<TeleprompterWorkspaceData | null>(null);
  const [scriptToDelete, setScriptToDelete] = useState<TeleprompterScript | null>(null);
  const scriptImportRef = useRef<HTMLInputElement>(null);
  const backupImportRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<HTMLTextAreaElement>(null);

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
  const hasStartedRef = useRef(false);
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

  const initialLocale = useRef(locale);
  useEffect(() => {
    const loaded = loadTeleprompterWorkspace(initialLocale.current);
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
          s.id === script.id ? { ...updater(s), updatedAt: new Date().toISOString() } : s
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
  const parsedLines = useMemo(() => parseScriptLines(script.content), [script.content]);

  const hasScript = script.content.trim().length > 0;
  const isContinuous = script.settings.scrollMode === "continuous";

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
      (
        navigator as Navigator & {
          wakeLock: { request: (t: string) => Promise<{ release: () => Promise<void> }> };
        }
      ).wakeLock
        .request("screen")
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
        setScrollProgress(
          maxOffset > 0 ? Math.round((step.nextOffset / maxOffset) * 100) : 0
        );

        // Check if a timed [PAUSE Xs] cue crossed the reading line
        const lineEls = vp.querySelectorAll<HTMLElement>("[data-pause-sec]");
        const guideY =
          vp.getBoundingClientRect().top +
          (vp.clientHeight * script.settings.verticalGuidePercent) / 100;
        for (const el of lineEls) {
          const lineIdx = Number(el.dataset.lineIdx ?? -1);
          const pauseSec = Number(el.dataset.pauseSec ?? 0);
          if (pauseSec > 0 && !triggeredCuesRef.current.has(lineIdx)) {
            const rect = el.getBoundingClientRect();
            if (rect.top <= guideY && rect.bottom >= guideY - 24) {
              triggeredCuesRef.current.add(lineIdx);
              pauseUntilRef.current = now + pauseSec * 1000;
              setPauseCueBanner(`${copy.pause} ${pauseSec}s`);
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
    copy,
  ]);

  // Elapsed rehearsal clock
  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [isPlaying]);

  const restartPlayback = useCallback(() => {
    setIsPlaying(false);
    hasStartedRef.current = false;
    lastFrameRef.current = null;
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

  const startPlaybackWithCountdown = useCallback(() => {
    if (!hasScript || controlsLocked) return;
    if (countdownLeft !== null) {
      setCountdownLeft(null);
      return;
    }
    if (isPlaying) {
      setIsPlaying(false);
      setPauseCount((c) => c + 1);
      return;
    }
    const vp = viewportRef.current;
    const reachedEnd =
      vp &&
      vp.scrollHeight > vp.clientHeight &&
      vp.scrollTop >= vp.scrollHeight - vp.clientHeight - 1;
    if (reachedEnd) restartPlayback();
    const cd = script.settings.countdownSec;
    if (cd > 0 && !hasStartedRef.current) {
      setCountdownLeft(cd);
    } else {
      hasStartedRef.current = true;
      setIsPlaying(true);
    }
  }, [
    controlsLocked,
    countdownLeft,
    hasScript,
    isPlaying,
    restartPlayback,
    script.settings.countdownSec,
  ]);

  useEffect(() => {
    if (countdownLeft === null) return;
    const id = window.setTimeout(() => {
      if (countdownLeft > 1) {
        setCountdownLeft(countdownLeft - 1);
      } else {
        setCountdownLeft(null);
        hasStartedRef.current = true;
        setIsPlaying(true);
      }
    }, 1000);
    return () => window.clearTimeout(id);
  }, [countdownLeft]);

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

  useEffect(() => {
    const onFullscreenChange = () =>
      setIsFullscreen(document.fullscreenElement === stageRef.current);
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, []);

  const changeMode = (next: WorkspaceMode) => {
    if (mode === next) return;
    restartPlayback();
    setControlsLocked(false);
    setMode(next);
  };

  // Keyboard shortcuts during Rehearse / Record
  useEffect(() => {
    if (mode === "write") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || e.metaKey || e.ctrlKey || e.altKey)
        return;
      if (e.key === "Escape" && isFullscreen) {
        void toggleFullscreen();
        return;
      }
      if (controlsLocked) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.closest("button, a, summary, [role=combobox]") ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        startPlaybackWithCountdown();
      } else if (e.key === "ArrowUp" && isContinuous) {
        e.preventDefault();
        updateSettings({ scrollSpeed: Math.max(12, script.settings.scrollSpeed - 8) });
      } else if (e.key === "ArrowDown" && isContinuous) {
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
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    controlsLocked,
    isContinuous,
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
      setCamError(copy.cameraMicrophoneApiIsUnavailable);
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
        err instanceof Error ? err.message : copy.cameraOrMicrophonePermissionWas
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
    showSnackbar(copy.sessionSaved);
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

  async function importScript(file: File) {
    try {
      const text = await file.text();
      const content = /\.(srt|vtt)$/i.test(file.name)
        ? importSrtOrVtt(text, true)
        : text;
      const imported = createEmptyScript(
        file.name.replace(/\.[^.]+$/, ""),
        content
      );
      updateWs((prev) => ({
        ...prev,
        activeScriptId: imported.id,
        scripts: [imported, ...prev.scripts],
      }));
    } catch {
      showSnackbar(copy.couldNotReadThisScript, "error");
    }
  }

  async function importBackup(file: File) {
    try {
      const restored = parseTeleprompterBackupJson(await file.text());
      setBackupToRestore(restored);
    } catch {
      showSnackbar(copy.couldNotReadThisBackup, "error");
    }
  }

  useToolFile("teleprompter", (file, mode) => {
    setMode("write");
    if (mode === "backup") void importBackup(file);
    else void importScript(file);
  });

  return (
    <div className={`workspace-page page-width ${styles.shell}`}>
      <ToolHeader
        title={copy.teleprompterStudio}
        toolSlug="teleprompter"
        icon={<ScrollText size={22} />}
      />

      <div className={styles.topbar}>
        <SegmentedTabs<WorkspaceMode>
          value={mode}
          onChange={changeMode}
          size="sm"
          mobileSize="xs"
          idPrefix="teleprompter"
          ariaLabel={copy.teleprompterModes}
          className={styles.modeTabs}
          options={[
            {
              value: "write",
              label: (
                <>
                  <Edit3 size={15} aria-hidden="true" /> {copy.write}
                </>
              ),
            },
            {
              value: "rehearse",
              label: (
                <>
                  <Play size={15} aria-hidden="true" /> {copy.rehearse}
                </>
              ),
            },
            {
              value: "record",
              label: (
                <>
                  <Video size={15} aria-hidden="true" /> {copy.record}
                </>
              ),
            },
          ]}
        />
        <div className={styles.sessionToolbar}>
          <span className={styles.scriptSummary}>
            {mode === "write"
              ? `${stats.wordCount} ${copy.words} · ~${formatDurationClock(stats.estimatedDurationSec)}`
              : script.title || copy.untitledScript}
          </span>
          {mode === "write" && (
            <ActionButton
              variant="primary"
              disabled={!hasScript}
              onClick={() => {
                setMode("rehearse");
                startPlaybackWithCountdown();
              }}
            >
              <Play size={15} aria-hidden="true" />
              {copy.startRehearsal}
            </ActionButton>
          )}
        </div>
      </div>

      {/* MODE 1: WRITE */}
      {mode === "write" && (
        <div
          className={styles.writeGrid}
          role="tabpanel"
          id="teleprompter-panel-write"
          aria-labelledby="teleprompter-tab-write"
        >
          <section
            className={`${styles.panel} ${styles.editorPanel}`}
            aria-label={copy.scriptEditor}
          >
            <div className={styles.editorToolbar}>
              <TextField
                fieldClassName={styles.scriptTitleField}
                value={script.title}
                placeholder={copy.untitledScript}
                aria-label={copy.scriptTitle}
                onChange={(e) => updateScript((s) => ({ ...s, title: e.target.value }))}
              />
              <div className={styles.actions}>
                <ActionButton
                  size="sm"
                  aria-expanded={showFindReplace}
                  onClick={() => setShowFindReplace((v) => !v)}
                >
                  {copy.findReplace}
                </ActionButton>
                <ActionButton size="sm" onClick={() => scriptImportRef.current?.click()}>
                  <Upload size={14} aria-hidden="true" /> {copy.import}
                </ActionButton>
              </div>
              <input
                ref={scriptImportRef}
                type="file"
                accept=".txt,.md,.srt,.vtt"
                hidden
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = "";
                  if (file) void importScript(file);
                }}
              />
            </div>

            {showFindReplace && (
              <form
                className={styles.findReplace}
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!findText || !script.content.includes(findText)) {
                    showSnackbar(copy.noMatchesFound, "info");
                    return;
                  }
                  updateScript((s) => ({
                    ...s,
                    content: s.content.replaceAll(findText, () => replaceText),
                  }));
                  showSnackbar(copy.matchesReplaced);
                }}
              >
                <TextField
                  label={copy.find}
                  value={findText}
                  onChange={(e) => setFindText(e.target.value)}
                />
                <TextField
                  label={copy.replaceWith}
                  value={replaceText}
                  onChange={(e) => setReplaceText(e.target.value)}
                />
                <ActionButton type="submit" disabled={!findText}>
                  {copy.replaceAll}
                </ActionButton>
              </form>
            )}

            <TextAreaField
              ref={editorRef}
              className={styles.editorTextarea}
              placeholder={copy.writeOrPasteYourScript}
              aria-label={copy.scriptEditor}
              value={script.content}
              onChange={(e) => updateScript((s) => ({ ...s, content: e.target.value }))}
            />

            <div className={styles.editorFooter}>
              <Accordion title={copy.deliveryCues} variant="inline">
                <p className={styles.helpText}>{copy.insertACueAtThe}</p>
                <div className={styles.actions}>
                  {[
                    "[PAUSE 3s]",
                    "[SMILE]",
                    "[LOOK AT CAMERA]",
                    "[BREATHE]",
                    "[EMPHASIS]",
                    "[NEXT SLIDE]",
                  ].map((cue) => (
                    <ActionButton
                      key={cue}
                      size="sm"
                      onClick={() => {
                        const editor = editorRef.current;
                        const cursor = editor?.selectionEnd ?? script.content.length;
                        const before = script.content.slice(0, cursor);
                        const after = script.content.slice(cursor);
                        const prefix = before && !before.endsWith("\n") ? "\n" : "";
                        const inserted = `${prefix}${cue}\n`;
                        updateScript((s) => ({
                          ...s,
                          content: `${before}${inserted}${after}`,
                        }));
                        requestAnimationFrame(() => {
                          const position = cursor + inserted.length;
                          editor?.focus();
                          editor?.setSelectionRange(position, position);
                        });
                      }}
                    >
                      <Plus size={14} aria-hidden="true" /> {cue}
                    </ActionButton>
                  ))}
                </div>
              </Accordion>
              <ActionButton
                size="sm"
                variant="ghost"
                disabled={!hasScript}
                onClick={() =>
                  updateScript((s) => ({
                    ...s,
                    content: normalizeScriptWhitespace(s.content),
                  }))
                }
              >
                {copy.cleanSpacing}
              </ActionButton>
            </div>
          </section>

          <aside
            className={`${styles.panel} ${styles.scriptLibrary}`}
            aria-label={copy.scriptLibrary}
          >
            <div className={styles.sectionHeader}>
              <h2>{copy.scripts}</h2>
              <ActionButton
                size="sm"
                onClick={() => {
                  const created = createEmptyScript(copy.newScript, "");
                  updateWs((prev) => ({
                    ...prev,
                    activeScriptId: created.id,
                    scripts: [created, ...prev.scripts],
                  }));
                  editorRef.current?.focus();
                }}
              >
                <Plus size={14} aria-hidden="true" /> {copy.new}
              </ActionButton>
            </div>
            <ul className={styles.scriptList}>
              {ws.scripts.map((item) => (
                <li
                  className={styles.scriptRow}
                  key={item.id}
                  data-current={item.id === script.id}
                >
                  <button
                    type="button"
                    className={styles.scriptChoice}
                    aria-current={item.id === script.id ? "true" : undefined}
                    onClick={() =>
                      updateWs((prev) => ({ ...prev, activeScriptId: item.id }))
                    }
                  >
                    <span>{item.title || copy.untitledScript}</span>
                    <small>
                      {computeScriptStats(item.content, item.wpm).wordCount} {copy.words}
                    </small>
                  </button>
                  {ws.scripts.length > 1 && (
                    <ActionButton
                      size="sm"
                      variant="ghost"
                      iconOnly
                      dangerHover
                      aria-label={`${copy.delete} ${item.title || copy.untitledScriptInline}`}
                      onClick={() => setScriptToDelete(item)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </ActionButton>
                  )}
                </li>
              ))}
            </ul>
            <Accordion title={copy.starterTemplates} variant="inline">
              <div className={styles.templateList}>
                {SCRIPT_TEMPLATES.map((tpl) => (
                  <ActionButton
                    key={tpl.id}
                    size="sm"
                    onClick={() => {
                      const created = createScriptFromTemplate(tpl, locale);
                      updateWs((prev) => ({
                        ...prev,
                        activeScriptId: created.id,
                        scripts: [created, ...prev.scripts],
                      }));
                      editorRef.current?.focus();
                    }}
                  >
                    <LayoutTemplate size={14} color={tpl.color} aria-hidden="true" />
                    {locale === "id" ? tpl.titleId : tpl.title}
                  </ActionButton>
                ))}
              </div>
            </Accordion>
          </aside>

          {/* Right: Stats & Export */}
          <aside className={`${styles.panel} ${styles.scriptDetails}`}>
            <div className={styles.sectionHeader}>
              <h2>{copy.speakingPace}</h2>
            </div>
            <CustomSelect
              variant="basic"
              layout="stacked"
              ariaLabel={copy.speakingRateWpm}
              value={String(script.wpm)}
              options={[
                { value: "100", label: copy.slow100Wpm },
                { value: "120", label: copy.relaxed120Wpm },
                { value: "150", label: copy.natural150Wpm },
                { value: "180", label: copy.fast180Wpm },
                ...([100, 120, 150, 180].includes(script.wpm)
                  ? []
                  : [{ value: String(script.wpm), label: `${script.wpm} WPM` }]),
              ]}
              onChange={(value) =>
                updateScript((s) => ({ ...s, wpm: Number(value) }))
              }
            />

            <div className={styles.scriptStats}>
              <StatTile
                tone="lime"
                label={copy.estDuration}
                value={formatDurationClock(stats.estimatedDurationSec)}
              />
              <StatTile label={copy.wordCountLabel} value={stats.wordCount} />
              <StatTile label={copy.characters} value={stats.characterCount} />
            </div>

            <Accordion title={copy.exportBackup} variant="inline">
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
                      new Blob([`# ${script.title}\n\n${script.content}`], {
                        type: "text/markdown",
                      }),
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
                      new Blob([exportTeleprompterJson(ws)], {
                        type: "application/json",
                      }),
                      "ramupod-teleprompter-backup.json"
                    )
                  }
                >
                  JSON
                </button>
              </div>
              <ActionButton
                size="sm"
                className={styles.restoreButton}
                onClick={() => backupImportRef.current?.click()}
              >
                <Upload size={14} aria-hidden="true" /> {copy.restoreJsonBackup}
              </ActionButton>
              <input
                ref={backupImportRef}
                type="file"
                accept=".json,application/json"
                hidden
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = "";
                  if (file) void importBackup(file);
                }}
              />
            </Accordion>
          </aside>
        </div>
      )}

      {/* MODE 2 & 3: REHEARSE OR RECORD */}
      {(mode === "rehearse" || mode === "record") && (
        <div
          className={styles.rehearseGrid}
          role="tabpanel"
          id={`teleprompter-panel-${mode}`}
          aria-labelledby={`teleprompter-tab-${mode}`}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {/* Camera Setup & Preview (Record Mode) */}
            {mode === "record" && (
              <div className={styles.panel}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 8,
                  }}
                >
                  <div className={styles.actions}>
                    {!camActive ? (
                      <button
                        type="button"
                        className={styles.primaryBtn}
                        onClick={activateCamera}
                      >
                        <Camera size={15} /> {copy.enableCameraMic}
                      </button>
                    ) : (
                      <>
                        {!isRecording ? (
                          <button
                            type="button"
                            className={styles.primaryBtn}
                            onClick={startRecording}
                          >
                            <Video size={15} /> {copy.startRecording}
                          </button>
                        ) : (
                          <button
                            type="button"
                            className={styles.primaryBtn}
                            style={{
                              background: "var(--error)",
                              borderColor: "var(--error)",
                              color: BRAND_COLORS.surface,
                            }}
                            onClick={stopRecording}
                          >
                            <Square size={14} /> {copy.stopRecording}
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
                          {camMuted ? copy.muted : `${copy.mic} ${micLevel}%`}
                        </button>
                        <button
                          type="button"
                          className={styles.btn}
                          onClick={stopCameraTracks}
                        >
                          <VideoOff size={14} /> {copy.turnOff}
                        </button>
                      </>
                    )}
                  </div>

                  <CustomSelect
                    variant="basic"
                    value={aspectRatio}
                    ariaLabel={copy.recordingAspectRatio}
                    options={[
                      { value: "16:9", label: "16:9 (YouTube)" },
                      { value: "9:16", label: "9:16 (TikTok / Reels)" },
                      { value: "1:1", label: copy.label11Square },
                      { value: "4:5", label: copy.label45Portrait },
                    ]}
                    onChange={(value) => setAspectRatio(value as AspectRatioPreset)}
                  />
                </div>

                {camError && (
                  <Alert variant="error" size="sm">
                    {camError}
                  </Alert>
                )}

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
                  {copy.teleprompterTextStaysPrivateAnd}
                </div>

                {recordedUrl && recordedBlob && (
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                      borderTop: "1px solid var(--border)",
                      paddingTop: 10,
                    }}
                  >
                    <video
                      src={recordedUrl}
                      controls
                      style={{ width: "100%", maxHeight: 280, borderRadius: 12 }}
                    />
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: 8,
                        alignItems: "center",
                      }}
                    >
                      <TextField
                        className={styles.input}
                        style={{ width: 180 }}
                        value={recordedName}
                        onChange={(e) => setRecordedName(e.target.value)}
                        standalone
                      />
                      <button
                        type="button"
                        className={styles.primaryBtn}
                        onClick={() =>
                          triggerDownload(
                            recordedBlob,
                            `${recordedName || "recording"}.${recordedExt}`
                          )
                        }
                      >
                        <Download size={14} /> {copy.download} .
                        {recordedExt.toUpperCase()}
                      </button>
                      <Link
                        href="/tools/video-studio"
                        className={styles.btn}
                        style={{ textDecoration: "none" }}
                      >
                        {copy.openInVideoStudio}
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
              <div
                className={styles.readingArea}
                style={
                  {
                    "--reading-position": script.settings.verticalGuidePercent / 100,
                  } as CSSProperties
                }
              >
                {/* Reading Guide Overlay */}
                {script.settings.guideStyle !== "none" && (
                  <div
                    className={styles.guideOverlay}
                    aria-hidden="true"
                    style={{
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
                        <span
                          style={{
                            color: "var(--palette-orange)",
                            fontWeight: 900,
                            fontSize: "1.4rem",
                          }}
                        >
                          ▶
                        </span>
                        <span
                          style={{
                            color: "var(--palette-orange)",
                            fontWeight: 900,
                            fontSize: "1.4rem",
                          }}
                        >
                          ◀
                        </span>
                      </>
                    )}
                  </div>
                )}

                {/* Countdown Overlay */}
                {countdownLeft !== null && (
                  <div
                    className={styles.countdownOverlay}
                    role="status"
                    aria-label={copy.startingIn}
                  >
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
                  tabIndex={0}
                  role="region"
                  aria-label={copy.readingStage}
                  onScroll={(e) => {
                    const vp = e.currentTarget;
                    if (
                      isPlaying &&
                      script.settings.scrollMode !== "manual" &&
                      Math.abs(vp.scrollTop - scrollOffsetRef.current) <= 1
                    )
                      return;
                    scrollOffsetRef.current = vp.scrollTop;
                    const maxOff = Math.max(1, vp.scrollHeight - vp.clientHeight);
                    setScrollProgress(Math.round((vp.scrollTop / maxOff) * 100));
                  }}
                  style={{
                    transform: hasScript
                      ? mirrorTransformCss(
                          script.settings.mirrorH,
                          script.settings.mirrorV
                        )
                      : undefined,
                  }}
                >
                  {!hasScript ? (
                    <div className={styles.emptyStage}>
                      <ScrollText size={28} aria-hidden="true" />
                      <h2>{copy.yourScriptIsEmpty}</h2>
                      <ActionButton
                        onClick={() => {
                          if (isFullscreen) void toggleFullscreen();
                          changeMode("write");
                        }}
                      >
                        <Edit3 size={15} aria-hidden="true" /> {copy.writeAScript}
                      </ActionButton>
                    </div>
                  ) : (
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
                        if (tok.kind === "empty")
                          return <div key={tok.lineIndex} style={{ height: "0.5em" }} />;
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
                  )}
                </div>
              </div>

              <div className={styles.playbackFooter}>
                <progress
                  className={styles.progressTrack}
                  max={100}
                  value={scrollProgress}
                  aria-label={copy.scriptProgress}
                />
                <div className={styles.controlsBar}>
                  <div className={styles.actions}>
                    <ActionButton
                      size="sm"
                      variant="primary"
                      disabled={controlsLocked || !hasScript}
                      onClick={startPlaybackWithCountdown}
                    >
                      {isPlaying || countdownLeft !== null ? (
                        <Pause aria-hidden="true" />
                      ) : (
                        <Play aria-hidden="true" />
                      )}
                      {countdownLeft !== null
                        ? copy.cancelCountdown
                        : isPlaying
                          ? copy.pause
                          : copy.play}
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      iconOnly
                      disabled={controlsLocked || !hasScript}
                      aria-label={copy.restart}
                      onClick={restartPlayback}
                    >
                      <RotateCcw aria-hidden="true" />
                    </ActionButton>
                    {isContinuous && (
                      <div
                        className={styles.speedControl}
                        role="group"
                        aria-label={copy.scrollSpeed}
                      >
                        <ActionButton
                          size="sm"
                          iconOnly
                          disabled={controlsLocked || script.settings.scrollSpeed <= 12}
                          onClick={() =>
                            updateSettings({
                              scrollSpeed: Math.max(12, script.settings.scrollSpeed - 8),
                            })
                          }
                          aria-label={copy.slower}
                        >
                          <ArrowDown aria-hidden="true" />
                        </ActionButton>
                        <span>{script.settings.scrollSpeed} px/s</span>
                        <ActionButton
                          size="sm"
                          iconOnly
                          disabled={controlsLocked || script.settings.scrollSpeed >= 240}
                          onClick={() =>
                            updateSettings({
                              scrollSpeed: Math.min(240, script.settings.scrollSpeed + 8),
                            })
                          }
                          aria-label={copy.faster}
                        >
                          <ArrowUp aria-hidden="true" />
                        </ActionButton>
                      </div>
                    )}
                  </div>

                  <div className={styles.actions}>
                    <span className={styles.playbackTime}>
                      {formatDurationClock(elapsedSec)} /{" "}
                      {formatDurationClock(script.settings.targetDurationSec)}
                      {elapsedSec > script.settings.targetDurationSec && (
                        <strong className={styles.overtime}> {copy.overtime}</strong>
                      )}
                    </span>
                    <ActionButton
                      size="sm"
                      iconOnly
                      aria-pressed={controlsLocked}
                      aria-label={copy.lockPlaybackControls}
                      onClick={() => setControlsLocked((v) => !v)}
                    >
                      {controlsLocked ? (
                        <Unlock aria-hidden="true" />
                      ) : (
                        <Lock aria-hidden="true" />
                      )}
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      iconOnly
                      onClick={toggleFullscreen}
                      aria-label={isFullscreen ? copy.exitFullscreen : copy.fullscreen}
                    >
                      {isFullscreen ? (
                        <Minimize2 aria-hidden="true" />
                      ) : (
                        <Maximize2 aria-hidden="true" />
                      )}
                    </ActionButton>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Display & Playback Settings */}
          <aside className={styles.panel}>
            <div className={styles.sectionHeader}>
              <h2>{copy.displayPlayback}</h2>
            </div>

            <CustomSelect
              variant="basic"
              layout="stacked"
              label={copy.starterProfile}
              value=""
              options={[
                {
                  value: "",
                  label: copy.applyStarterProfile,
                  disabled: true,
                },
                ...STARTER_PROFILES.map((profile) => ({
                  value: profile.id,
                  label: locale === "id" ? profile.nameId : profile.name,
                })),
              ]}
              onChange={(value) => {
                const profile = STARTER_PROFILES.find((item) => item.id === value);
                if (profile) updateSettings(profile.patch);
              }}
            />

            <CustomSelect
              variant="basic"
              layout="stacked"
              label={copy.scrollMode}
              value={script.settings.scrollMode}
              options={[
                { value: "continuous", label: copy.continuousScroll },
                { value: "manual", label: copy.manualScroll },
                {
                  value: "timed",
                  label: copy.timedDeliveryEstimate,
                },
              ]}
              onChange={(value) => updateSettings({ scrollMode: value as ScrollMode })}
            />

            <TextField
              variant="basic"
              label={copy.targetDurationSeconds}
              type="number"
              min={15}
              max={3600}
              value={script.settings.targetDurationSec}
              onChange={(e) =>
                updateSettings({
                  targetDurationSec: Math.max(15, parseInt(e.target.value, 10) || 180),
                })
              }
            />

            <label className={styles.label}>
              {copy.fontSize}: {script.settings.fontSize}px
              <RangeInput
                min={20}
                max={84}
                value={script.settings.fontSize}
                onChange={(e) => updateSettings({ fontSize: Number(e.target.value) })}
              />
            </label>

            <label className={styles.label}>
              {copy.textColumnWidth}: {script.settings.columnWidth}%
              <RangeInput
                min={35}
                max={96}
                value={script.settings.columnWidth}
                onChange={(e) => updateSettings({ columnWidth: Number(e.target.value) })}
              />
            </label>

            <CustomSelect
              variant="basic"
              layout="stacked"
              label={copy.displayTheme}
              value={script.settings.presetId}
              options={[
                {
                  value: "classic",
                  label: copy.classicWhiteOnBlack,
                },
                {
                  value: "paper",
                  label: copy.paperInkOnWarmWhite,
                },
                {
                  value: "high_contrast",
                  label: copy.highContrastYellowOnBlack,
                },
                { value: "studio", label: copy.studioCharcoal },
                ...(script.settings.presetId === "custom"
                  ? [{ value: "custom", label: copy.custom, disabled: true }]
                  : []),
              ]}
              onChange={(value) => {
                const presetId = value as DisplayPresetId;
                if (presetId === "custom") return;
                const { textColor, bgColor } = DISPLAY_PRESETS[presetId];
                updateSettings({ presetId, textColor, bgColor });
              }}
            />

            <CustomSelect
              variant="basic"
              layout="stacked"
              label={copy.readingGuide}
              value={script.settings.guideStyle}
              options={[
                { value: "arrows", label: copy.sideArrows },
                { value: "line", label: copy.horizontalLine },
                { value: "band", label: copy.highlightedBand },
                { value: "none", label: copy.none },
              ]}
              onChange={(value) => updateSettings({ guideStyle: value as GuideStyle })}
            />

            <CustomSelect
              variant="basic"
              layout="stacked"
              label={copy.countdown}
              value={String(script.settings.countdownSec)}
              options={[
                { value: "0", label: copy.noCountdown },
                { value: "3", label: "3s" },
                { value: "5", label: "5s" },
                { value: "10", label: "10s" },
              ]}
              onChange={(value) =>
                updateSettings({
                  countdownSec: Number(
                    value
                  ) as TeleprompterDisplaySettings["countdownSec"],
                })
              }
            />

            <div className={styles.actions}>
              <ActionButton
                size="sm"
                aria-pressed={script.settings.mirrorH}
                onClick={() => updateSettings({ mirrorH: !script.settings.mirrorH })}
              >
                <FlipHorizontal2 size={14} aria-hidden="true" /> {copy.mirror}
              </ActionButton>
              <ActionButton
                size="sm"
                aria-pressed={script.settings.mirrorV}
                onClick={() => updateSettings({ mirrorV: !script.settings.mirrorV })}
              >
                <FlipVertical2 size={14} aria-hidden="true" /> {copy.flipVertically}
              </ActionButton>
            </div>

            <Accordion title={copy.keyboardShortcuts} variant="inline">
              <dl className={styles.shortcuts}>
                <dt>
                  <kbd>{copy.spaceKey}</kbd>
                </dt>
                <dd>{copy.playOrPause}</dd>
                <dt>
                  <kbd>←</kbd> <kbd>→</kbd>
                </dt>
                <dd>{copy.jumpBackOrForward}</dd>
                <dt>
                  <kbd>↑</kbd> <kbd>↓</kbd>
                </dt>
                <dd>{copy.adjustAutoScrollSpeed}</dd>
                <dt>
                  <kbd>F</kbd>
                </dt>
                <dd>{copy.toggleFullscreen}</dd>
                <dt>
                  <kbd>M</kbd>
                </dt>
                <dd>{copy.mirrorText}</dd>
              </dl>
            </Accordion>

            <ActionButton
              size="sm"
              disabled={elapsedSec === 0}
              onClick={saveRehearsalSession}
            >
              {copy.saveSession}
            </ActionButton>

            {ws.sessions.length > 0 && (
              <div style={{ borderTop: "1px solid var(--border)", paddingTop: 10 }}>
                <strong style={{ fontSize: "0.8rem", color: "var(--muted)" }}>
                  {copy.rehearsalHistory}
                </strong>
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 4,
                    marginTop: 6,
                  }}
                >
                  {ws.sessions.slice(0, 4).map((ses) => (
                    <div
                      key={ses.id}
                      style={{
                        fontSize: "0.76rem",
                        display: "flex",
                        justifyContent: "space-between",
                      }}
                    >
                      <span
                        style={{
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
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
      <ConfirmDialog
        open={scriptToDelete !== null}
        onClose={() => setScriptToDelete(null)}
        title={copy.deleteScriptQuestion}
        description={scriptToDelete?.title || copy.untitledScript}
        confirmLabel={copy.deleteScript}
        onConfirm={() => {
          if (!scriptToDelete) return;
          updateWs((prev) => {
            const scripts = prev.scripts.filter((item) => item.id !== scriptToDelete.id);
            if (scripts.length === 0) return prev;
            return {
              ...prev,
              scripts,
              activeScriptId:
                prev.activeScriptId === scriptToDelete.id
                  ? scripts[0].id
                  : prev.activeScriptId,
            };
          });
          setScriptToDelete(null);
        }}
      />
      <ConfirmDialog
        open={backupToRestore !== null}
        onClose={() => setBackupToRestore(null)}
        title={copy.restoreBackupQuestion}
        description={copy.thisReplacesTheScriptsAnd}
        confirmLabel={copy.restoreBackup}
        onConfirm={() => {
          if (!backupToRestore) return;
          updateWs(() => backupToRestore);
          setBackupToRestore(null);
          showSnackbar(copy.backupRestored);
        }}
      />
      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
