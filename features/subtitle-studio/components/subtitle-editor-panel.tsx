"use client";

import { CustomSelect } from "@/components/ui/custom-select";
import { TextField, TextAreaField } from "@/components/ui/text-field";
import { Checkbox } from "@/components/ui/checkbox";
import { RangeInput } from "@/components/ui/range-input";
import { NumberInput } from "@/components/ui/number-input";
import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  EyeOff,
  List,
  Palette,
  Play,
  Plus,
  Scissors,
  Search,
  ClipboardPaste,
  Trash2,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { formatVttTimestamp, parseTimestampMs } from "../lib/formats";
import {
  DEFAULT_SUBTITLE_STYLE,
  SUBTITLE_STYLE_PRESETS,
  VALIDATION_PROFILES,
} from "../lib/presets";
import {
  applyTwoPointDrift,
  distributeTranscriptToCues,
  removeOverlaps,
  searchAndReplaceCues,
  shiftCues,
  splitCueAtMs,
  validateSubtitleTrack,
  wrapSubtitleLines,
  type ShiftScope,
} from "../lib/timing-and-validation";
import type {
  SubtitleCue,
  SubtitlePositionAnchor,
  SubtitleProject,
  SubtitleStyle,
  ValidationProfileId,
} from "../lib/types";
import local from "../styles.module.css";

interface SubtitleEditorPanelProps {
  project: SubtitleProject;
  currentTimeMs: number;
  selectedCueId: string | null;
  onSelectCue: (id: string) => void;
  onSeekMs: (ms: number) => void;
  onUpdateProject: (updater: (prev: SubtitleProject) => SubtitleProject) => void;
  onNotify: (msg: string) => void;
}

const ANCHORS: { id: SubtitlePositionAnchor; x: number; y: number }[] = [
  { id: "top-left", x: 18, y: 14 },
  { id: "top-center", x: 50, y: 14 },
  { id: "top-right", x: 82, y: 14 },
  { id: "middle-left", x: 18, y: 50 },
  { id: "center", x: 50, y: 50 },
  { id: "middle-right", x: 82, y: 50 },
  { id: "bottom-left", x: 18, y: 88 },
  { id: "bottom-center", x: 50, y: 88 },
  { id: "bottom-right", x: 82, y: 88 },
];

