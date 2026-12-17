"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  Check,
  Download,
  HelpCircle,
  Mic,
  Play,
  RotateCcw,
  Square,
  Trash2,
  Video,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomSelect } from "@/components/ui/custom-select";
import { TextAreaField, TextField } from "@/components/ui/text-field";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { downloadBlob } from "@/lib/browser/download";
import { SESSION_PRESETS } from "../constants";
import { analyzeSpeechTranscript } from "../services/answer-analysis";
import { makeStudioId } from "../store/storage";
import type {
  InterviewProject,
  MockAttempt,
  MockSession,
  PracticeMode,
  QuestionItem,
  RecordingMode,
} from "../types";
import styles from "../styles.module.css";

type StudioDict = Dictionary["interviewStudio"];

type SpeechRecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult:
    ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
};

export function MockInterviewTab({
  project,
  allQuestions,
  initialQuestionId,
  t,
  onUpdateProject,
  onStoreRecording,
  onLoadRecording,
  onRemoveRecording,
}: {
  project: InterviewProject;
  allQuestions: QuestionItem[];
  initialQuestionId?: string | null;
  t: StudioDict;
  onUpdateProject: (updater: (prev: InterviewProject) => InterviewProject) => void;
  onStoreRecording: (blob: Blob) => Promise<string>;
  onLoadRecording: (id: string) => Promise<Blob | null>;
  onRemoveRecording: (id: string) => Promise<void>;
}) {
  const [phase, setPhase] = useState<"setup" | "room" | "review">("setup");
  const [presetId, setPresetId] = useState<string>("hr");
  const [mode, setMode] = useState<PracticeMode>("guided");
  const [recordingMode, setRecordingMode] = useState<RecordingMode>("text");
  const [questionCount, setQuestionCount] = useState(4);
  const [mirrorPreview, setMirrorPreview] = useState(true);

  // Media state
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedVideoId, setSelectedVideoId] = useState("");
  const [selectedAudioId, setSelectedAudioId] = useState("");
  const [streamReady, setStreamReady] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);

  // Active session state
  const [sessionQuestions, setSessionQuestions] = useState<QuestionItem[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [textAnswer, setTextAnswer] = useState("");
  const [transcript, setTranscript] = useState("");
  const [showFollowUp, setShowFollowUp] = useState(false);
  const [confidenceAfter, setConfidenceAfter] = useState(3);
  const [attempts, setAttempts] = useState<MockAttempt[]>([]);
  const [completedSession, setCompletedSession] = useState<MockSession | null>(null);
  const [playbackUrls, setPlaybackUrls] = useState<Record<string, string>>({});
  const [timestampNoteDraft, setTimestampNoteDraft] = useState("");

  const streamRef = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const speechRef = useRef<SpeechRecognitionLike | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);

  const lang = project.language;

  const stopAllMedia = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      try {
        recorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    recorderRef.current = null;
    if (speechRef.current) {
      try {
        speechRef.current.stop();
      } catch {
        // ignore
      }
      speechRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setStreamReady(false);
    setIsRecording(false);
    setAudioLevel(0);
  }, []);

  useEffect(() => {
    return () => stopAllMedia();
  }, [stopAllMedia]);

  useEffect(() => {
    if (videoRef.current && streamRef.current && recordingMode === "video") {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [streamReady, recordingMode, phase]);

  const requestMediaCheck = async () => {
    setMediaError(null);
    stopAllMedia();
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setMediaError(
        "Media recording is not supported in this browser. You can use text-only practice."
      );
      return;
    }
    try {
      const constraints: MediaStreamConstraints = {
        audio: selectedAudioId ? { deviceId: { exact: selectedAudioId } } : true,
        video:
          recordingMode === "video"
            ? selectedVideoId
              ? { deviceId: { exact: selectedVideoId } }
              : true
            : false,
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;
      setStreamReady(true);

      const list = await navigator.mediaDevices.enumerateDevices().catch(() => []);
      setDevices(list);

      // Audio input level meter
      try {
        const ctx = new AudioContext();
        audioCtxRef.current = ctx;
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          analyser.getByteFrequencyData(data);
          const avg = data.reduce((a, b) => a + b, 0) / Math.max(1, data.length);
          setAudioLevel(Math.min(100, Math.round((avg / 128) * 100)));
          rafRef.current = requestAnimationFrame(tick);
        };
        tick();
      } catch {
        // AudioContext optional
      }
    } catch (err) {
      setMediaError(
        err instanceof Error
          ? `Permission denied or device unavailable: ${err.message}. You can still practice with text.`
          : "Permission denied or device unavailable."
      );
    }
  };

  const startMockSession = () => {
    const pool = [...allQuestions];
    let picked: QuestionItem[] = [];
    if (initialQuestionId) {
      const found = pool.find((q) => q.id === initialQuestionId);
      if (found) picked.push(found);
    }
    if (mode === "weak_areas") {
      const weak = pool.filter((q) => {
        const p = project.questionProgress[q.id];
        return (
          p?.markedDifficult ||
          (p && p.confidence > 0 && p.confidence <= 2) ||
          !project.answers[q.id]
        );
      });
      picked = [...picked, ...weak.filter((q) => !picked.some((p) => p.id === q.id))];
    } else {
      const rest = pool.filter((q) => !picked.some((p) => p.id === q.id));
      picked = [...picked, ...rest];
    }

    setSessionQuestions(picked.slice(0, Math.max(1, questionCount)));
    setCurrentIdx(0);
    setAttempts([]);
    setTextAnswer("");
    setTranscript("");
    setElapsedSeconds(0);
    setShowFollowUp(false);
    setConfidenceAfter(3);
    setPhase("room");
  };

  const beginAnswering = () => {
    setElapsedSeconds(0);
    setIsRecording(true);
    timerRef.current = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);

    // Start MediaRecorder if audio/video stream is ready
    if (
      recordingMode !== "text" &&
      streamRef.current &&
      typeof MediaRecorder !== "undefined"
    ) {
      chunksRef.current = [];
      try {
        const rec = new MediaRecorder(streamRef.current);
        rec.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
        };
        rec.start(250);
        recorderRef.current = rec;
      } catch {
        // Fallback to timer-only if MediaRecorder fails
      }
    }

    // Optional browser SpeechRecognition
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechCtor = win.SpeechRecognition ?? win.webkitSpeechRecognition;
    if (SpeechCtor) {
      try {
        const sr = new SpeechCtor();
        sr.continuous = true;
        sr.interimResults = true;
        sr.lang = lang === "id" ? "id-ID" : "en-US";
        sr.onresult = (event) => {
          let full = "";
          for (let i = 0; i < event.results.length; i++) {
            full += event.results[i][0]?.transcript ?? "";
            full += " ";
          }
          setTranscript(full.trim());
        };
        sr.onerror = () => {};
        sr.start();
        speechRef.current = sr;
      } catch {
        // Optional
      }
    }
  };

  const stopAnswering = async (): Promise<{
    recordingId?: string;
    recordingMimeType?: string;
    recordingBytes?: number;
  }> => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (speechRef.current) {
      try {
        speechRef.current.stop();
      } catch {
        // ignore
      }
      speechRef.current = null;
    }
    setIsRecording(false);

    const rec = recorderRef.current;
    if (rec && rec.state !== "inactive") {
      const blob = await new Promise<Blob>((resolve) => {
        rec.onstop = () => {
          resolve(new Blob(chunksRef.current, { type: rec.mimeType || "video/webm" }));
        };
        rec.stop();
      });
      recorderRef.current = null;
      if (blob.size > 0) {
        const id = await onStoreRecording(blob);
        return {
          recordingId: id,
          recordingMimeType: blob.type,
          recordingBytes: blob.size,
        };
      }
    }
    return {};
  };

  const commitCurrentAttempt = async (finish: boolean) => {
    const q = sessionQuestions[currentIdx];
    if (!q) return;
    const recMeta = isRecording ? await stopAnswering() : {};
    const nextAttempt: MockAttempt = {
      questionId: q.id,
      durationSeconds: elapsedSeconds,
      textAnswer,
      transcript,
      confidenceAfter,
      selfNotes: "",
      timestampedNotes: [],
      ...recMeta,
    };
    const nextAttempts = [...attempts, nextAttempt];
    setAttempts(nextAttempts);

    // Update question progress
    onUpdateProject((prev) => {
      const cur = prev.questionProgress[q.id] ?? {
        questionId: q.id,
        bookmarked: false,
        status: "practiced",
        confidence: 0,
        markedDifficult: false,
        lastPracticedAt: null,
        practiceCount: 0,
      };
      return {
        ...prev,
        questionProgress: {
          ...prev.questionProgress,
          [q.id]: {
            ...cur,
            confidence: confidenceAfter,
            status: confidenceAfter >= 4 ? "confident" : "practiced",
            lastPracticedAt: new Date().toISOString(),
            practiceCount: cur.practiceCount + 1,
          },
        },
      };
    });

    if (finish || currentIdx + 1 >= sessionQuestions.length) {
      stopAllMedia();
      const preset = SESSION_PRESETS.find((p) => p.id === presetId);
      const session: MockSession = {
        id: makeStudioId("mock"),
        createdAt: new Date().toISOString(),
        completedAt: new Date().toISOString(),
        interviewType: preset?.type ?? project.interviewType,
        mode,
        recordingMode,
        language: lang,
        targetDurationMinutes: preset?.minutes ?? 15,
        questionIds: sessionQuestions.map((sq) => sq.id),
        attempts: nextAttempts,
        summaryNotes: "",
      };
      onUpdateProject((prev) => ({
        ...prev,
        mockSessions: [session, ...prev.mockSessions],
      }));
      setCompletedSession(session);
      setPhase("review");
    } else {
      setCurrentIdx((i) => i + 1);
      setTextAnswer("");
      setTranscript("");
      setElapsedSeconds(0);
      setShowFollowUp(false);
      setConfidenceAfter(3);
    }
  };

  const currentQ = sessionQuestions[currentIdx];
  const speechMetrics = useMemo(
    () =>
      analyzeSpeechTranscript({
        transcript: transcript || textAnswer,
        durationSeconds: Math.max(1, elapsedSeconds),
        language: lang,
      }),
    [elapsedSeconds, lang, textAnswer, transcript]
  );

  const handleLoadPlayback = async (recordingId: string) => {
    const blob = await onLoadRecording(recordingId);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    setPlaybackUrls((prev) => ({ ...prev, [recordingId]: url }));
  };

  if (phase === "setup") {
    return (
      <div className={styles.sectionStack}>
        <div className={styles.panelCard}>
          <h3 className={styles.cardTitle}>{t.mock.setupTitle}</h3>
          <div className={styles.presetRow}>
            {SESSION_PRESETS.map((p) => (
              <ActionButton
                key={p.id}
                size="sm"
                active={presetId === p.id}
                onClick={() => {
                  setPresetId(p.id);
                  setQuestionCount(p.count);
                }}
              >
                {p.id.toUpperCase()} · {p.minutes}m ({p.count} Q)
              </ActionButton>
            ))}
          </div>

          <div className={styles.fieldGrid}>
            <CustomSelect
              label={t.mock.mode}
              layout="stacked"
              value={mode}
              onChange={(v) => setMode(v as PracticeMode)}
              options={[
                { value: "guided", label: t.mock.modes.guided },
                { value: "realistic", label: t.mock.modes.realistic },
                { value: "weak_areas", label: t.mock.modes.weak_areas },
              ]}
            />
            <CustomSelect
              label={t.mock.recordingMode}
              layout="stacked"
              value={recordingMode}
              onChange={(v) => {
                stopAllMedia();
                setRecordingMode(v as RecordingMode);
              }}
              options={[
                { value: "text", label: t.mock.recModes.text },
                { value: "audio", label: t.mock.recModes.audio },
                { value: "video", label: t.mock.recModes.video },
              ]}
            />
          </div>

          {recordingMode !== "text" && (
            <div className={styles.mediaCheckBox}>
              <p className={styles.smallMuted}>{t.mock.devicePrivacyNote}</p>
              <div className={styles.actions}>
                <ActionButton size="sm" onClick={requestMediaCheck}>
                  {recordingMode === "video" ? <Camera size={14} /> : <Mic size={14} />}
                  {t.mock.checkDevices}
                </ActionButton>
                {recordingMode === "video" && (
                  <label className={styles.checkboxLabel}>
                    <Checkbox
                      checked={mirrorPreview}
                      onChange={(e) => setMirrorPreview(e.target.checked)}
                    />
                    {t.mock.mirrorPreview}
                  </label>
                )}
              </div>

              {mediaError && <Alert variant="warning">{mediaError}</Alert>}

              {devices.length > 0 && (
                <div className={styles.fieldGrid}>
                  <CustomSelect
                    label={t.mock.microphoneLabel}
                    layout="stacked"
                    value={selectedAudioId}
                    onChange={setSelectedAudioId}
                    options={[
                      { value: "", label: t.mock.defaultMicrophone },
                      ...devices
                        .filter((d) => d.kind === "audioinput")
                        .map((d) => ({
                          value: d.deviceId,
                          label: d.label || t.mock.microphoneLabel,
                        })),
                    ]}
                  />
                  {recordingMode === "video" && (
                    <CustomSelect
                      label={t.mock.cameraLabel}
                      layout="stacked"
                      value={selectedVideoId}
                      onChange={setSelectedVideoId}
                      options={[
                        { value: "", label: t.mock.defaultCamera },
                        ...devices
                          .filter((d) => d.kind === "videoinput")
                          .map((d) => ({
                            value: d.deviceId,
                            label: d.label || t.mock.cameraLabel,
                          })),
                      ]}
                    />
                  )}
                </div>
              )}

              {streamReady && (
                <div className={styles.mediaPreviewWrap}>
                  {recordingMode === "video" && (
                    <video
                      ref={videoRef}
                      autoPlay
                      muted
                      playsInline
                      className={`${styles.videoPreview} ${
                        mirrorPreview ? styles.videoMirrored : ""
                      }`}
                    />
                  )}
                  <div className={styles.audioMeterRow}>
                    <Mic size={14} aria-hidden="true" />
                    <div className={styles.progressTrack}>
                      <div style={{ width: `${audioLevel}%` }} />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className={styles.actions}>
            <ActionButton variant="primary" onClick={startMockSession}>
              <Play size={15} aria-hidden="true" />
              {t.mock.startSession}
            </ActionButton>
          </div>
        </div>
      </div>
    );
  }

  if (phase === "room" && currentQ) {
    const mins = String(Math.floor(elapsedSeconds / 60)).padStart(2, "0");
    const secs = String(elapsedSeconds % 60).padStart(2, "0");
    const savedDraft = project.answers[currentQ.id];

    return (
      <div className={styles.mockRoom}>
        <div className={styles.mockRoomHeader}>
          <span className={styles.badgeAccent}>
            Q {currentIdx + 1} / {sessionQuestions.length}
          </span>
          <span className={styles.mockTimer}>
            {isRecording && <span className={styles.recDot} aria-hidden="true" />}
            {mins}:{secs} /{" "}
            {String(Math.floor(currentQ.recommendedSeconds / 60)).padStart(2, "0")}:
            {String(currentQ.recommendedSeconds % 60).padStart(2, "0")}
          </span>
          <ActionButton
            size="sm"
            variant="ghost"
            onClick={() => {
              stopAllMedia();
              setPhase("setup");
            }}
          >
            {t.mock.pauseSession}
          </ActionButton>
        </div>

        <h3 className={styles.mockQuestionHeading}>{currentQ.text[lang]}</h3>

        {showFollowUp && currentQ.followUps[lang][0] && (
          <Alert variant="info" title={t.mock.followUpTitle}>
            {currentQ.followUps[lang][0]}
          </Alert>
        )}

        <div className={styles.mockRoomGrid}>
          <div className={styles.panelCard}>
            {recordingMode === "video" && streamReady && (
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                className={`${styles.videoPreview} ${
                  mirrorPreview ? styles.videoMirrored : ""
                }`}
              />
            )}

            <div className={styles.actions}>
              {!isRecording ? (
                <ActionButton variant="primary" onClick={beginAnswering}>
                  {recordingMode === "video" ? <Video size={15} /> : <Play size={15} />}
                  {t.mock.startAnswering}
                </ActionButton>
              ) : (
                <ActionButton variant="danger" onClick={() => void stopAnswering()}>
                  <Square size={14} aria-hidden="true" />
                  {t.mock.stopAnswering}
                </ActionButton>
              )}
              {currentQ.followUps[lang].length > 0 && (
                <ActionButton size="sm" onClick={() => setShowFollowUp((v) => !v)}>
                  <HelpCircle size={14} aria-hidden="true" />
                  {t.mock.showFollowUp}
                </ActionButton>
              )}
            </div>

            <TextAreaField
              label={t.mock.answerNotesLabel}
              rows={5}
              value={textAnswer}
              onChange={(e) => setTextAnswer(e.target.value)}
            />

            <TextAreaField
              label={t.mock.transcriptLabel}
              rows={3}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
            />
            <p className={styles.smallMuted}>{t.mock.speechNote}</p>

            {(transcript.trim() || textAnswer.trim()) && (
              <div className={styles.metricsStrip}>
                <span>
                  {t.mock.wordsStat.replace("{count}", String(speechMetrics.wordCount))}
                </span>
                <span>~{speechMetrics.estimatedWpm} WPM</span>
                <span>
                  {t.mock.fillersStat.replace(
                    "{count}",
                    String(speechMetrics.fillerMatches.reduce((a, b) => a + b.count, 0))
                  )}
                </span>
              </div>
            )}

            <div className={styles.confidenceBar}>
              <span className={styles.smallMuted}>{t.questions.confidence}:</span>
              {[1, 2, 3, 4, 5].map((num) => (
                <button
                  key={num}
                  type="button"
                  className={`${styles.confBtn} ${
                    confidenceAfter === num ? styles.confBtnActive : ""
                  }`}
                  onClick={() => setConfidenceAfter(num)}
                >
                  {num}
                </button>
              ))}
            </div>

            <div className={styles.actions}>
              <ActionButton
                variant="primary"
                onClick={() =>
                  void commitCurrentAttempt(currentIdx + 1 >= sessionQuestions.length)
                }
              >
                <Check size={15} aria-hidden="true" />
                {currentIdx + 1 >= sessionQuestions.length
                  ? t.mock.finishSession
                  : t.mock.nextQuestion}
              </ActionButton>
            </div>
          </div>

          {mode === "guided" && (
            <aside className={styles.panelCard}>
              <h4 className={styles.cardTitle}>{t.questions.structure}</h4>
              <ul className={styles.plainList}>
                {currentQ.structure[lang].map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
              {savedDraft && (
                <div className={styles.recBox}>
                  <strong>{t.mock.preparedDraftNotes}</strong>
                  <p className={styles.smallText}>
                    {Object.values(savedDraft.sections).filter(Boolean).join(" ")}
                  </p>
                </div>
              )}
            </aside>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={styles.sectionStack}>
      <div className={styles.cardHeader}>
        <h3 className={styles.cardTitle}>{t.mock.reviewTitle}</h3>
        <ActionButton size="sm" onClick={() => setPhase("setup")}>
          <RotateCcw size={14} aria-hidden="true" />
          {t.mock.newSessionBtn}
        </ActionButton>
      </div>

      {completedSession?.attempts.map((att, i) => {
        const q = allQuestions.find((item) => item.id === att.questionId);
        const recUrl = att.recordingId ? playbackUrls[att.recordingId] : undefined;
        return (
          <article key={`${att.questionId}-${i}`} className={styles.panelCard}>
            <div className={styles.cardHeader}>
              <strong>{q?.text[lang] ?? att.questionId}</strong>
              <span className={styles.badge}>
                {t.mock.confidenceBadge
                  .replace("{seconds}", String(att.durationSeconds))
                  .replace("{score}", String(att.confidenceAfter))}
              </span>
            </div>
            {att.textAnswer && <p className={styles.smallText}>{att.textAnswer}</p>}
            {att.recordingId && (
              <div className={styles.actions}>
                {!recUrl ? (
                  <ActionButton
                    size="sm"
                    onClick={() => void handleLoadPlayback(att.recordingId!)}
                  >
                    <Play size={14} aria-hidden="true" />
                    {t.mock.playRecording}
                  </ActionButton>
                ) : recordingMode === "video" ? (
                  <video src={recUrl} controls className={styles.videoPreview} />
                ) : (
                  <audio src={recUrl} controls />
                )}
                <ActionButton
                  size="sm"
                  onClick={async () => {
                    const blob = await onLoadRecording(att.recordingId!);
                    if (blob) downloadBlob(blob, `mock-${att.questionId}.webm`);
                  }}
                >
                  <Download size={14} aria-hidden="true" />
                  {t.mock.downloadRecording}
                </ActionButton>
                <ActionButton
                  size="sm"
                  dangerHover
                  onClick={async () => {
                    await onRemoveRecording(att.recordingId!);
                    onUpdateProject((prev) => ({
                      ...prev,
                      mockSessions: prev.mockSessions.map((s) =>
                        s.id === completedSession.id
                          ? {
                              ...s,
                              attempts: s.attempts.map((a) =>
                                a.recordingId === att.recordingId
                                  ? { ...a, recordingId: undefined }
                                  : a
                              ),
                            }
                          : s
                      ),
                    }));
                  }}
                >
                  <Trash2 size={14} aria-hidden="true" />
                  {t.mock.deleteRecording}
                </ActionButton>
              </div>
            )}

            <div className={styles.inlineForm}>
              <TextField
                variant="compact"
                placeholder={t.mock.timestampNotePlaceholder}
                value={timestampNoteDraft}
                onChange={(e) => setTimestampNoteDraft(e.target.value)}
                fieldClassName={styles.flexField}
              />
              <ActionButton
                size="sm"
                onClick={() => {
                  if (!timestampNoteDraft.trim() || !completedSession) return;
                  onUpdateProject((prev) => ({
                    ...prev,
                    mockSessions: prev.mockSessions.map((s) =>
                      s.id === completedSession.id
                        ? {
                            ...s,
                            attempts: s.attempts.map((a, idx) =>
                              idx === i
                                ? {
                                    ...a,
                                    timestampedNotes: [
                                      ...a.timestampedNotes,
                                      {
                                        id: makeStudioId("note"),
                                        seconds: att.durationSeconds,
                                        text: timestampNoteDraft.trim(),
                                      },
                                    ],
                                  }
                                : a
                            ),
                          }
                        : s
                    ),
                  }));
                  setTimestampNoteDraft("");
                }}
              >
                Add note
              </ActionButton>
            </div>
          </article>
        );
      })}
    </div>
  );
}
