"use client";

import { useShortcutModifier } from "@/hooks/use-shortcut-modifier";
import { InlineTitleInput } from "@/components/ui/inline-title-input";
import { TextField } from "@/components/ui/text-field";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Clapperboard,
  Download,
  FolderOpen,
  Image as ImageIcon,
  Keyboard,
  Music,
  Plus,
  Redo2,
  Save,
  Sliders,
  Trash2,
  Undo2,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { useI18n } from "@/lib/i18n/context";
import { useSnackbar } from "@/hooks/use-snackbar";
import { useToolFile } from "@/hooks/use-tool-file";
import { downloadBlob } from "@/lib/browser/download";
import { trackToolUsed } from "@/lib/browser/analytics";
import type { FileRouteTarget } from "@/lib/browser/tool-file-handoff";
import { detectMediaCapabilities } from "../lib/media-engine/capabilities";
import {
  inspectMediaFile,
  revokeMediaAssetUrl,
} from "../lib/media-engine/media-inspector";
import { formatBytes, formatTimestamp } from "../lib/media-engine/time";
import {
  createAudioClip,
  createDefaultProject,
  createVideoClip,
  deleteVideoClip,
  duplicateVideoClip,
  getProjectDuration,
  parseProjectConfig,
  ProjectHistory,
  recalculateSequentialTimeline,
  reorderVideoClips,
  resolveClipAtTime,
  serializeProjectConfig,
  splitVideoClipAtTime,
} from "../lib/media-engine/timeline-model";
import type {
  CropRect,
  MediaAsset,
  MediaKind,
  StudioMode,
  TimelineProject,
  VideoClip,
} from "../lib/media-engine/types";
import { ContextualPanel } from "./contextual-panel";
import { ExportModal } from "./export-modal";
import { PreviewCanvas } from "./preview-canvas";
import { QuickStart } from "./quick-start";
import { ShortcutsDialog } from "./shortcuts-dialog";
import { TimelineEditor } from "./timeline-editor";
import { MEDIA_ACCEPT, STUDIO_TOOL_GROUPS } from "./studio-tools";
import s from "../styles.module.css";

const PROJECT_STORAGE_KEY = "ramupod_video_studio_project_v1";

interface VideoStudioWorkspaceProps {
  initialMode?: StudioMode;
  handoffTarget?: FileRouteTarget;
}