export function SubtitleEditorPanel({
  project,
  currentTimeMs,
  selectedCueId,
  onSelectCue,
  onSeekMs,
  onUpdateProject,
  onNotify,
}: SubtitleEditorPanelProps) {
  const { locale, t } = useI18n();
  const copy = t.subtitleStudio;

  const [tab, setTab] = useState<"subtitles" | "style" | "timing" | "review">(
    "subtitles"
  );
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [replaceText, setReplaceText] = useState("");
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [wholeWord, setWholeWord] = useState(false);

  const [showTranscriptPaste, setShowTranscriptPaste] = useState(false);
  const [transcriptText, setTranscriptText] = useState("");

  // Timing tools state
  const [shiftMs, setShiftMs] = useState(1500);
  const [shiftScope, setShiftScope] = useState<ShiftScope>("all");
  const [driftOrig1, setDriftOrig1] = useState("00:00:02.000");
  const [driftCorr1, setDriftCorr1] = useState("00:00:02.000");
  const [driftOrig2, setDriftOrig2] = useState("00:01:00.000");
  const [driftCorr2, setDriftCorr2] = useState("00:01:02.000");

  const activeTrack =
    project.tracks.find((tr) => tr.id === project.activeTrackId) ?? project.tracks[0];
  const cues = activeTrack?.cues ?? [];

  const updateActiveCues = (fn: (prev: SubtitleCue[]) => SubtitleCue[]) => {
    onUpdateProject((prev) => ({
      ...prev,
      tracks: prev.tracks.map((tr) =>
        tr.id === prev.activeTrackId ? { ...tr, cues: fn(tr.cues) } : tr
      ),
    }));
  };

  const selectedCue = cues.find((c) => c.id === selectedCueId) ?? null;
  const findings = validateSubtitleTrack(
    cues,
    project.mediaMeta?.durationMs ?? null,
    project.validationConfig
  );

  const addCueAtPlayhead = () => {
    const startMs = Math.max(0, Math.round(currentTimeMs));
    const endMs = startMs + 2500;
    const newCue: SubtitleCue = {
      id: `cue-${Date.now()}`,
      startMs,
      endMs,
      text: copy.newCueDefaultText,
    };
    updateActiveCues((prev) => [...prev, newCue].sort((a, b) => a.startMs - b.startMs));
    onSelectCue(newCue.id);
  };

  const patchStyle = (partial: Partial<SubtitleStyle>) => {
    onUpdateProject((prev) => ({
      ...prev,
      style: { ...prev.style, ...partial },
    }));
  };

  return (
    <section className={local.panel} aria-label={copy.subtitleWorkspaceTitle}>
      {/* Tracks & Bilingual Selector */}
      <div className={local.row} style={{ justifyContent: "space-between" }}>
        <div className={local.row}>
          <CustomSelect
            variant="compact"
            ariaLabel={copy.activeTrackLabel}
            value={activeTrack?.id ?? ""}
            onChange={(value) => onUpdateProject((p) => ({ ...p, activeTrackId: value }))}
            options={[
              ...project.tracks.map((tr) => ({
                value: String(tr.id),
                label: `${tr.name} (${tr.language})`,
              })),
            ]}
          />
          <button
            type="button"
            className={local.btnSmall}
            onClick={() =>
              onUpdateProject((p) => ({
                ...p,
                tracks: p.tracks.map((tr) =>
                  tr.id === activeTrack?.id ? { ...tr, visible: !tr.visible } : tr
                ),
              }))
            }
            title={copy.toggleTrackVis}
          >
            {activeTrack?.visible ? <Eye size={13} /> : <EyeOff size={13} />}
          </button>
          <button
            type="button"
            className={local.btnSmall}
            onClick={() => {
              const id = `track-${Date.now()}`;
              onUpdateProject((p) => ({
                ...p,
                activeTrackId: id,
                tracks: [
                  ...p.tracks,
                  {
                    id,
                    name: `${copy.translatedTrackName} ${p.tracks.length}`,
                    language: p.tracks[0]?.language === "en" ? "id" : "en",
                    type: "translated",
                    visible: true,
                    cues: (p.tracks[0]?.cues ?? []).map((c) => ({
                      ...c,
                      id: `${c.id}-${id}`,
                      text: "",
                    })),
                  },
                ],
              }));
            }}
            title={copy.addTrackBtn}
          >
            <Plus size={13} />
            {copy.addTrackBtn}
          </button>
        </div>

        {/* Workspace Tabs */}
        <div className={local.row}>
          {(
            [
              ["subtitles", copy.tabSubtitles, List],
              ["style", copy.tabStyle, Palette],
              ["timing", copy.tabTiming, Clock],
              ["review", `${copy.tabReview} (${findings.length})`, CheckCircle2],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              className={`${local.btnSmall} ${tab === id ? local.btnActive : ""}`}
              onClick={() => setTab(id)}
            >
              <Icon size={13} />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: SUBTITLES LIST */}
      {tab === "subtitles" && (
        <div style={{ display: "grid", gap: "10px" }}>
          <div className={local.row}>
            <button type="button" className={local.btnSmall} onClick={addCueAtPlayhead}>
              <Plus size={13} />
              {copy.addCueBtn} (N)
            </button>
            <button
              type="button"
              className={local.btnSmall}
              disabled={!selectedCue}
              onClick={() => {
                if (!selectedCue) return;
                updateActiveCues((prev) =>
                  prev.map((c) =>
                    c.id === selectedCue.id
                      ? { ...c, startMs: Math.min(c.endMs - 100, currentTimeMs) }
                      : c
                  )
                );
              }}
            >
              {copy.setInBtn} (I)
            </button>
            <button
              type="button"
              className={local.btnSmall}
              disabled={!selectedCue}
              onClick={() => {
                if (!selectedCue) return;
                updateActiveCues((prev) =>
                  prev.map((c) =>
                    c.id === selectedCue.id
                      ? { ...c, endMs: Math.max(c.startMs + 100, currentTimeMs) }
                      : c
                  )
                );
              }}
            >
              {copy.setOutBtn} (O)
            </button>
            <button
              type="button"
              className={local.btnSmall}
              disabled={!selectedCue}
              onClick={() => {
                if (!selectedCue) return;
                const [first, second] = splitCueAtMs(
                  selectedCue,
                  currentTimeMs > selectedCue.startMs && currentTimeMs < selectedCue.endMs
                    ? currentTimeMs
                    : (selectedCue.startMs + selectedCue.endMs) / 2
                );
                updateActiveCues((prev) =>
                  prev.flatMap((c) => (c.id === selectedCue.id ? [first, second] : [c]))
                );
              }}
            >
              <Scissors size={13} />
              {copy.splitBtn} (S)
            </button>
            <button
              type="button"
              className={local.btnSmall}
              onClick={() => setShowTranscriptPaste((p) => !p)}
            >
              <ClipboardPaste size={13} />
              {copy.pasteTranscriptBtn}
            </button>
            <button
              type="button"
              className={local.btnSmall}
              onClick={() => setShowSearch((p) => !p)}
              aria-label={copy.searchBtn}
            >
              <Search size={13} />
            </button>
          </div>

          {showSearch && (
            <div
              style={{
                padding: "10px",
                borderRadius: "12px",
                border: "1px solid var(--border)",
                background: "var(--surface-inset)",
                display: "grid",
                gap: "8px",
              }}
            >
              <div className={local.row}>
                <TextField
                  className={local.input}
                  style={{ flex: 1 }}
                  placeholder={copy.searchPh}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  standalone
                  aria-label={copy.searchPh}
                />
                <TextField
                  className={local.input}
                  style={{ flex: 1 }}
                  placeholder={copy.replacePh}
                  value={replaceText}
                  onChange={(e) => setReplaceText(e.target.value)}
                  standalone
                  aria-label={copy.replacePh}
                />
              </div>
              <div className={local.row} style={{ justifyContent: "space-between" }}>
                <div className={local.row}>
                  <label
                    style={{
                      fontSize: "12px",
                      display: "inline-flex",
                      gap: "4px",
                      alignItems: "center",
                    }}
                  >
                    <Checkbox
                      checked={caseSensitive}
                      onChange={(e) => setCaseSensitive(e.target.checked)}
                    />
                    {copy.caseSensitiveLabel}
                  </label>
                  <label
                    style={{
                      fontSize: "12px",
                      display: "inline-flex",
                      gap: "4px",
                      alignItems: "center",
                    }}
                  >
                    <Checkbox
                      checked={wholeWord}
                      onChange={(e) => setWholeWord(e.target.checked)}
                    />
                    {copy.wholeWordLabel}
                  </label>
                </div>
                <button
                  type="button"
                  className={local.btnSmall}
                  disabled={!searchQuery}
                  onClick={() => {
                    const res = searchAndReplaceCues(cues, searchQuery, replaceText, {
                      caseSensitive,
                      wholeWord,
                    });
                    updateActiveCues(() => res.nextCues);
                    onNotify(copy.replacedCountMsg.replace("{count}", String(res.count)));
                  }}
                >
                  {copy.replaceAllBtn}
                </button>
              </div>
            </div>
          )}

          {showTranscriptPaste && (
            <div
              style={{
                padding: "10px",
                borderRadius: "12px",
                border: "1px solid var(--border)",
                background: "var(--surface-inset)",
                display: "grid",
                gap: "8px",
              }}
            >
              <TextAreaField
                className={local.textarea}
                placeholder={copy.transcriptPastePh}
                value={transcriptText}
                onChange={(e) => setTranscriptText(e.target.value)}
                standalone
                aria-label={copy.transcriptPastePh}
              />
              <p className={local.disclaimer}>{copy.estimatedTimingDisclaimer}</p>
              <button
                type="button"
                className={local.btnSmall}
                disabled={!transcriptText.trim()}
                onClick={() => {
                  const total = project.mediaMeta?.durationMs || 30_000;
                  const generated = distributeTranscriptToCues(
                    transcriptText,
                    0,
                    total,
                    project.validationConfig.maxCharsPerLine
                  );
                  updateActiveCues(() => generated);
                  setShowTranscriptPaste(false);
                  setTranscriptText("");
                }}
              >
                {copy.distributeTranscriptBtn}
              </button>
            </div>
          )}

          <div className={local.cueList}>
            {cues.map((cue, idx) => {
              const isSelected = cue.id === selectedCueId;
              const durMs = Math.max(0, cue.endMs - cue.startMs);
              const cps =
                durMs > 0 ? cue.text.replace(/\s+/g, "").length / (durMs / 1000) : 0;

              return (
                <div
                  key={cue.id}
                  className={`${local.cueRow} ${isSelected ? local.cueRowSelected : ""}`}
                  onClick={() => {
                    onSelectCue(cue.id);
                    onSeekMs(cue.startMs);
                  }}
                >
                  <div className={local.cueHeader}>
                    <div className={local.row}>
                      <span className={local.cueNum}>#{idx + 1}</span>
                      <TextField
                        className={`${local.input} ${local.inputMono}`}
                        style={{ width: "102px" }}
                        defaultValue={formatVttTimestamp(cue.startMs)}
                        key={`s-${cue.id}-${cue.startMs}`}
                        onBlur={(e) => {
                          const ms = parseTimestampMs(e.target.value);
                          if (ms !== null && ms < cue.endMs) {
                            updateActiveCues((prev) =>
                              prev.map((c) =>
                                c.id === cue.id ? { ...c, startMs: ms } : c
                              )
                            );
                          }
                        }}
                        onClick={(e) => e.stopPropagation()}
                        aria-label={`${copy.startTimeLabel} #${idx + 1}`}
                        standalone
                      />
                      <span>→</span>
                      <TextField
                        className={`${local.input} ${local.inputMono}`}
                        style={{ width: "102px" }}
                        defaultValue={formatVttTimestamp(cue.endMs)}
                        key={`e-${cue.id}-${cue.endMs}`}
                        onBlur={(e) => {
                          const ms = parseTimestampMs(e.target.value);
                          if (ms !== null && ms > cue.startMs) {
                            updateActiveCues((prev) =>
                              prev.map((c) => (c.id === cue.id ? { ...c, endMs: ms } : c))
                            );
                          }
                        }}
                        onClick={(e) => e.stopPropagation()}
                        aria-label={`${copy.endTimeLabel} #${idx + 1}`}
                        standalone
                      />
                      <span style={{ fontSize: "11px", color: "var(--muted)" }}>
                        {(durMs / 1000).toFixed(1)}s • {cps.toFixed(0)} CPS
                      </span>
                    </div>

                    <div className={local.row}>
                      <button
                        type="button"
                        className={local.btnSmall}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSeekMs(cue.startMs);
                        }}
                        aria-label={copy.playCueBtn}
                      >
                        <Play size={12} />
                      </button>
                      <button
                        type="button"
                        className={local.btnSmall}
                        onClick={(e) => {
                          e.stopPropagation();
                          const clone: SubtitleCue = {
                            ...cue,
                            id: `cue-dup-${Date.now()}`,
                            startMs: cue.endMs + 100,
                            endMs: cue.endMs + 100 + durMs,
                          };
                          updateActiveCues((prev) =>
                            [...prev, clone].sort((a, b) => a.startMs - b.startMs)
                          );
                        }}
                        aria-label={copy.duplicateCueBtn}
                      >
                        <Copy size={12} />
                      </button>
                      <button
                        type="button"
                        className={local.btnSmall}
                        onClick={(e) => {
                          e.stopPropagation();
                          updateActiveCues((prev) => prev.filter((c) => c.id !== cue.id));
                        }}
                        aria-label={copy.deleteCueBtn}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>

                  <TextAreaField
                    className={local.textarea}
                    value={cue.text}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) =>
                      updateActiveCues((prev) =>
                        prev.map((c) =>
                          c.id === cue.id ? { ...c, text: e.target.value } : c
                        )
                      )
                    }
                    aria-label={`${copy.cueTextLabel} #${idx + 1}`}
                    standalone
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: STYLE STUDIO */}
      {tab === "style" && (
        <div style={{ display: "grid", gap: "12px" }}>
          <strong style={{ fontSize: "12px" }}>{copy.stylePresetsLabel}</strong>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(115px, 1fr))",
              gap: "8px",
            }}
          >
            {SUBTITLE_STYLE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={`${local.btnSmall} ${
                  project.style.presetId === preset.id ? local.btnActive : ""
                }`}
                onClick={() => patchStyle(preset.style)}
              >
                {locale === "id" ? preset.nameId : preset.nameEn}
              </button>
            ))}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
            <label style={{ fontSize: "12px", fontWeight: 600 }}>
              {copy.fontSizeLabel} ({project.style.fontSizePx}px)
              <RangeInput
                min={14}
                max={42}
                value={project.style.fontSizePx}
                onChange={(e) => patchStyle({ fontSizePx: Number(e.target.value) })}
              />
            </label>
            <CustomSelect
              label={copy.bgModeLabel}
              layout="stacked"
              value={project.style.backgroundMode}
              onChange={(value) =>
                patchStyle({
                  backgroundMode: value as SubtitleStyle["backgroundMode"],
                })
              }
              options={[
                { value: "none", label: copy.bgNone },
                { value: "translucent", label: copy.bgTranslucent },
                { value: "solid", label: copy.bgSolid },
                { value: "boxed", label: copy.bgBoxed },
              ]}
            />
            <label style={{ fontSize: "12px", fontWeight: 600 }}>
              {copy.textColorLabel}
              <input
                type="color"
                value={project.style.textColor}
                onChange={(e) => patchStyle({ textColor: e.target.value })}
                style={{ display: "block", width: "100%", height: "34px" }}
              />
            </label>
            <label style={{ fontSize: "12px", fontWeight: 600 }}>
              {copy.bgColorLabel}
              <input
                type="color"
                value={project.style.backgroundColor}
                onChange={(e) => patchStyle({ backgroundColor: e.target.value })}
                style={{ display: "block", width: "100%", height: "34px" }}
              />
            </label>
          </div>

          <strong style={{ fontSize: "12px" }}>{copy.positionAnchorLabel}</strong>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, 1fr)",
              gap: "6px",
              maxWidth: "240px",
            }}
          >
            {ANCHORS.map((a) => (
              <button
                key={a.id}
                type="button"
                className={`${local.btnSmall} ${
                  project.style.anchor === a.id ? local.btnActive : ""
                }`}
                onClick={() =>
                  patchStyle({ anchor: a.id, offsetXPct: a.x, offsetYPct: a.y })
                }
              >
                {a.id
                  .split("-")
                  .map((w) => w[0].toUpperCase())
                  .join("")}
              </button>
            ))}
          </div>

          <button
            type="button"
            className={local.btnSmall}
            onClick={() => patchStyle(DEFAULT_SUBTITLE_STYLE)}
          >
            {copy.resetStyleBtn}
          </button>
        </div>
      )}

      {/* TAB 3: TIMING TOOLS */}
      {tab === "timing" && (
        <div style={{ display: "grid", gap: "12px" }}>
          <div
            style={{
              padding: "12px",
              borderRadius: "12px",
              border: "1px solid var(--border)",
              background: "var(--surface-inset)",
              display: "grid",
              gap: "8px",
            }}
          >
            <strong style={{ fontSize: "13px" }}>{copy.shiftTimingTitle}</strong>
            <div className={local.row}>
              <NumberInput
                className={`${local.input} ${local.inputMono}`}
                style={{ width: "110px" }}
                value={shiftMs}
                onChange={(e) => setShiftMs(Number(e.target.value) || 0)}
              />
              <span style={{ fontSize: "12px" }}>ms</span>
              <CustomSelect
                variant="compact"
                ariaLabel={locale === "id" ? "Cakupan pergeseran" : "Shift scope"}
                value={shiftScope}
                onChange={(value) => setShiftScope(value as ShiftScope)}
                options={[
                  { value: "all", label: copy.scopeAll },
                  { value: "selected", label: copy.scopeSelected },
                  { value: "after", label: copy.scopeAfterPlayhead },
                ]}
              />
              <button
                type="button"
                className={local.btnSmall}
                onClick={() => {
                  updateActiveCues((prev) =>
                    shiftCues(prev, shiftMs, shiftScope, {
                      selectedIds: selectedCueId ? new Set([selectedCueId]) : undefined,
                      afterMs: currentTimeMs,
                    })
                  );
                  onNotify(copy.timingAppliedMsg);
                }}
              >
                {copy.applyShiftBtn}
              </button>
            </div>
          </div>

          <div
            style={{
              padding: "12px",
              borderRadius: "12px",
              border: "1px solid var(--border)",
              background: "var(--surface-inset)",
              display: "grid",
              gap: "8px",
            }}
          >
            <strong style={{ fontSize: "13px" }}>{copy.driftTitle}</strong>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
              <label style={{ fontSize: "11px" }}>
                {copy.driftOrig1}
                <TextField
                  className={`${local.input} ${local.inputMono}`}
                  value={driftOrig1}
                  onChange={(e) => setDriftOrig1(e.target.value)}
                  standalone
                />
              </label>
              <label style={{ fontSize: "11px" }}>
                {copy.driftCorr1}
                <TextField
                  className={`${local.input} ${local.inputMono}`}
                  value={driftCorr1}
                  onChange={(e) => setDriftCorr1(e.target.value)}
                  standalone
                />
              </label>
              <label style={{ fontSize: "11px" }}>
                {copy.driftOrig2}
                <TextField
                  className={`${local.input} ${local.inputMono}`}
                  value={driftOrig2}
                  onChange={(e) => setDriftOrig2(e.target.value)}
                  standalone
                />
              </label>
              <label style={{ fontSize: "11px" }}>
                {copy.driftCorr2}
                <TextField
                  className={`${local.input} ${local.inputMono}`}
                  value={driftCorr2}
                  onChange={(e) => setDriftCorr2(e.target.value)}
                  standalone
                />
              </label>
            </div>
            <button
              type="button"
              className={local.btnSmall}
              onClick={() => {
                const o1 = parseTimestampMs(driftOrig1);
                const c1 = parseTimestampMs(driftCorr1);
                const o2 = parseTimestampMs(driftOrig2);
                const c2 = parseTimestampMs(driftCorr2);
                if (o1 !== null && c1 !== null && o2 !== null && c2 !== null) {
                  updateActiveCues((prev) => applyTwoPointDrift(prev, o1, c1, o2, c2));
                  onNotify(copy.timingAppliedMsg);
                }
              }}
            >
              {copy.applyDriftBtn}
            </button>
          </div>

          <div className={local.row}>
            <button
              type="button"
              className={local.btnSmall}
              onClick={() => {
                updateActiveCues((prev) =>
                  removeOverlaps(prev, project.validationConfig.minGapMs)
                );
                onNotify(copy.overlapsRemovedMsg);
              }}
            >
              {copy.removeOverlapsBtn}
            </button>
            <button
              type="button"
              className={local.btnSmall}
              onClick={() => {
                updateActiveCues((prev) =>
                  prev.map((c) => ({
                    ...c,
                    text: wrapSubtitleLines(
                      c.text,
                      project.validationConfig.maxCharsPerLine,
                      project.validationConfig.maxLines
                    ),
                  }))
                );
                onNotify(copy.linesWrappedMsg);
              }}
            >
              {copy.wrapLinesBtn}
            </button>
          </div>
        </div>
      )}

      {/* TAB 4: QUALITY CHECKER */}
      {tab === "review" && (
        <div style={{ display: "grid", gap: "10px" }}>
          <div className={local.row} style={{ justifyContent: "space-between" }}>
            <CustomSelect
              variant="compact"
              ariaLabel={locale === "id" ? "Profil validasi" : "Validation profile"}
              value={project.validationConfig.profileId}
              onChange={(value) =>
                onUpdateProject((p) => ({
                  ...p,
                  validationConfig: VALIDATION_PROFILES[value as ValidationProfileId],
                }))
              }
              options={[
                { value: "general", label: copy.profGeneral },
                { value: "accessibility", label: copy.profAccessibility },
                { value: "short-form", label: copy.profShortForm },
                { value: "educational", label: copy.profEducational },
              ]}
            />

            <button
              type="button"
              className={local.btnSmall}
              onClick={() =>
                updateActiveCues((prev) =>
                  removeOverlaps(
                    prev.filter((c) => c.text.trim().length > 0),
                    project.validationConfig.minGapMs
                  )
                )
              }
            >
              {copy.bulkRepairBtn}
            </button>
          </div>

          <div
            style={{ display: "grid", gap: "6px", maxHeight: "340px", overflowY: "auto" }}
          >
            {findings.length === 0 ? (
              <div
                className={local.badgeSuccess}
                style={{ padding: "12px", borderRadius: "12px" }}
              >
                {copy.noValidationIssues}
              </div>
            ) : (
              findings.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    onSelectCue(f.cueId);
                    onSeekMs(f.startMs);
                  }}
                  style={{
                    textAlign: "left",
                    padding: "8px 10px",
                    borderRadius: "10px",
                    border: "1px solid var(--border)",
                    background:
                      f.severity === "error"
                        ? "var(--error-bg)"
                        : f.severity === "warning"
                          ? "var(--warning-bg)"
                          : "var(--info-bg)",
                    color: "var(--text)",
                    fontSize: "12px",
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    cursor: "pointer",
                  }}
                >
                  <AlertCircle size={14} style={{ flexShrink: 0 }} />
                  <span>{f.detail}</span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </section>
  );
}
