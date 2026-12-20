"use client";

import { ConfirmFileRestore } from "@/components/ui/confirm-file-restore";
import { useToolFile } from "@/hooks/use-tool-file";
import { useShortcutModifier } from "@/hooks/use-shortcut-modifier";
import { TextField } from "@/components/ui/text-field";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Download,
  FilePlus2,
  FileText,
  FolderOpen,
  Keyboard,
  Music,
  Redo2,
  Save,
  Captions,
  Subtitles,
  Trash2,
  Undo2,
  Upload,
  Video,
  X,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { formatBytes } from "@/lib/format/file-size";
import { useI18n } from "@/lib/i18n/context";
import { detectSubtitleFormat, parseSubtitleContent } from "../lib/formats";
import { createBlankProject, createExampleCues } from "../lib/presets";
import {
  clearAllSubtitleProjects,
  loadSavedProjects,
  persistProjects,
  validateProjectBackupJson,
} from "../lib/storage";
import { splitCueAtMs } from "../lib/timing-and-validation";
import type { MediaMetadataInfo, SubtitleCue, SubtitleProject } from "../lib/types";
import { createSampleVideoFile, extractWaveformPeaks } from "../lib/waveform";
import { ExportStudioModal } from "./export-studio-modal";
import { InteractiveTimeline } from "./interactive-timeline";
import { MediaPreviewStage } from "./media-preview-stage";
import { SubtitleEditorPanel } from "./subtitle-editor-panel";
import local from "../styles.module.css";