export function VideoStudioWorkspace({
  initialMode = "studio",
  handoffTarget = "video-studio",
}: VideoStudioWorkspaceProps) {
  const { t } = useI18n();
  const copy = t.videoStudio;
  const modifier = useShortcutModifier();
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const [project, setProject] = useState<TimelineProject>(() => {
    const base = createDefaultProject();
    if (initialMode === "gif") base.exportSettings.format = "gif";
    if (initialMode === "extract-audio") base.exportSettings.format = "mp3";
    if (initialMode === "remove-audio") base.exportSettings.includeAudio = false;
    if (initialMode === "compress") base.exportSettings.qualityPreset = "small";
    return base;
  });

  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [activeTool, setActiveTool] = useState<StudioMode>(initialMode);
  const [leftTab, setLeftTab] = useState<"media" | "tools">("media");
  const [smallPane, setSmallPane] = useState<"library" | "preview" | "inspector">(
    "preview"
  );
  const [editing, setEditing] = useState(false);
  const [mediaFilter, setMediaFilter] = useState<"all" | MediaKind>("all");
  const [mediaSearch, setMediaSearch] = useState("");
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [playheadTime, setPlayheadTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [importing, setImporting] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [hasSavedProject, setHasSavedProject] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const historyRef = useRef(new ProjectHistory(50));
  const videoRef = useRef<HTMLVideoElement>(null);
  const editorRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor || !editing) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (!editor.open) editor.showModal();

    return () => {
      if (editor.open) editor.close();
      document.body.style.overflow = previousOverflow;
    };
  }, [editing]);

  const leaveEditor = () => {
    setIsPlaying(false);
    setEditing(false);
  };
  const addMediaInputRef = useRef<HTMLInputElement>(null);
  const relinkInputRef = useRef<{ assetId: string } | null>(null);
  const relinkFileRef = useRef<HTMLInputElement>(null);
  const assetsRef = useRef<MediaAsset[]>([]);

  useEffect(() => {
    assetsRef.current = assets;
  }, [assets]);

  const capabilities = useMemo(() => detectMediaCapabilities(), []);
  const assetsMap = useMemo(() => new Map(assets.map((a) => [a.id, a])), [assets]);
  const totalDuration = useMemo(() => getProjectDuration(project), [project]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(PROJECT_STORAGE_KEY);
      if (saved && parseProjectConfig(saved)) {
        setHasSavedProject(true);
      }
    } catch {
      // Ignore storage errors
    }
    return () => {
      for (const asset of assetsRef.current) {
        revokeMediaAssetUrl(asset);
      }
    };
  }, []);

  // Auto-save project metadata (never video bytes)
  useEffect(() => {
    if (project.videoClips.length === 0) return;
    try {
      const serialized = serializeProjectConfig(project, assets);
      localStorage.setItem(PROJECT_STORAGE_KEY, serialized);
      setHasSavedProject(true);
    } catch {
      // Ignore quota errors
    }
  }, [project, assets]);

  const updateProjectWithHistory = useCallback(
    (updater: (prev: TimelineProject) => TimelineProject) => {
      setProject((prev) => {
        historyRef.current.push(prev);
        const next = updater(prev);
        return { ...next, updatedAt: Date.now() };
      });
      setCanUndo(true);
      setCanRedo(false);
    },
    []
  );

  const handleUndo = useCallback(() => {
    setProject((curr) => {
      const next = historyRef.current.undo(curr);
      setCanUndo(historyRef.current.canUndo());
      setCanRedo(historyRef.current.canRedo());
      return next ?? curr;
    });
  }, []);

  const handleRedo = useCallback(() => {
    setProject((curr) => {
      const next = historyRef.current.redo(curr);
      setCanUndo(historyRef.current.canUndo());
      setCanRedo(historyRef.current.canRedo());
      return next ?? curr;
    });
  }, []);

  const handleImportFiles = useCallback(
    async (fileList: FileList | File[], targetMode?: StudioMode) => {
      const files = Array.from(fileList);
      if (!files.length) return;
      setImporting(true);

      const imported: MediaAsset[] = [];
      const errors: string[] = [];

      for (const file of files) {
        try {
          if (file.size > capabilities.recommendedMaxFileSizeMb * 1024 * 1024) {
            showSnackbar(
              copy.notices.largeFile
                .replace("{name}", file.name)
                .replace("{mb}", String(capabilities.recommendedMaxFileSizeMb)),
              "info"
            );
          }
          const asset = await inspectMediaFile(file);
          imported.push(asset);
        } catch (err) {
          errors.push(
            err instanceof Error
              ? err.message
              : copy.notices.loadFailed.replace("{name}", file.name)
          );
        }
      }

      if (imported.length > 0) {
        setAssets((prev) => [...prev, ...imported]);

        updateProjectWithHistory((prev) => {
          let nextClips = [...prev.videoClips];
          const nextAudio = [...prev.audioClips];

          for (const asset of imported) {
            if (asset.kind === "video") {
              const clip = createVideoClip(
                asset,
                getProjectDuration({ ...prev, videoClips: nextClips })
              );
              nextClips.push(clip);
            } else if (asset.kind === "audio" && nextAudio.length === 0) {
              nextAudio.push(createAudioClip(asset, 0));
            }
          }
          nextClips = recalculateSequentialTimeline(nextClips);

          const nextSettings = { ...prev.exportSettings };
          if (targetMode === "gif") nextSettings.format = "gif";
          if (targetMode === "extract-audio") nextSettings.format = "mp3";
          if (targetMode === "remove-audio") nextSettings.includeAudio = false;
          if (targetMode === "compress") nextSettings.qualityPreset = "small";

          return {
            ...prev,
            videoClips: nextClips,
            audioClips: nextAudio,
            exportSettings: nextSettings,
          };
        });

        const firstVideo = imported.find((a) => a.kind === "video");
        if (firstVideo && !selectedClipId) {
          setTimeout(() => {
            setProject((curr) => {
              if (curr.videoClips[0]) setSelectedClipId(curr.videoClips[0].id);
              return curr;
            });
          }, 0);
        }

        if (targetMode) {
          setActiveTool(targetMode);
          setLeftTab(targetMode === "studio" ? "media" : "tools");
          setSmallPane(
            targetMode === "studio" || targetMode === "crop" ? "preview" : "inspector"
          );
        }
        setEditing(true);
        trackToolUsed(handoffTarget);
        showSnackbar(
          copy.notices.importedCount.replace("{count}", String(imported.length)),
          "success"
        );
      }

      if (errors.length > 0) {
        showSnackbar(errors[0], "error");
      }
      setImporting(false);
    },
    [
      capabilities.recommendedMaxFileSizeMb,
      copy.notices,
      handoffTarget,
      selectedClipId,
      showSnackbar,
      updateProjectWithHistory,
    ]
  );

  // Receive file handoff from Screen Recorder / Capture Bug Report / other tools
  useToolFile(handoffTarget, (file) => {
    void handleImportFiles([file], initialMode);
  });

  const handleRestoreSavedProject = () => {
    try {
      const raw = localStorage.getItem(PROJECT_STORAGE_KEY);
      if (!raw) return;
      const parsed = parseProjectConfig(raw);
      if (!parsed) return;
      setProject(parsed.project);
      setAssets(
        parsed.assets.map((ref) => ({
          ...ref,
          fps: null,
          thumbnails: [],
          missing: true,
        }))
      );
      if (parsed.project.videoClips[0]) {
        setSelectedClipId(parsed.project.videoClips[0].id);
      }
      setLeftTab("media");
      setSmallPane("library");
      setEditing(true);
      showSnackbar(copy.notices.restored, "info");
    } catch {
      showSnackbar(copy.notices.restoreError, "error");
    }
  };

  const handleRelinkAsset = async (assetId: string, file: File) => {
    try {
      const inspected = await inspectMediaFile(file);
      setAssets((prev) =>
        prev.map((a) => (a.id === assetId ? { ...inspected, id: assetId } : a))
      );
      showSnackbar(copy.notices.relinked.replace("{name}", file.name), "success");
    } catch (err) {
      showSnackbar(
        err instanceof Error ? err.message : copy.notices.relinkError,
        "error"
      );
    }
  };

  // Playback loop advancing timeline playhead
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      setPlayheadTime((prev) => {
        const next = prev + dt;
        if (next >= totalDuration) {
          setIsPlaying(false);
          return totalDuration;
        }
        return next;
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, totalDuration]);

  const resolvedAtPlayhead = useMemo(
    () => resolveClipAtTime(project.videoClips, playheadTime),
    [project.videoClips, playheadTime]
  );

  const selectedClip = useMemo(
    () =>
      project.videoClips.find((c) => c.id === selectedClipId) ??
      resolvedAtPlayhead?.clip ??
      project.videoClips[0] ??
      null,
    [project.videoClips, selectedClipId, resolvedAtPlayhead]
  );

  const handleSplitAtPlayhead = useCallback(() => {
    const resolved = resolveClipAtTime(project.videoClips, playheadTime);
    if (!resolved) return;
    updateProjectWithHistory((p) => ({
      ...p,
      videoClips: splitVideoClipAtTime(p.videoClips, resolved.clip.id, playheadTime),
    }));
  }, [playheadTime, project.videoClips, updateProjectWithHistory]);

  // Keyboard shortcuts (ignored inside inputs/textareas)
  useEffect(() => {
    if (!editing || exportOpen || shortcutsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable ||
          (e.code === "Space" && Boolean(target.closest("button, a, [role='button']"))))
      ) {
        return;
      }

      if (e.code === "Space") {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setPlayheadTime((t) => Math.max(0, t - (e.shiftKey ? 5 : 1)));
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setPlayheadTime((t) => Math.min(totalDuration, t + (e.shiftKey ? 5 : 1)));
      } else if (e.key.toLowerCase() === "s" && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        handleSplitAtPlayhead();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "d") {
        e.preventDefault();
        if (selectedClip) {
          updateProjectWithHistory((p) => ({
            ...p,
            videoClips: duplicateVideoClip(p.videoClips, selectedClip.id),
          }));
        }
      } else if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedClip && project.videoClips.length > 1) {
          e.preventDefault();
          updateProjectWithHistory((p) => ({
            ...p,
            videoClips: deleteVideoClip(p.videoClips, selectedClip.id),
          }));
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    editing,
    exportOpen,
    shortcutsOpen,
    handleRedo,
    handleSplitAtPlayhead,
    handleUndo,
    project.videoClips.length,
    selectedClip,
    totalDuration,
    updateProjectWithHistory,
  ]);

  const filteredAssets = assets.filter((a) => {
    if (mediaFilter !== "all" && a.kind !== mediaFilter) return false;
    if (mediaSearch && !a.name.toLowerCase().includes(mediaSearch.toLowerCase()))
      return false;
    return true;
  });

  const hasWorkspaceMedia = assets.length > 0 || project.videoClips.length > 0;

  return (
    <div className={s.studioShell}>
      <QuickStart
        onFilesSelected={(files, mode) =>
          void handleImportFiles(files, mode ?? initialMode)
        }
        importing={importing}
        hasSavedProject={hasSavedProject}
        onRestoreProject={handleRestoreSavedProject}
        onResume={hasWorkspaceMedia ? () => setEditing(true) : undefined}
      />
      <dialog
        ref={editorRef}
        className={s.editorDialog}
        aria-label={copy.editorTitle}
        onCancel={(event) => {
          if (event.target !== event.currentTarget) return;
          event.preventDefault();
          leaveEditor();
        }}
      >
        {editing && (
          <>
            <header className={s.topBar}>
              <div className={s.editorIdentity}>
                <ActionButton
                  size="sm"
                  variant="ghost"
                  iconOnly
                  onClick={leaveEditor}
                  aria-label={copy.leaveEditor}
                >
                  <ArrowLeft size={18} />
                </ActionButton>
                <span className={s.editorMark} aria-hidden="true">
                  <Clapperboard size={18} />
                </span>
                <InlineTitleInput
                  className={s.projectTitleInput}
                  value={project.name}
                  onChange={(e) => setProject((p) => ({ ...p, name: e.target.value }))}
                  aria-label={copy.projectName}
                  size="sm"
                />
              </div>

              <div className={s.topBarGroup}>
                <ActionButton
                  variant="ghost"
                  size="sm"
                  iconOnly
                  onClick={handleUndo}
                  disabled={!canUndo}
                  aria-label={copy.undo}
                >
                  <Undo2 size={14} />
                </ActionButton>
                <ActionButton
                  variant="ghost"
                  size="sm"
                  iconOnly
                  onClick={handleRedo}
                  disabled={!canRedo}
                  aria-label={copy.redo}
                >
                  <Redo2 size={14} />
                </ActionButton>
                <ActionButton
                  variant="ghost"
                  size="sm"
                  iconOnly
                  onClick={() =>
                    downloadBlob(
                      new Blob([serializeProjectConfig(project, assets)], {
                        type: "application/json",
                      }),
                      `${project.name.toLowerCase().replace(/\s+/g, "-")}.ramupod-video.json`
                    )
                  }
                  aria-label={copy.saveProject}
                >
                  <Save size={14} />
                </ActionButton>
                <ActionButton
                  variant="ghost"
                  size="sm"
                  iconOnly
                  onClick={() => setShortcutsOpen(true)}
                  aria-label={copy.shortcutsTitle}
                >
                  <Keyboard size={14} />
                </ActionButton>
                <ActionButton
                  variant="primary"
                  onClick={() => {
                    setIsPlaying(false);
                    setExportOpen(true);
                  }}
                >
                  <Download size={15} />
                  {copy.export}
                </ActionButton>
              </div>
            </header>

            <div className={s.compactTabs}>
              <SegmentedTabs
                ariaLabel={copy.editorTitle}
                size="sm"
                value={smallPane}
                onChange={setSmallPane}
                options={[
                  { value: "preview", label: copy.preview },
                  { value: "library", label: copy.library },
                  { value: "inspector", label: copy.inspector },
                ]}
              />
            </div>
            <div className={s.editorGrid} data-pane={smallPane}>
              <aside
                className={`${s.panelCard} ${s.libraryPane}`}
                aria-label={copy.library}
              >
                <div className={s.panelTabs}>
                  <SegmentedTabs
                    ariaLabel={copy.library}
                    idPrefix="video-library"
                    size="sm"
                    value={leftTab}
                    onChange={setLeftTab}
                    options={[
                      { value: "media", label: copy.media, badge: assets.length },
                      { value: "tools", label: copy.tools },
                    ]}
                  />
                </div>

                <div
                  className={s.panelBody}
                  role="tabpanel"
                  id={`video-library-panel-${leftTab}`}
                  aria-labelledby={`video-library-tab-${leftTab}`}
                >
                  {leftTab === "tools" ? (
                    <div className={s.toolList}>
                      <ActionButton
                        variant="ghost"
                        size="sm"
                        aria-pressed={activeTool === "studio"}
                        onClick={() => setActiveTool("studio")}
                      >
                        <Sliders size={15} /> {copy.studioToolLabel}
                      </ActionButton>
                      {STUDIO_TOOL_GROUPS.map(({ label, tools }) => (
                        <div className={s.toolGroup} key={label}>
                          <h3>{copy[label]}</h3>
                          {tools.map(({ mode, Icon }) => (
                            <ActionButton
                              key={mode}
                              variant="ghost"
                              size="sm"
                              aria-pressed={activeTool === mode}
                              onClick={() => {
                                setActiveTool(mode);
                                setSmallPane(mode === "crop" ? "preview" : "inspector");
                              }}
                            >
                              <Icon size={15} /> {copy.actions[mode]}
                            </ActionButton>
                          ))}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                      <ActionButton
                        variant="secondary"
                        loading={importing}
                        onClick={() => addMediaInputRef.current?.click()}
                      >
                        <Plus size={14} /> {copy.addMedia}
                      </ActionButton>

                      <TextField
                        className={s.textInput}
                        placeholder={copy.searchMedia}
                        value={mediaSearch}
                        onChange={(e) => setMediaSearch(e.target.value)}
                        standalone
                        aria-label={copy.searchMedia}
                      />

                      <div className={s.presetChips}>
                        {(["all", "video", "audio", "image"] as const).map((kind) => (
                          <button
                            key={kind}
                            type="button"
                            className={`${s.presetChip} ${
                              mediaFilter === kind ? s.presetChipActive : ""
                            }`}
                            onClick={() => setMediaFilter(kind)}
                          >
                            {copy.mediaKinds[kind]}
                          </button>
                        ))}
                      </div>

                      {filteredAssets.map((asset) => (
                        <div key={asset.id} className={s.mediaItemCard}>
                          <div className={s.mediaThumb}>
                            {asset.thumbnails[0] ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={asset.thumbnails[0]}
                                alt={asset.name}
                                className={s.mediaThumb}
                              />
                            ) : asset.kind === "audio" ? (
                              <Music size={18} />
                            ) : (
                              <ImageIcon size={18} />
                            )}
                          </div>
                          <div style={{ minWidth: 0 }}>
                            <div className={s.mediaMetaTitle} title={asset.name}>
                              {asset.name}
                            </div>
                            <div className={s.mediaMetaSub}>
                              {asset.duration > 0
                                ? formatTimestamp(asset.duration)
                                : `${asset.width}×${asset.height}`}{" "}
                              · {formatBytes(asset.sizeBytes)}
                            </div>
                            <div className={s.mediaItemActions}>
                              {asset.missing ? (
                                <button
                                  type="button"
                                  className={s.presetChip}
                                  onClick={() => {
                                    relinkInputRef.current = { assetId: asset.id };
                                    relinkFileRef.current?.click();
                                  }}
                                >
                                  <FolderOpen size={12} /> {copy.relinkBtn}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className={s.presetChip}
                                  onClick={() => {
                                    if (asset.kind === "video") {
                                      updateProjectWithHistory((p) => ({
                                        ...p,
                                        videoClips: recalculateSequentialTimeline([
                                          ...p.videoClips,
                                          createVideoClip(asset, getProjectDuration(p)),
                                        ]),
                                      }));
                                    } else if (asset.kind === "audio") {
                                      updateProjectWithHistory((p) => ({
                                        ...p,
                                        audioClips: [
                                          ...p.audioClips,
                                          createAudioClip(asset, 0),
                                        ],
                                      }));
                                    }
                                  }}
                                >
                                  {copy.addToTimelineBtn}
                                </button>
                              )}
                              <button
                                type="button"
                                className={s.presetChip}
                                onClick={() => {
                                  revokeMediaAssetUrl(asset);
                                  setAssets((prev) =>
                                    prev.filter((a) => a.id !== asset.id)
                                  );
                                }}
                                aria-label={copy.removeAssetLabel.replace(
                                  "{name}",
                                  asset.name
                                )}
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </aside>

              {/* Center Video Preview Canvas */}
              <div className={s.previewPane}>
                <PreviewCanvas
                  project={project}
                  assetsMap={assetsMap}
                  activeClip={selectedClip}
                  activeClipSourceTime={
                    resolvedAtPlayhead?.sourceTime ?? selectedClip?.inPoint ?? 0
                  }
                  playheadTime={playheadTime}
                  totalDuration={totalDuration}
                  isPlaying={isPlaying}
                  activeTool={activeTool}
                  onTogglePlay={() => setIsPlaying((p) => !p)}
                  onSeek={(time) => {
                    setIsPlaying(false);
                    setPlayheadTime(time);
                  }}
                  onStepFrame={(delta) => {
                    setIsPlaying(false);
                    setPlayheadTime((t) =>
                      Math.max(0, Math.min(totalDuration, t + delta))
                    );
                  }}
                  onUpdateCrop={(crop: CropRect | null) => {
                    if (!selectedClip) return;
                    updateProjectWithHistory((p) => ({
                      ...p,
                      videoClips: p.videoClips.map((c) =>
                        c.id === selectedClip.id
                          ? { ...c, transform: { ...c.transform, crop } }
                          : c
                      ),
                    }));
                  }}
                  onUpdateOverlayPosition={(overlayId, x, y) => {
                    setProject((p) => ({
                      ...p,
                      overlays: p.overlays.map((ov) =>
                        ov.id === overlayId ? { ...ov, x, y } : ov
                      ),
                    }));
                  }}
                  videoRef={videoRef}
                />
              </div>

              <div className={s.inspectorPane}>
                <div className={s.inspectorHeading}>
                  <Sliders size={15} aria-hidden="true" />
                  <h2>{copy.inspector}</h2>
                  <span>
                    {activeTool === "studio"
                      ? copy.studioToolLabel
                      : copy.actions[activeTool]}
                  </span>
                </div>
                <ContextualPanel
                  activeTool={activeTool}
                  project={project}
                  assets={assets}
                  selectedClip={selectedClip}
                  playheadTime={playheadTime}
                  totalDuration={totalDuration}
                  onUpdateProject={updateProjectWithHistory}
                  onUpdateClip={(clipId, updater) =>
                    updateProjectWithHistory((p) => ({
                      ...p,
                      videoClips: recalculateSequentialTimeline(
                        p.videoClips.map((c) => (c.id === clipId ? updater(c) : c))
                      ),
                    }))
                  }
                  onSeek={(t) => {
                    setIsPlaying(false);
                    setPlayheadTime(t);
                  }}
                  onOpenExport={() => setExportOpen(true)}
                  onNotice={(msg, kind) => showSnackbar(msg, kind ?? "info")}
                />
              </div>
            </div>

            {/* Bottom Timeline */}
            <TimelineEditor
              project={project}
              assetsMap={assetsMap}
              selectedClipId={selectedClip?.id ?? null}
              playheadTime={playheadTime}
              totalDuration={totalDuration}
              onSelectClip={(id) => {
                setSelectedClipId(id);
                const clip = project.videoClips.find((c) => c.id === id);
                if (clip) setPlayheadTime(clip.startTime);
              }}
              onSeek={(t) => {
                setIsPlaying(false);
                setPlayheadTime(t);
              }}
              onSplitAtPlayhead={handleSplitAtPlayhead}
              onDuplicateClip={(id) =>
                updateProjectWithHistory((p) => ({
                  ...p,
                  videoClips: duplicateVideoClip(p.videoClips, id),
                }))
              }
              onDeleteClip={(id) =>
                updateProjectWithHistory((p) => ({
                  ...p,
                  videoClips: deleteVideoClip(p.videoClips, id),
                }))
              }
              onReorderClip={(from, to) =>
                updateProjectWithHistory((p) => ({
                  ...p,
                  videoClips: reorderVideoClips(p.videoClips, from, to),
                }))
              }
              onTrimClip={(clipId, inPoint, outPoint) =>
                setProject((p) => ({
                  ...p,
                  videoClips: recalculateSequentialTimeline(
                    p.videoClips.map((c: VideoClip) =>
                      c.id === clipId ? { ...c, inPoint, outPoint } : c
                    )
                  ),
                }))
              }
            />
            <Snackbar
              snackbar={snackbar}
              onDismiss={dismissSnackbar}
              inline
              className={s.editorSnackbar}
            />
          </>
        )}

        {/* Hidden inputs for adding & relinking media */}
        <input
          ref={addMediaInputRef}
          type="file"
          multiple
          accept={MEDIA_ACCEPT}
          hidden
          onChange={(e) => {
            if (e.target.files?.length) void handleImportFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <input
          ref={relinkFileRef}
          type="file"
          accept={MEDIA_ACCEPT}
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            const targetId = relinkInputRef.current?.assetId;
            if (file && targetId) void handleRelinkAsset(targetId, file);
            e.target.value = "";
          }}
        />

        <ExportModal
          open={exportOpen}
          onClose={() => setExportOpen(false)}
          project={project}
          assets={assets}
          onUpdateProject={updateProjectWithHistory}
        />

        <ShortcutsDialog
          open={shortcutsOpen}
          onClose={() => setShortcutsOpen(false)}
          title={copy.shortcutsTitle}
          items={[
            { key: "Space", description: copy.shortcutPlayPause },
            { key: "← / →", description: copy.shortcutSeek },
            { key: "Shift + ← / →", description: copy.shortcutSeekLarge },
            { key: "S", description: copy.shortcutSplit },
            { key: "Delete", description: copy.shortcutDelete },
            { key: `${modifier} + Z`, description: copy.shortcutUndo },
            { key: `${modifier} + Shift + Z`, description: copy.shortcutRedo },
            { key: `${modifier} + D`, description: copy.shortcutDuplicate },
            { key: "Esc", description: copy.shortcutEscape },
          ]}
        />
      </dialog>
      {!editing && <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />}
    </div>
  );
}