export function SubtitleStudioWorkspace() {
  const { t } = useI18n();
  const copy = t.subtitleStudio;
  const modifier = useShortcutModifier();
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const subInputRef = useRef<HTMLInputElement | null>(null);
  const importBackupRef = useRef<HTMLInputElement | null>(null);
  const mediaElementRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(null);

  const [hasStarted, setHasStarted] = useState(false);
  const [savedProjects, setSavedProjects] = useState<SubtitleProject[]>([]);
  const [project, setProject] = useState<SubtitleProject>(() =>
    createBlankProject(`proj-${Date.now()}`, "Untitled Subtitles")
  );
  const [history, setHistory] = useState<{
    past: SubtitleProject[];
    future: SubtitleProject[];
  }>({
    past: [],
    future: [],
  });

  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [waveformPeaks, setWaveformPeaks] = useState<number[]>([]);
  const [waveformWarning, setWaveformWarning] = useState<string | undefined>();

  const [currentTimeMs, setCurrentTimeMs] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [selectedCueId, setSelectedCueId] = useState<string | null>(null);

  const [showExport, setShowExport] = useState(false);
  const [showSavedDrawer, setShowSavedDrawer] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [mobileView, setMobileView] = useState<
    "all" | "preview" | "subtitles" | "timeline"
  >("all");

  useEffect(() => {
    setSavedProjects(loadSavedProjects());
  }, []);

  // Cleanup object URL on unmount or replace
  useEffect(() => {
    return () => {
      if (mediaUrl) URL.revokeObjectURL(mediaUrl);
    };
  }, [mediaUrl]);

  const updateProject = useCallback(
    (updater: (prev: SubtitleProject) => SubtitleProject, recordHistory = true) => {
      setProject((prev) => {
        const next = { ...updater(prev), updatedAt: new Date().toISOString() };
        if (recordHistory) {
          setHistory((h) => ({ past: [...h.past.slice(-24), prev], future: [] }));
        }
        return next;
      });
    },
    []
  );

  const activeTrack =
    project.tracks.find((tr) => tr.id === project.activeTrackId) ?? project.tracks[0];
  const cues = activeTrack?.cues ?? [];
  const selectedCue = cues.find((c) => c.id === selectedCueId) ?? null;

  const seekMs = useCallback((ms: number) => {
    const safe = Math.max(0, Math.round(ms));
    setCurrentTimeMs(safe);
    if (mediaElementRef.current) {
      mediaElementRef.current.currentTime = safe / 1000;
    }
  }, []);

  const loadMediaFile = useCallback(
    async (file: File) => {
      const isAudio =
        file.type.startsWith("audio/") ||
        /\.(mp3|wav|m4a|ogg|aac|flac)$/i.test(file.name);
      const isVideo =
        file.type.startsWith("video/") || /\.(mp4|webm|mov|m4v|mkv)$/i.test(file.name);
      if (!isAudio && !isVideo) {
        showSnackbar(copy.unsupportedMediaMsg, "error");
        return;
      }

      const url = URL.createObjectURL(file);
      try {
        const probe = document.createElement(isVideo ? "video" : "audio");
        probe.preload = "metadata";
        const meta = await new Promise<MediaMetadataInfo>((resolve, reject) => {
          probe.onloadedmetadata = () => {
            const durMs = Math.round((probe.duration || 0) * 1000);
            resolve({
              fileName: file.name,
              fileSize: file.size,
              durationMs: durMs,
              width: isVideo ? (probe as HTMLVideoElement).videoWidth : 0,
              height: isVideo ? (probe as HTMLVideoElement).videoHeight : 0,
              hasAudio: true,
              format: (file.name.split(".").pop() || file.type).toUpperCase(),
              kind: isVideo ? "video" : "audio",
            });
          };
          probe.onerror = () => reject(new Error(copy.corruptedMediaMsg));
          probe.src = url;
        });

        setMediaUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return url;
        });
        setMediaFile(file);
        setCurrentTimeMs(0);
        setIsPlaying(false);
        setHasStarted(true);
        updateProject((p) => ({
          ...p,
          name:
            p.name === "Untitled Subtitles" ? file.name.replace(/\.[^.]+$/, "") : p.name,
          mediaMeta: meta,
        }));
        trackToolUsed("subtitle-studio");

        const wf = await extractWaveformPeaks(file);
        setWaveformPeaks(wf.peaks);
        setWaveformWarning(wf.warning);
      } catch (err) {
        URL.revokeObjectURL(url);
        showSnackbar(
          err instanceof Error ? err.message : copy.corruptedMediaMsg,
          "error"
        );
      }
    },
    [copy.corruptedMediaMsg, copy.unsupportedMediaMsg, showSnackbar, updateProject]
  );

  const loadSubtitleFile = async (file: File) => {
    try {
      const text = await file.text();
      const fmt = detectSubtitleFormat(file.name, text);
      const parsed = parseSubtitleContent(text, fmt);
      setHasStarted(true);
      updateProject((p) => ({
        ...p,
        tracks: p.tracks.map((tr) =>
          tr.id === p.activeTrackId ? { ...tr, cues: parsed.cues } : tr
        ),
      }));
      if (parsed.cues[0]) setSelectedCueId(parsed.cues[0].id);
      if (parsed.warnings.length > 0) {
        showSnackbar(parsed.warnings[0], "info");
      } else {
        showSnackbar(copy.importedSubMsg.replace("{count}", String(parsed.cues.length)));
      }
      trackToolUsed("subtitle-studio");
    } catch {
      showSnackbar(copy.invalidSubMsg, "error");
    }
  };

  const handleTryExample = async () => {
    try {
      const sampleFile = await createSampleVideoFile();
      await loadMediaFile(sampleFile);
      const exCues = createExampleCues();
      updateProject((p) => ({
        ...p,
        name: "Ramupod Sample Project",
        tracks: p.tracks.map((tr) =>
          tr.id === p.activeTrackId ? { ...tr, cues: exCues } : tr
        ),
      }));
      setSelectedCueId(exCues[0].id);
    } catch {
      // Fallback without MediaRecorder
      const fresh = createBlankProject(`proj-${Date.now()}`, "Ramupod Sample Project");
      const exCues = createExampleCues();
      fresh.tracks[0].cues = exCues;
      setProject(fresh);
      setSelectedCueId(exCues[0].id);
      setHasStarted(true);
    }
  };

  const handleSaveProject = () => {
    const next = [project, ...savedProjects.filter((p) => p.id !== project.id)];
    setSavedProjects(next);
    const ok = persistProjects(next);
    showSnackbar(
      ok ? copy.savedProjectMsg : copy.storageErrorMsg,
      ok ? "success" : "error"
    );
  };

  // Global keyboard shortcuts (suppressed inside inputs/textareas)
  useEffect(() => {
    if (!hasStarted) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          const next = history.future[0];
          if (next) {
            setHistory((h) => ({
              past: [...h.past, project],
              future: h.future.slice(1),
            }));
            setProject(next);
          }
        } else {
          const prev = history.past[history.past.length - 1];
          if (prev) {
            setHistory((h) => ({
              past: h.past.slice(0, -1),
              future: [project, ...h.future],
            }));
            setProject(prev);
          }
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        handleSaveProject();
        return;
      }

      if (e.code === "Space") {
        e.preventDefault();
        const el = mediaElementRef.current;
        if (el) {
          if (el.paused) {
            void el.play();
            setIsPlaying(true);
          } else {
            el.pause();
            setIsPlaying(false);
          }
        }
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        seekMs(currentTimeMs - 1000);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        seekMs(currentTimeMs + 1000);
      } else if (e.key.toLowerCase() === "n") {
        e.preventDefault();
        const newCue: SubtitleCue = {
          id: `cue-${Date.now()}`,
          startMs: currentTimeMs,
          endMs: currentTimeMs + 2500,
          text: copy.newCueDefaultText,
        };
        updateProject((p) => ({
          ...p,
          tracks: p.tracks.map((tr) =>
            tr.id === p.activeTrackId
              ? {
                  ...tr,
                  cues: [...tr.cues, newCue].sort((a, b) => a.startMs - b.startMs),
                }
              : tr
          ),
        }));
        setSelectedCueId(newCue.id);
      } else if (e.key.toLowerCase() === "i" && selectedCue) {
        e.preventDefault();
        updateProject((p) => ({
          ...p,
          tracks: p.tracks.map((tr) =>
            tr.id === p.activeTrackId
              ? {
                  ...tr,
                  cues: tr.cues.map((c) =>
                    c.id === selectedCue.id
                      ? { ...c, startMs: Math.min(c.endMs - 100, currentTimeMs) }
                      : c
                  ),
                }
              : tr
          ),
        }));
      } else if (e.key.toLowerCase() === "o" && selectedCue) {
        e.preventDefault();
        updateProject((p) => ({
          ...p,
          tracks: p.tracks.map((tr) =>
            tr.id === p.activeTrackId
              ? {
                  ...tr,
                  cues: tr.cues.map((c) =>
                    c.id === selectedCue.id
                      ? { ...c, endMs: Math.max(c.startMs + 100, currentTimeMs) }
                      : c
                  ),
                }
              : tr
          ),
        }));
      } else if (e.key.toLowerCase() === "s" && selectedCue) {
        e.preventDefault();
        const [first, second] = splitCueAtMs(selectedCue, currentTimeMs);
        updateProject((p) => ({
          ...p,
          tracks: p.tracks.map((tr) =>
            tr.id === p.activeTrackId
              ? {
                  ...tr,
                  cues: tr.cues.flatMap((c) =>
                    c.id === selectedCue.id ? [first, second] : [c]
                  ),
                }
              : tr
          ),
        }));
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const [incomingBackup, setIncomingBackup] = useState<File>();
  async function importBackup(f: File) {
    try {
      const imported = validateProjectBackupJson(await f.text());
      setProject(imported);
      showSnackbar(copy.importedBackupMsg);
    } catch {
      showSnackbar(copy.invalidBackupMsg, "error");
    }
  }

  useToolFile("subtitle-studio", (file, mode) => {
    if (mode === "backup") {
      setIncomingBackup(file);
      return;
    }
    if (mode === "subtitles") void loadSubtitleFile(file);
    else void loadMediaFile(file);
  });

  return (
    <div
      className="workspace-page page-width"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const file = e.dataTransfer.files?.[0];
        if (!file) return;
        if (/\.(srt|vtt|ass|ssa|txt|csv|json)$/i.test(file.name)) {
          void loadSubtitleFile(file);
        } else {
          void loadMediaFile(file);
        }
      }}
    >
      <ConfirmFileRestore
        file={incomingBackup}
        onClose={() => setIncomingBackup(undefined)}
        onRestore={(file) => void importBackup(file)}
      />
      <ToolHeader
        toolSlug="subtitle-studio"
        title={copy.title}
        icon={<Subtitles size={24} />}
      />

      {/* Hidden File Inputs */}
      <input
        ref={videoInputRef}
        type="file"
        accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void loadMediaFile(f);
        }}
      />
      <input
        ref={audioInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.m4a,.ogg,.aac,.flac"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void loadMediaFile(f);
        }}
      />
      <input
        ref={subInputRef}
        type="file"
        accept=".srt,.vtt,.ass,.ssa,.txt,.csv,.json"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void loadSubtitleFile(f);
        }}
      />

      {!hasStarted ? (
        <div className={local.emptyState}>
          <div className={local.emptyGeo} aria-hidden="true">
            <div className={local.geoFrame}>
              <div className={local.geoSubBar}>SUBTITLE STUDIO</div>
            </div>
            <div className={local.geoTimeline}>
              <div className={local.geoBlockLime} />
              <div className={local.geoBlockLilac} />
              <div className={local.geoBlockGreen} />
            </div>
          </div>

          <h2 className={local.emptyTitle}>{copy.emptyHeadline}</h2>
          <p className={local.emptyDesc}>{copy.emptyDescription}</p>

          <div className={local.emptyActions}>
            <ActionButton
              type="button"
              variant="primary"
              onClick={() => videoInputRef.current?.click()}
            >
              <Video size={16} />
              {copy.btnUploadVideo}
            </ActionButton>
            <ActionButton
              type="button"
              variant="secondary"
              onClick={() => audioInputRef.current?.click()}
            >
              <Music size={16} />
              {copy.btnUploadAudio}
            </ActionButton>
            <ActionButton
              type="button"
              variant="secondary"
              onClick={() => subInputRef.current?.click()}
            >
              <FileText size={16} />
              {copy.btnImportSubtitles}
            </ActionButton>
            <ActionButton
              type="button"
              variant="secondary"
              onClick={() => {
                setProject(
                  createBlankProject(`proj-${Date.now()}`, "Untitled Subtitles")
                );
                setHasStarted(true);
              }}
            >
              <FilePlus2 size={16} />
              {copy.btnStartScratch}
            </ActionButton>
            <ActionButton type="button" variant="secondary" onClick={handleTryExample}>
              <Captions size={16} />
              {copy.btnTryExample}
            </ActionButton>
          </div>

          {savedProjects.length > 0 && (
            <div
              style={{
                display: "grid",
                gap: "8px",
                width: "100%",
                maxWidth: "520px",
                marginTop: "8px",
              }}
            >
              <strong style={{ fontSize: "13px" }}>{copy.savedProjectsTitle}</strong>
              {savedProjects.slice(0, 4).map((p) => (
                <div
                  key={p.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "8px 12px",
                    borderRadius: "10px",
                    border: "1px solid var(--border)",
                    background: "var(--surface-inset)",
                  }}
                >
                  <span style={{ fontSize: "13px", fontWeight: 600 }}>{p.name}</span>
                  <button
                    type="button"
                    className={local.btnSmall}
                    onClick={() => {
                      setProject(p);
                      setHasStarted(true);
                    }}
                  >
                    <FolderOpen size={13} />
                    {copy.openProjectBtn}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className={local.workspace}>
          {/* Top Toolbar */}
          <div className={local.topBar}>
            <div className={local.row}>
              <TextField
                className={local.input}
                style={{ width: "200px" }}
                value={project.name}
                onChange={(e) =>
                  updateProject((p) => ({ ...p, name: e.target.value }), false)
                }
                aria-label={copy.projectNameLabel}
                standalone
              />
              <button
                type="button"
                className={local.btnSmall}
                onClick={() => videoInputRef.current?.click()}
              >
                <Upload size={13} />
                {copy.importMediaBtn}
              </button>
              <button
                type="button"
                className={local.btnSmall}
                onClick={() => subInputRef.current?.click()}
              >
                <FileText size={13} />
                {copy.importSubBtn}
              </button>
              <button
                type="button"
                className={local.btnSmall}
                disabled={history.past.length === 0}
                onClick={() => {
                  const prev = history.past[history.past.length - 1];
                  if (!prev) return;
                  setHistory((h) => ({
                    past: h.past.slice(0, -1),
                    future: [project, ...h.future],
                  }));
                  setProject(prev);
                }}
                aria-label={copy.undoBtn}
              >
                <Undo2 size={14} />
              </button>
              <button
                type="button"
                className={local.btnSmall}
                disabled={history.future.length === 0}
                onClick={() => {
                  const next = history.future[0];
                  if (!next) return;
                  setHistory((h) => ({
                    past: [...h.past, project],
                    future: h.future.slice(1),
                  }));
                  setProject(next);
                }}
                aria-label={copy.redoBtn}
              >
                <Redo2 size={14} />
              </button>
            </div>

            <div className={local.row}>
              <button
                type="button"
                className={local.btnSmall}
                onClick={handleSaveProject}
              >
                <Save size={13} />
                {copy.saveBtn}
              </button>
              <button
                type="button"
                className={local.btnSmall}
                onClick={() => setShowSavedDrawer((s) => !s)}
              >
                <FolderOpen size={13} />
                {copy.projectsBtn} ({savedProjects.length})
              </button>
              <button
                type="button"
                className={local.btnSmall}
                onClick={() => setShowShortcuts((s) => !s)}
                aria-label={copy.shortcutsTitle}
              >
                <Keyboard size={14} />
              </button>
              <ActionButton
                type="button"
                variant="primary"
                onClick={() => setShowExport(true)}
              >
                <Download size={14} />
                {copy.exportBtn}
              </ActionButton>
            </div>
          </div>

          {/* Media Metadata Info Strip */}
          {project.mediaMeta && (
            <div
              className={local.row}
              style={{ fontSize: "12px", color: "var(--muted)", padding: "0 4px" }}
            >
              <strong>{project.mediaMeta.fileName}</strong>
              <span>• {formatBytes(project.mediaMeta.fileSize)}</span>
              <span>• {(project.mediaMeta.durationMs / 1000).toFixed(1)}s</span>
              {project.mediaMeta.width > 0 && (
                <span>
                  • {project.mediaMeta.width}×{project.mediaMeta.height}
                </span>
              )}
              <span>• {project.mediaMeta.format}</span>
              {mediaUrl && (
                <button
                  type="button"
                  className={local.btnSmall}
                  onClick={() => {
                    URL.revokeObjectURL(mediaUrl);
                    setMediaUrl(null);
                    setMediaFile(null);
                    setWaveformPeaks([]);
                    updateProject((p) => ({ ...p, mediaMeta: null }));
                  }}
                >
                  {copy.removeMediaBtn}
                </button>
              )}
            </div>
          )}

          {/* Saved Projects Drawer */}
          {showSavedDrawer && (
            <section className={local.panel}>
              <div className={local.row} style={{ justifyContent: "space-between" }}>
                <strong style={{ fontSize: "14px" }}>{copy.savedProjectsTitle}</strong>
                <div className={local.row}>
                  <input
                    ref={importBackupRef}
                    type="file"
                    accept="application/json,.json"
                    hidden
                    onChange={(event) => {
                      const file = event.currentTarget.files?.[0];
                      event.currentTarget.value = "";
                      if (file) void importBackup(file);
                    }}
                  />
                  <button
                    type="button"
                    className={local.btnSmall}
                    onClick={() => importBackupRef.current?.click()}
                  >
                    <Upload size={13} />
                    {copy.importBackupBtn}
                  </button>
                  <button
                    type="button"
                    className={local.btnSmall}
                    onClick={() => {
                      clearAllSubtitleProjects();
                      setSavedProjects([]);
                      showSnackbar(copy.clearedSavedMsg);
                    }}
                  >
                    <Trash2 size={13} />
                    {copy.clearSavedBtn}
                  </button>
                </div>
              </div>
              {savedProjects.map((p) => (
                <div
                  key={p.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "8px 12px",
                    borderRadius: "10px",
                    border: "1px solid var(--border)",
                    background: "var(--surface-inset)",
                  }}
                >
                  <span style={{ fontSize: "13px", fontWeight: 600 }}>
                    {p.name} ({p.tracks[0]?.cues.length ?? 0} cues)
                  </span>
                  <div className={local.row}>
                    <button
                      type="button"
                      className={local.btnSmall}
                      onClick={() => {
                        setProject(p);
                        setShowSavedDrawer(false);
                      }}
                    >
                      {copy.openProjectBtn}
                    </button>
                    <button
                      type="button"
                      className={local.btnSmall}
                      onClick={() => {
                        const next = savedProjects.filter((x) => x.id !== p.id);
                        setSavedProjects(next);
                        persistProjects(next);
                      }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </section>
          )}

          {/* Keyboard Shortcuts Reference */}
          {showShortcuts && (
            <section className={local.panel}>
              <div className={local.row} style={{ justifyContent: "space-between" }}>
                <strong style={{ fontSize: "14px" }}>{copy.shortcutsTitle}</strong>
                <button
                  type="button"
                  className={local.btnSmall}
                  onClick={() => setShowShortcuts(false)}
                >
                  <X size={14} />
                </button>
              </div>
              <div className={local.row} style={{ fontSize: "12px", gap: "14px" }}>
                <span>
                  <strong>Space</strong>: Play/Pause
                </span>
                <span>
                  <strong>← / →</strong>: ±1s Seek
                </span>
                <span>
                  <strong>N</strong>: {copy.addCueBtn}
                </span>
                <span>
                  <strong>I / O</strong>: Set In / Out
                </span>
                <span>
                  <strong>S</strong>: {copy.splitBtn}
                </span>
                <span>
                  <kbd>{modifier}+Z</kbd> {copy.undoBtn}
                </span>
                <span>
                  <kbd>{modifier}+S</kbd> {copy.saveBtn}
                </span>
              </div>
            </section>
          )}

          {/* Mobile View Switcher */}
          <div className={local.row}>
            {(
              [
                ["all", copy.viewAll],
                ["preview", copy.viewPreview],
                ["subtitles", copy.viewSubtitles],
                ["timeline", copy.viewTimeline],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                className={`${local.btnSmall} ${mobileView === m ? local.btnActive : ""}`}
                onClick={() => setMobileView(m)}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Main Split Workspace */}
          <div className={local.studioMain}>
            {(mobileView === "all" || mobileView === "preview") && (
              <MediaPreviewStage
                mediaUrl={mediaUrl}
                mediaMeta={project.mediaMeta}
                tracks={project.tracks}
                style={project.style}
                currentTimeMs={currentTimeMs}
                isPlaying={isPlaying}
                selectedCue={selectedCue}
                aspectRatioPreset={project.aspectRatioPreset}
                showSafeArea={project.showSafeArea}
                onTimeUpdateMs={setCurrentTimeMs}
                onPlayStateChange={setIsPlaying}
                onSeekMs={seekMs}
                onAspectChange={(preset) =>
                  updateProject((p) => ({ ...p, aspectRatioPreset: preset }))
                }
                onToggleSafeArea={(val) =>
                  updateProject((p) => ({ ...p, showSafeArea: val }))
                }
                onStylePositionChange={(xPct, yPct) =>
                  updateProject(
                    (p) => ({
                      ...p,
                      style: { ...p.style, offsetXPct: xPct, offsetYPct: yPct },
                    }),
                    false
                  )
                }
                mediaElementRef={mediaElementRef}
              />
            )}

            {(mobileView === "all" || mobileView === "subtitles") && (
              <SubtitleEditorPanel
                project={project}
                currentTimeMs={currentTimeMs}
                selectedCueId={selectedCueId}
                onSelectCue={setSelectedCueId}
                onSeekMs={seekMs}
                onUpdateProject={(fn) => updateProject(fn)}
                onNotify={(msg) => showSnackbar(msg)}
              />
            )}
          </div>

          {/* Interactive Timeline */}
          {(mobileView === "all" || mobileView === "timeline") && (
            <InteractiveTimeline
              cues={cues}
              durationMs={project.mediaMeta?.durationMs ?? 15_000}
              currentTimeMs={currentTimeMs}
              selectedCueId={selectedCueId}
              waveformPeaks={waveformPeaks}
              waveformWarning={waveformWarning}
              onSeekMs={seekMs}
              onSelectCue={setSelectedCueId}
              onUpdateCueTiming={(id, startMs, endMs) =>
                updateProject(
                  (p) => ({
                    ...p,
                    tracks: p.tracks.map((tr) =>
                      tr.id === p.activeTrackId
                        ? {
                            ...tr,
                            cues: tr.cues.map((c) =>
                              c.id === id ? { ...c, startMs, endMs } : c
                            ),
                          }
                        : tr
                    ),
                  }),
                  false
                )
              }
            />
          )}
        </div>
      )}

      {showExport && (
        <ExportStudioModal
          project={project}
          mediaFile={mediaFile}
          onClose={() => setShowExport(false)}
          onNotify={(msg, v) => showSnackbar(msg, v)}
        />
      )}

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
