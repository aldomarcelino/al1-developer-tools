"use client";

import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Copy,
  Download,
  Lock,
  Plus,
  RotateCcw,
  Settings2,
  Sparkles,
  Trash2,
  TrendingUp,
  Upload,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { useI18n } from "@/lib/i18n/context";
import shared from "@/styles/shared/toolkit.module.css";
import {
  calculateCumulativeMetrics,
  calculateMultiSemesterPlan,
  calculateSemesterMetrics,
  calculateTargetGpa,
} from "../lib/calculators";
import {
  defaultGradingPolicy,
  formatGpa,
  GRADE_PRESETS,
  gradePointsForLabel,
  parseLocaleNumber,
} from "../lib/grading";
import {
  exportGpaJson,
  exportProfileCoursesCsv,
  generateAcademicSummaryPdf,
  parseGpaBackupJson,
} from "../lib/reports";
import {
  generateAcademicInsights,
  planGradeCombinations,
  rankRetakeOpportunities,
  simulateCourseRetake,
  simulateWhatIfScenario,
} from "../lib/simulators";
import {
  clearLocalGpaWorkspace,
  createDefaultProfile,
  createInitialGpaWorkspace,
  loadLocalGpaWorkspace,
  makeId,
  saveLocalGpaWorkspace,
} from "../lib/storage";
import type {
  AcademicProfile,
  CourseRecord,
  CourseStatus,
  GpaWorkspaceData,
  GradingScalePresetId,
  RetakePolicy,
  SemesterRecord,
  TrajectoryPoint,
} from "../lib/types";
import styles from "../styles.module.css";

export type Translate = (en: string, id: string) => string;

type SimulatorMode = "overview" | "semesters" | "target" | "whatif" | "retake";

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function TrajectoryChart({
  points,
  targetGpa,
  maxGpa,
  locale,
  t,
}: {
  points: TrajectoryPoint[];
  targetGpa: number | null;
  maxGpa: number;
  locale: "en" | "id";
  t: Translate;
}) {
  if (points.length === 0) return null;
  const w = 640;
  const h = 190;
  const padX = 38;
  const padY = 20;
  const innerW = w - padX * 2;
  const innerH = h - padY * 2;

  const yFor = (val: number) =>
    padY + innerH - (Math.max(0, Math.min(maxGpa, val)) / Math.max(1, maxGpa)) * innerH;
  const xFor = (idx: number) =>
    points.length === 1 ? padX + innerW / 2 : padX + (idx / (points.length - 1)) * innerW;

  const cumCoords = points
    .map((p, i) => (p.cumulativeGpa !== null ? { x: xFor(i), y: yFor(p.cumulativeGpa), p } : null))
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const semCoords = points
    .map((p, i) => (p.semesterGpa !== null ? { x: xFor(i), y: yFor(p.semesterGpa), p } : null))
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const toPath = (coords: Array<{ x: number; y: number }>) =>
    coords.map((c, i) => `${i === 0 ? "M" : "L"}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      style={{ width: "100%", height: "auto", overflow: "visible" }}
      role="img"
      aria-label={t("GPA Trajectory Chart", "Grafik Perkembangan IPK")}
    >
      {[0, 1, 2, 3, 4].map((tick) => {
        if (tick > maxGpa) return null;
        const y = yFor(tick);
        return (
          <g key={tick}>
            <line x1={padX} y1={y} x2={w - padX} y2={y} stroke="var(--border)" strokeDasharray="3 3" />
            <text x={6} y={y + 4} fontSize="10" fill="var(--muted)">
              {tick.toFixed(1)}
            </text>
          </g>
        );
      })}

      {targetGpa !== null && targetGpa <= maxGpa && (
        <g>
          <line
            x1={padX}
            y1={yFor(targetGpa)}
            x2={w - padX}
            y2={yFor(targetGpa)}
            stroke="var(--palette-lilac)"
            strokeWidth="2"
            strokeDasharray="6 4"
          />
          <text x={w - padX - 4} y={yFor(targetGpa) - 5} textAnchor="end" fontSize="10" fontWeight="700" fill="var(--text)">
            {t("Target", "Target")} {formatGpa(targetGpa, locale)}
          </text>
        </g>
      )}

      {semCoords.length > 1 && (
        <path d={toPath(semCoords)} fill="none" stroke="var(--palette-orange)" strokeWidth="2" strokeDasharray="4 3" />
      )}
      {cumCoords.length > 1 && (
        <path d={toPath(cumCoords)} fill="none" stroke="var(--palette-green)" strokeWidth="3" />
      )}

      {cumCoords.map((c, idx) => (
        <g key={idx}>
          <circle
            cx={c.x}
            cy={c.y}
            r="5"
            fill={c.p.status === "planned" ? BRAND_COLORS.surface : BRAND_COLORS.green}
            stroke="var(--ink)"
            strokeWidth="2"
          >
            <title>
              {c.p.semesterName}: {t("Cumulative", "IPK")} {formatGpa(c.p.cumulativeGpa, locale)} |{" "}
              {t("Semester", "IPS")} {formatGpa(c.p.semesterGpa, locale)} ({c.p.semesterCredits} cr)
            </title>
          </circle>
          <text x={c.x} y={h - 2} textAnchor="middle" fontSize="10" fill="var(--muted)">
            {c.p.semesterName.slice(0, 10)}
          </text>
        </g>
      ))}
    </svg>
  );
}

export function GpaWorkspace() {
  const { locale, t: dict } = useI18n();
  const t: Translate = (en, id) => (locale === "id" ? id : en);

  const [workspace, setWorkspace] = useState<GpaWorkspaceData>(createInitialGpaWorkspace);
  const [mode, setMode] = useState<SimulatorMode>("overview");
  const [showPolicyPanel, setShowPolicyPanel] = useState(false);
  const [distMetric, setDistMetric] = useState<"courses" | "credits">("courses");

  // Quick calculation inputs
  const [quickCurrentGpa, setQuickCurrentGpa] = useState("3.25");
  const [quickCompletedCr, setQuickCompletedCr] = useState("60");
  const [quickFutureCr, setQuickFutureCr] = useState("24");
  const [quickTargetGpa, setQuickTargetGpa] = useState("3.50");
  const [quickRemainingGradCr, setQuickRemainingGradCr] = useState("60");
  const [quickCreditsPerSem, setQuickCreditsPerSem] = useState("20");

  // What-If & Scenario state
  const [activeScenarioId, setActiveScenarioId] = useState<string>("");

  // Course Retake state
  const [retakeOrigCr, setRetakeOrigCr] = useState("3");
  const [retakeOrigGrade, setRetakeOrigGrade] = useState("C");
  const [retakeNewCr, setRetakeNewCr] = useState("3");
  const [retakeNewGrade, setRetakeNewGrade] = useState("A");

  // Grade Combination Planner state
  const [comboTargetGpa, setComboTargetGpa] = useState("3.60");
  const [comboTargetMode, setComboTargetMode] = useState<"semester" | "cumulative">("semester");
  const [lockedGrades, setLockedGrades] = useState<Record<string, string>>({});

  // Undo snapshot
  const [undoData, setUndoData] = useState<GpaWorkspaceData | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    const saved = loadLocalGpaWorkspace();
    if (saved) setWorkspace(saved);
  }, []);

  const updateWorkspace = (
    updater: (prev: GpaWorkspaceData) => GpaWorkspaceData,
    saveUndo = false
  ) => {
    setWorkspace((prev) => {
      if (saveUndo) setUndoData(prev);
      const next = updater(prev);
      if (next.autoSave) saveLocalGpaWorkspace(next);
      return next;
    });
  };

  const profile: AcademicProfile =
    workspace.profiles.find((p) => p.id === workspace.activeProfileId) ??
    workspace.profiles[0];

  const updateProfile = (
    updater: (prev: AcademicProfile) => AcademicProfile,
    saveUndo = false
  ) => {
    updateWorkspace(
      (ws) => ({
        ...ws,
        profiles: ws.profiles.map((p) => (p.id === profile.id ? updater(p) : p)),
      }),
      saveUndo
    );
  };

  const completedMetrics = useMemo(
    () => calculateCumulativeMetrics(profile.semesters, profile.policy, { includePlanned: false }),
    [profile.policy, profile.semesters]
  );

  const allMetrics = useMemo(
    () => calculateCumulativeMetrics(profile.semesters, profile.policy, { includePlanned: true }),
    [profile.policy, profile.semesters]
  );

  const primaryTarget = profile.targets[0] ?? null;

  const quickTargetSim = useMemo(() => {
    const cur = parseLocaleNumber(quickCurrentGpa) ?? 0;
    const comp = parseLocaleNumber(quickCompletedCr) ?? 0;
    const fut = parseLocaleNumber(quickFutureCr) ?? 0;
    const tgt = parseLocaleNumber(quickTargetGpa) ?? 3.5;
    return calculateTargetGpa({
      currentGpa: cur,
      completedCredits: comp,
      futureCredits: fut,
      targetGpa: tgt,
      maxGpa: profile.policy.maxGpa,
    });
  }, [
    profile.policy.maxGpa,
    quickCompletedCr,
    quickCurrentGpa,
    quickFutureCr,
    quickTargetGpa,
  ]);

  const multiSemPlan = useMemo(() => {
    const cur = parseLocaleNumber(quickCurrentGpa) ?? 0;
    const comp = parseLocaleNumber(quickCompletedCr) ?? 0;
    const rem = parseLocaleNumber(quickRemainingGradCr) ?? 0;
    const perSem = parseLocaleNumber(quickCreditsPerSem) ?? 20;
    const tgt = parseLocaleNumber(quickTargetGpa) ?? 3.5;
    return calculateMultiSemesterPlan({
      currentGpa: cur,
      completedCredits: comp,
      remainingCredits: rem,
      creditsPerSemester: perSem,
      targetGpa: tgt,
      maxGpa: profile.policy.maxGpa,
    });
  }, [
    profile.policy.maxGpa,
    quickCompletedCr,
    quickCreditsPerSem,
    quickCurrentGpa,
    quickRemainingGradCr,
    quickTargetGpa,
  ]);

  const activeScenario =
    profile.scenarios.find((s) => s.id === activeScenarioId) ?? profile.scenarios[0];

  const retakeSim = useMemo(() => {
    const curGpa = completedMetrics.cumulativeGpa ?? parseLocaleNumber(quickCurrentGpa) ?? 3.0;
    const curCr =
      completedMetrics.totalGpaBearingCredits > 0
        ? completedMetrics.totalGpaBearingCredits
        : parseLocaleNumber(quickCompletedCr) ?? 40;
    return simulateCourseRetake({
      currentGpa: curGpa,
      completedGpaCredits: curCr,
      originalCredits: parseLocaleNumber(retakeOrigCr) ?? 3,
      originalGrade: retakeOrigGrade,
      retakeCredits: parseLocaleNumber(retakeNewCr) ?? 3,
      retakeGrade: retakeNewGrade,
      retakePolicy: profile.policy.retakePolicy,
      policy: profile.policy,
    });
  }, [
    completedMetrics.cumulativeGpa,
    completedMetrics.totalGpaBearingCredits,
    profile.policy,
    quickCompletedCr,
    quickCurrentGpa,
    retakeNewCr,
    retakeNewGrade,
    retakeOrigCr,
    retakeOrigGrade,
  ]);

  const retakeOpportunities = useMemo(
    () => rankRetakeOpportunities(profile),
    [profile]
  );

  const latestSemester = profile.semesters[profile.semesters.length - 1];
  const comboPlan = useMemo(() => {
    if (!latestSemester || latestSemester.entryMode !== "courses") {
      return { combinations: [], isApproximate: false };
    }
    const tgt = parseLocaleNumber(comboTargetGpa) ?? 3.5;
    return planGradeCombinations({
      courses: latestSemester.courses,
      currentGpa: completedMetrics.cumulativeGpa ?? 0,
      completedCredits: completedMetrics.totalGpaBearingCredits,
      targetGpa: tgt,
      targetMode: comboTargetMode,
      policy: profile.policy,
      lockedGrades,
    });
  }, [
    comboTargetGpa,
    comboTargetMode,
    completedMetrics.cumulativeGpa,
    completedMetrics.totalGpaBearingCredits,
    latestSemester,
    lockedGrades,
    profile.policy,
  ]);

  const insights = useMemo(
    () => generateAcademicInsights(profile, locale),
    [locale, profile]
  );

  return (
    <div className={`${shared.shell} page-width ${styles.shell}`}>
      <ToolHeader
        title={t("GPA & IPK Simulator", "Simulator IPK & IPS")}
        toolSlug="gpa-ipk-simulator"
        icon={<TrendingUp size={22} />}
        showBreadcrumbs
      />

      {/* Top Navigation & Controls */}
      <div className={styles.topbar}>
        <div className={styles.modeBar} role="tablist" aria-label={t("Simulator modes", "Mode simulator")}>
          {(
            [
              ["overview", t("Overview", "Ringkasan")],
              ["semesters", t("Semesters & Courses", "Semester & Mata Kuliah")],
              ["target", t("Target & Planner", "Target & Perencana")],
              ["whatif", t("What-If Scenarios", "Simulasi Nilai")],
              ["retake", t("Course Retake", "Mengulang Matkul")],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={mode === id}
              className={`${styles.modeTab} ${mode === id ? styles.modeTabActive : ""}`}
              onClick={() => setMode(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <select
            className={styles.select}
            style={{ width: "auto" }}
            aria-label={t("Academic profile", "Profil akademik")}
            value={profile.id}
            onChange={(e) =>
              updateWorkspace((ws) => ({ ...ws, activeProfileId: e.target.value }))
            }
          >
            {workspace.profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            className={styles.btn}
            onClick={() => {
              const p = createDefaultProfile(
                `${t("Profile", "Profil")} ${workspace.profiles.length + 1}`
              );
              updateWorkspace((ws) => ({
                ...ws,
                activeProfileId: p.id,
                profiles: [...ws.profiles, p],
              }));
            }}
          >
            <Plus size={14} />
            {t("New Profile", "Profil Baru")}
          </button>

          <button
            type="button"
            className={styles.btn}
            onClick={() => setShowPolicyPanel((v) => !v)}
          >
            <Settings2 size={14} />
            {t("Grading & Backup", "Skala Nilai & Cadangan")}
          </button>

          <button
            type="button"
            className={styles.btn}
            onClick={async () => {
              const blob = await generateAcademicSummaryPdf(profile, locale);
              triggerDownload(blob, `ramupod-gpa-summary-${new Date().toISOString().slice(0, 10)}.pdf`);
            }}
          >
            <Download size={14} />
            PDF
          </button>
        </div>
      </div>

      {/* Grading Scale & Backup Panel */}
      {showPolicyPanel && (
        <section className={styles.card}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
            <div>
              <h2 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 800 }}>
                {t("Grading System & Local Storage", "Pengaturan Skala Nilai & Penyimpanan Lokal")}
              </h2>
              <p style={{ margin: "4px 0 0", fontSize: "0.8rem", color: "var(--muted)" }}>
                {t(
                  "Presets are provided as examples. Adjust grade points to match your university's official policy.",
                  "Preset disediakan sebagai contoh. Sesuaikan bobot nilai dengan peraturan resmi kampus Anda."
                )}
              </p>
            </div>
            <span className={styles.badge}>
              <Lock size={12} /> {t("Saved locally in browser", "Tersimpan lokal di browser")}
            </span>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 10 }}>
            <label className={styles.label}>
              {t("Grading Preset", "Preset Skala Nilai")}
              <select
                className={styles.select}
                value={profile.policy.presetId}
                onChange={(e) => {
                  const id = e.target.value as GradingScalePresetId;
                  if (id !== "custom") {
                    updateProfile((p) => ({
                      ...p,
                      policy: {
                        ...defaultGradingPolicy(id),
                        retakePolicy: p.policy.retakePolicy,
                      },
                    }));
                  }
                }}
              >
                <option value="id_4_0">{locale === "id" ? GRADE_PRESETS.id_4_0.nameId : GRADE_PRESETS.id_4_0.name}</option>
                <option value="id_ab_bc">{locale === "id" ? GRADE_PRESETS.id_ab_bc.nameId : GRADE_PRESETS.id_ab_bc.name}</option>
                <option value="standard_4_0">{locale === "id" ? GRADE_PRESETS.standard_4_0.nameId : GRADE_PRESETS.standard_4_0.name}</option>
                <option value="us_plus_minus">{locale === "id" ? GRADE_PRESETS.us_plus_minus.nameId : GRADE_PRESETS.us_plus_minus.name}</option>
                <option value="custom">{t("Custom Scale", "Skala Kustom")}</option>
              </select>
            </label>

            <label className={styles.label}>
              {t("Retake Policy", "Kebijakan Mengulang")}
              <select
                className={styles.select}
                value={profile.policy.retakePolicy}
                onChange={(e) =>
                  updateProfile((p) => ({
                    ...p,
                    policy: { ...p.policy, retakePolicy: e.target.value as RetakePolicy },
                  }))
                }
              >
                <option value="grade_replacement">{t("Grade replacement", "Penggantian nilai")}</option>
                <option value="latest_attempt">{t("Latest attempt", "Nilai percobaan terakhir")}</option>
                <option value="highest_grade">{t("Highest grade", "Nilai tertinggi")}</option>
                <option value="both_counted">{t("Both attempts counted", "Kedua percobaan dihitung")}</option>
              </select>
            </label>

            <label className={styles.label}>
              {t("Graduation Credit Target (SKS)", "Target SKS Kelulusan")}
              <input
                type="number"
                min={1}
                className={styles.input}
                value={profile.graduationCreditRequirement}
                onChange={(e) =>
                  updateProfile((p) => ({
                    ...p,
                    graduationCreditRequirement: Math.max(1, parseInt(e.target.value, 10) || 144),
                  }))
                }
              />
            </label>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {profile.policy.scales.map((s, idx) => (
              <div key={s.label} className={styles.badge} style={{ gap: 6 }}>
                <strong>{s.label}</strong>
                <input
                  type="text"
                  aria-label={`${s.label} points`}
                  value={s.points}
                  style={{ width: 48, border: "none", background: "transparent", color: "inherit", fontWeight: 700 }}
                  onChange={(e) => {
                    const num = parseLocaleNumber(e.target.value);
                    if (num === null) return;
                    updateProfile((p) => ({
                      ...p,
                      policy: {
                        ...p.policy,
                        presetId: "custom",
                        scales: p.policy.scales.map((item, i) =>
                          i === idx ? { ...item, points: num } : item
                        ),
                      },
                    }));
                  }}
                />
              </div>
            ))}
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button
              type="button"
              className={styles.btn}
              onClick={() =>
                triggerDownload(
                  new Blob([exportGpaJson(workspace)], { type: "application/json" }),
                  `ramupod-gpa-backup-${new Date().toISOString().slice(0, 10)}.json`
                )
              }
            >
              <Download size={14} /> {t("Export JSON", "Ekspor JSON")}
            </button>
            <label className={styles.btn} style={{ cursor: "pointer" }}>
              <Upload size={14} /> {t("Import JSON", "Impor JSON")}
              <input
                type="file"
                accept=".json,application/json"
                hidden
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    const restored = parseGpaBackupJson(await file.text());
                    setWorkspace(restored);
                    if (restored.autoSave) saveLocalGpaWorkspace(restored);
                    setStatusMsg(t("Backup imported.", "Cadangan berhasil diimpor."));
                  } catch (err) {
                    setStatusMsg(err instanceof Error ? err.message : "Invalid file");
                  }
                }}
              />
            </label>
            <button
              type="button"
              className={styles.btn}
              onClick={() =>
                triggerDownload(
                  new Blob([exportProfileCoursesCsv(profile)], { type: "text/csv" }),
                  `ramupod-courses-${new Date().toISOString().slice(0, 10)}.csv`
                )
              }
            >
              <Download size={14} /> {t("Export CSV", "Ekspor CSV")}
            </button>
            <button
              type="button"
              className={styles.btn}
              style={{ color: "var(--error)" }}
              onClick={() => {
                clearLocalGpaWorkspace();
                setWorkspace(createInitialGpaWorkspace());
                setStatusMsg(t("All local data reset.", "Semua data lokal direset."));
              }}
            >
              <Trash2 size={14} /> {t("Reset All Data", "Reset Semua Data")}
            </button>
          </div>
          {statusMsg && <div style={{ fontSize: "0.82rem", fontWeight: 700, color: "var(--palette-green)" }}>{statusMsg}</div>}
        </section>
      )}

      {/* MODE 1: OVERVIEW DASHBOARD */}
      {mode === "overview" && (
        <div className={styles.bentoGrid}>
          <div className={`${styles.card} ${styles.col7} ${styles.heroCurrent}`}>
            <div style={{ fontSize: "0.78rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--muted)" }}>
              {t("Current Cumulative GPA (IPK)", "IPK Saat Ini")}
            </div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 12, flexWrap: "wrap" }}>
              <span className={styles.giantGpa}>
                {formatGpa(completedMetrics.cumulativeGpa, locale)}
              </span>
              <span style={{ fontSize: "1.1rem", fontWeight: 700, color: "var(--muted)" }}>
                / {formatGpa(profile.policy.maxGpa, locale)}
              </span>
              {completedMetrics.gpaDeltaFromPrevious !== null && (
                <span className={`${styles.badge} ${completedMetrics.gpaDeltaFromPrevious >= 0 ? styles.badgeGreen : styles.badgeOrange}`}>
                  {completedMetrics.gpaDeltaFromPrevious >= 0 ? "+" : ""}
                  {formatGpa(completedMetrics.gpaDeltaFromPrevious, locale)} {t("vs prev sem", "vs sem lalu")}
                </span>
              )}
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 14, fontSize: "0.86rem" }}>
              <span>
                <strong>{t("Latest Semester GPA (IPS):", "IPS Terakhir:")}</strong>{" "}
                {formatGpa(completedMetrics.latestSemesterGpa, locale)}
              </span>
              <span>
                <strong>{t("Earned Credits (SKS Lulus):", "SKS Lulus:")}</strong>{" "}
                {completedMetrics.totalEarnedCredits} / {profile.graduationCreditRequirement}
              </span>
            </div>
          </div>

          <div className={`${styles.card} ${styles.col5} ${styles.heroTarget}`}>
            <div style={{ fontSize: "0.78rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--muted)" }}>
              {primaryTarget?.label ?? t("Target Cumulative GPA", "Target IPK")}
            </div>
            <div className={styles.giantGpa}>
              {primaryTarget ? formatGpa(primaryTarget.targetGpa, locale) : "—"}
            </div>
            <div className={styles.progressTrack}>
              <div
                style={{
                  width: `${Math.min(
                    100,
                    ((completedMetrics.cumulativeGpa ?? 0) / Math.max(0.1, primaryTarget?.targetGpa ?? 4)) * 100
                  )}%`,
                  background: "var(--palette-green)",
                }}
              />
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.82rem" }}>
              <span>{t("Your grades today. Your possibilities tomorrow.", "Nilai hari ini. Peluang esok hari.")}</span>
              <button
                type="button"
                className={styles.btn}
                style={{ minHeight: 28, padding: "4px 10px" }}
                onClick={() => setMode("target")}
              >
                {t("Plan Target", "Atur Target")} <ArrowRight size={13} />
              </button>
            </div>
          </div>

          {/* Trajectory Chart */}
          <div className={`${styles.card} ${styles.col7}`}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 style={{ margin: 0, fontSize: "1rem", fontWeight: 800 }}>
                {t("GPA Trajectory (IPS & IPK)", "Perkembangan IPS & IPK")}
              </h2>
              <span style={{ fontSize: "0.75rem", color: "var(--muted)" }}>
                {t("Solid: IPK | Dashed: IPS", "Garis penuh: IPK | Putus-putus: IPS")}
              </span>
            </div>
            <TrajectoryChart
              points={allMetrics.trajectory}
              targetGpa={primaryTarget?.targetGpa ?? null}
              maxGpa={profile.policy.maxGpa}
              locale={locale}
              t={t}
            />
          </div>

          {/* Grade Distribution & Insights */}
          <div className={`${styles.card} ${styles.col5}`}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 style={{ margin: 0, fontSize: "1rem", fontWeight: 800 }}>
                {t("Grade Distribution", "Distribusi Nilai")}
              </h2>
              <button
                type="button"
                className={styles.btn}
                style={{ minHeight: 28, padding: "4px 10px", fontSize: "0.74rem" }}
                onClick={() => setDistMetric((m) => (m === "courses" ? "credits" : "courses"))}
              >
                {distMetric === "courses" ? t("By Courses", "Per Matkul") : t("By Credits", "Per SKS")}
              </button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {completedMetrics.gradeDistribution.map((g) => {
                const maxVal = Math.max(
                  1,
                  ...completedMetrics.gradeDistribution.map((x) =>
                    distMetric === "courses" ? x.courses : x.credits
                  )
                );
                const val = distMetric === "courses" ? g.courses : g.credits;
                return (
                  <div key={g.grade} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <strong style={{ width: 30, fontSize: "0.82rem" }}>{g.grade}</strong>
                    <div className={styles.progressTrack} style={{ flex: 1 }}>
                      <div style={{ width: `${(val / maxVal) * 100}%`, background: "var(--palette-orange)" }} />
                    </div>
                    <span style={{ width: 40, textAlign: "right", fontSize: "0.78rem", fontWeight: 700 }}>
                      {val}
                    </span>
                  </div>
                );
              })}
            </div>

            {insights.length > 0 && (
              <div style={{ borderTop: "1px solid var(--border)", paddingTop: 10, display: "flex", flexDirection: "column", gap: 6 }}>
                <strong style={{ fontSize: "0.82rem" }}>{t("Academic Insights", "Wawasan Akademik")}</strong>
                {insights.map((ins, i) => (
                  <div key={i} style={{ fontSize: "0.8rem", color: "var(--muted)" }}>
                    • {ins}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODE 2: SEMESTERS & COURSES */}
      {mode === "semesters" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <button
                type="button"
                className={styles.primaryBtn}
                onClick={() =>
                  updateProfile((p) => ({
                    ...p,
                    semesters: [
                      ...p.semesters,
                      {
                        id: makeId("sem"),
                        name: `Semester ${p.semesters.length + 1}`,
                        academicYear: "2026/2027",
                        status: "planned",
                        entryMode: "courses",
                        courses: [
                          {
                            id: makeId("crs"),
                            name: t("New Course", "Mata Kuliah Baru"),
                            credits: 3,
                            grade: p.policy.scales[0]?.label ?? "A",
                            status: "graded",
                          },
                        ],
                      },
                    ],
                  }))
                }
              >
                <Plus size={15} /> {t("Add Semester", "Tambah Semester")}
              </button>
              {undoData && (
                <button
                  type="button"
                  className={styles.btn}
                  onClick={() => {
                    setWorkspace(undoData);
                    setUndoData(null);
                  }}
                >
                  <RotateCcw size={14} /> {t("Undo Delete", "Urungkan Hapus")}
                </button>
              )}
            </div>
            <span className={styles.badge}>
              {t("Cumulative GPA (IPK):", "IPK Kumulatif:")} {formatGpa(completedMetrics.cumulativeGpa, locale)}
            </span>
          </div>

          {profile.semesters.map((sem) => {
            const semMetrics = calculateSemesterMetrics(sem, profile.policy);
            return (
              <section key={sem.id} className={styles.card}>
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                    <input
                      type="text"
                      className={styles.input}
                      style={{ width: 150, fontWeight: 800 }}
                      value={sem.name}
                      aria-label={t("Semester name", "Nama semester")}
                      onChange={(e) =>
                        updateProfile((p) => ({
                          ...p,
                          semesters: p.semesters.map((s) =>
                            s.id === sem.id ? { ...s, name: e.target.value } : s
                          ),
                        }))
                      }
                    />
                    <select
                      className={styles.select}
                      style={{ width: "auto" }}
                      value={sem.status}
                      aria-label={t("Semester status", "Status semester")}
                      onChange={(e) =>
                        updateProfile((p) => ({
                          ...p,
                          semesters: p.semesters.map((s) =>
                            s.id === sem.id
                              ? { ...s, status: e.target.value as "completed" | "planned" }
                              : s
                          ),
                        }))
                      }
                    >
                      <option value="completed">{t("Completed", "Selesai")}</option>
                      <option value="planned">{t("Planned", "Semester Rencana")}</option>
                    </select>
                    <select
                      className={styles.select}
                      style={{ width: "auto" }}
                      value={sem.entryMode}
                      aria-label={t("Entry mode", "Mode input")}
                      onChange={(e) =>
                        updateProfile((p) => ({
                          ...p,
                          semesters: p.semesters.map((s) =>
                            s.id === sem.id
                              ? { ...s, entryMode: e.target.value as "courses" | "summary" }
                              : s
                          ),
                        }))
                      }
                    >
                      <option value="courses">{t("Detailed courses", "Daftar mata kuliah")}</option>
                      <option value="summary">{t("Semester summary", "Ringkasan IPS")}</option>
                    </select>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span className={styles.badge}>
                      {t("IPS:", "IPS:")} {formatGpa(semMetrics.gpa, locale)} ({semMetrics.gpaBearingCredits}{" "}
                      {t("SKS", "SKS")})
                    </span>
                    <button
                      type="button"
                      className={styles.btn}
                      onClick={() =>
                        updateProfile(
                          (p) => ({
                            ...p,
                            semesters: p.semesters.filter((s) => s.id !== sem.id),
                          }),
                          true
                        )
                      }
                      aria-label={t("Delete semester", "Hapus semester")}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {sem.entryMode === "summary" ? (
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 10 }}>
                    <label className={styles.label}>
                      {t("Semester GPA (IPS)", "IP Semester (IPS)")}
                      <input
                        type="text"
                        className={styles.input}
                        value={sem.summaryGpa ?? ""}
                        placeholder="3.65"
                        onChange={(e) => {
                          const val = parseLocaleNumber(e.target.value);
                          updateProfile((p) => ({
                            ...p,
                            semesters: p.semesters.map((s) =>
                              s.id === sem.id ? { ...s, summaryGpa: val ?? 0 } : s
                            ),
                          }));
                        }}
                      />
                    </label>
                    <label className={styles.label}>
                      {t("GPA-bearing Credits (SKS)", "SKS Diperhitungkan")}
                      <input
                        type="number"
                        min={0}
                        className={styles.input}
                        value={sem.summaryCredits ?? ""}
                        onChange={(e) => {
                          const val = parseInt(e.target.value, 10) || 0;
                          updateProfile((p) => ({
                            ...p,
                            semesters: p.semesters.map((s) =>
                              s.id === sem.id ? { ...s, summaryCredits: val } : s
                            ),
                          }));
                        }}
                      />
                    </label>
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {sem.courses.map((c) => {
                      const gp = gradePointsForLabel(c.grade, profile.policy);
                      return (
                        <div key={c.id} className={styles.courseRow}>
                          <input
                            type="text"
                            className={styles.input}
                            placeholder={t("Code", "Kode")}
                            value={c.code ?? ""}
                            onChange={(e) =>
                              updateProfile((p) => ({
                                ...p,
                                semesters: p.semesters.map((s) =>
                                  s.id === sem.id
                                    ? {
                                        ...s,
                                        courses: s.courses.map((cr) =>
                                          cr.id === c.id ? { ...cr, code: e.target.value } : cr
                                        ),
                                      }
                                    : s
                                ),
                              }))
                            }
                          />
                          <input
                            type="text"
                            className={styles.input}
                            placeholder={t("Course name", "Nama mata kuliah")}
                            value={c.name}
                            onChange={(e) =>
                              updateProfile((p) => ({
                                ...p,
                                semesters: p.semesters.map((s) =>
                                  s.id === sem.id
                                    ? {
                                        ...s,
                                        courses: s.courses.map((cr) =>
                                          cr.id === c.id ? { ...cr, name: e.target.value } : cr
                                        ),
                                      }
                                    : s
                                ),
                              }))
                            }
                          />
                          <input
                            type="number"
                            min={0}
                            max={24}
                            className={styles.input}
                            aria-label={t("Credits", "SKS")}
                            value={c.credits}
                            onChange={(e) =>
                              updateProfile((p) => ({
                                ...p,
                                semesters: p.semesters.map((s) =>
                                  s.id === sem.id
                                    ? {
                                        ...s,
                                        courses: s.courses.map((cr) =>
                                          cr.id === c.id
                                            ? { ...cr, credits: Math.max(0, parseFloat(e.target.value) || 0) }
                                            : cr
                                        ),
                                      }
                                    : s
                                ),
                              }))
                            }
                          />
                          <select
                            className={styles.select}
                            value={c.grade}
                            disabled={c.status !== "graded"}
                            aria-label={t("Grade", "Nilai")}
                            onChange={(e) =>
                              updateProfile((p) => ({
                                ...p,
                                semesters: p.semesters.map((s) =>
                                  s.id === sem.id
                                    ? {
                                        ...s,
                                        courses: s.courses.map((cr) =>
                                          cr.id === c.id ? { ...cr, grade: e.target.value } : cr
                                        ),
                                      }
                                    : s
                                ),
                              }))
                            }
                          >
                            {profile.policy.scales.map((sc) => (
                              <option key={sc.label} value={sc.label}>
                                {sc.label} ({sc.points.toFixed(2)})
                              </option>
                            ))}
                          </select>
                          <select
                            className={styles.select}
                            value={c.status}
                            aria-label={t("Course status", "Status mata kuliah")}
                            onChange={(e) =>
                              updateProfile((p) => ({
                                ...p,
                                semesters: p.semesters.map((s) =>
                                  s.id === sem.id
                                    ? {
                                        ...s,
                                        courses: s.courses.map((cr) =>
                                          cr.id === c.id
                                            ? { ...cr, status: e.target.value as CourseStatus }
                                            : cr
                                        ),
                                      }
                                    : s
                                ),
                              }))
                            }
                          >
                            <option value="graded">{t("Graded", "Dinilai")}</option>
                            <option value="pass">{t("Pass", "Lulus (P)")}</option>
                            <option value="fail">{t("Fail", "Tidak Lulus")}</option>
                            <option value="withdrawn">{t("Withdrawn", "Mengundurkan Diri")}</option>
                            <option value="incomplete">{t("Incomplete", "Belum Lengkap")}</option>
                            <option value="audit">{t("Audit", "Audit")}</option>
                          </select>
                          <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
                            <span style={{ fontSize: "0.74rem", color: "var(--muted)", width: 42, textAlign: "right" }}>
                              {c.status === "graded" && gp ? (c.credits * gp.points).toFixed(1) : "—"}
                            </span>
                            <button
                              type="button"
                              className={styles.btn}
                              style={{ padding: "4px 8px", minHeight: 30 }}
                              aria-label={t("Duplicate course", "Duplikat")}
                              onClick={() =>
                                updateProfile((p) => ({
                                  ...p,
                                  semesters: p.semesters.map((s) =>
                                    s.id === sem.id
                                      ? { ...s, courses: [...s.courses, { ...c, id: makeId("crs") }] }
                                      : s
                                  ),
                                }))
                              }
                            >
                              <Copy size={12} />
                            </button>
                            <button
                              type="button"
                              className={styles.btn}
                              style={{ padding: "4px 8px", minHeight: 30 }}
                              aria-label={t("Delete course", "Hapus")}
                              onClick={() =>
                                updateProfile(
                                  (p) => ({
                                    ...p,
                                    semesters: p.semesters.map((s) =>
                                      s.id === sem.id
                                        ? { ...s, courses: s.courses.filter((cr) => cr.id !== c.id) }
                                        : s
                                    ),
                                  }),
                                  true
                                )
                              }
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                    <button
                      type="button"
                      className={styles.btn}
                      style={{ alignSelf: "flex-start" }}
                      onClick={() =>
                        updateProfile((p) => ({
                          ...p,
                          semesters: p.semesters.map((s) =>
                            s.id === sem.id
                              ? {
                                  ...s,
                                  courses: [
                                    ...s.courses,
                                    {
                                      id: makeId("crs"),
                                      name: "",
                                      credits: 3,
                                      grade: p.policy.scales[0]?.label ?? "A",
                                      status: "graded",
                                    },
                                  ],
                                }
                              : s
                          ),
                        }))
                      }
                    >
                      <Plus size={14} /> {t("Add Course", "Tambah Mata Kuliah")}
                    </button>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* MODE 3: TARGET GPA & GRADE COMBINATION PLANNER */}
      {mode === "target" && (
        <div className={styles.bentoGrid}>
          <div className={`${styles.card} ${styles.col6}`}>
            <h2 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 800 }}>
              {t("Quick Target GPA Simulator", "Simulator Target IPK Cepat")}
            </h2>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <label className={styles.label}>
                {t("Current Cumulative GPA (IPK)", "IPK Saat Ini")}
                <input
                  type="text"
                  className={styles.input}
                  value={quickCurrentGpa}
                  onChange={(e) => setQuickCurrentGpa(e.target.value)}
                />
              </label>
              <label className={styles.label}>
                {t("Completed GPA Credits (SKS)", "SKS Selesai")}
                <input
                  type="text"
                  className={styles.input}
                  value={quickCompletedCr}
                  onChange={(e) => setQuickCompletedCr(e.target.value)}
                />
              </label>
              <label className={styles.label}>
                {t("Upcoming Semester Credits", "SKS Semester Depan")}
                <input
                  type="text"
                  className={styles.input}
                  value={quickFutureCr}
                  onChange={(e) => setQuickFutureCr(e.target.value)}
                />
              </label>
              <label className={styles.label}>
                {t("Target Cumulative GPA", "Target IPK")}
                <input
                  type="text"
                  className={styles.input}
                  value={quickTargetGpa}
                  onChange={(e) => setQuickTargetGpa(e.target.value)}
                />
              </label>
            </div>

            <div
              className={styles.card}
              style={{
                background:
                  quickTargetSim.feasibility === "impossible"
                    ? "color-mix(in srgb, #ff861f 18%, var(--surface))"
                    : "color-mix(in srgb, #26d88d 18%, var(--surface))",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 800 }}>
                {quickTargetSim.feasibility === "impossible" ? (
                  <AlertTriangle size={18} color="var(--palette-orange)" />
                ) : (
                  <CheckCircle2 size={18} color="var(--palette-green)" />
                )}
                <span>
                  {quickTargetSim.feasibility === "already_achieved"
                    ? t("Target already achieved!", "Target sudah tercapai!")
                    : quickTargetSim.feasibility === "impossible"
                      ? t("Not achievable in one semester", "Tidak dapat dicapai dalam satu semester")
                      : t("Mathematically achievable", "Secara matematis dapat dicapai")}
                </span>
              </div>
              <div style={{ fontSize: "0.9rem" }}>
                <strong>{t("Required next-semester GPA:", "IPS yang dibutuhkan semester depan:")}</strong>{" "}
                {formatGpa(quickTargetSim.requiredFutureGpa, locale, 3)}
              </div>
              <div style={{ fontSize: "0.85rem", color: "var(--muted)" }}>
                {t(
                  `Even with a perfect ${formatGpa(profile.policy.maxGpa, locale)}, your cumulative GPA would reach approximately ${formatGpa(quickTargetSim.maxAchievableGpa, locale)}.`,
                  `Bahkan dengan nilai sempurna ${formatGpa(profile.policy.maxGpa, locale)}, IPK maksimal yang dapat dicapai adalah sekitar ${formatGpa(quickTargetSim.maxAchievableGpa, locale)}.`
                )}
              </div>
            </div>
          </div>

          {/* Multi-Semester Planning */}
          <div className={`${styles.card} ${styles.col6}`}>
            <h2 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 800 }}>
              {t("Multi-Semester Target Plan", "Rencana Multi-Semester")}
            </h2>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <label className={styles.label}>
                {t("Total Remaining Credits", "Total Sisa SKS")}
                <input
                  type="text"
                  className={styles.input}
                  value={quickRemainingGradCr}
                  onChange={(e) => setQuickRemainingGradCr(e.target.value)}
                />
              </label>
              <label className={styles.label}>
                {t("Credits per Future Semester", "SKS per Semester")}
                <input
                  type="text"
                  className={styles.input}
                  value={quickCreditsPerSem}
                  onChange={(e) => setQuickCreditsPerSem(e.target.value)}
                />
              </label>
            </div>
            <div style={{ fontSize: "0.86rem" }}>
              <strong>{t("Required average future GPA:", "Rata-rata IPS dibutuhkan:")}</strong>{" "}
              {formatGpa(multiSemPlan.overallRequiredAvgGpa, locale, 3)} |{" "}
              <strong>{t("Max graduation GPA:", "IPK lulus maksimal:")}</strong>{" "}
              {formatGpa(multiSemPlan.maxAchievableGraduationGpa, locale)}
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {multiSemPlan.steps.map((st) => (
                <div
                  key={st.index}
                  className={`${styles.badge} ${st.reachesTarget ? styles.badgeGreen : ""}`}
                >
                  {st.label}: {formatGpa(st.projectedCumulativeGpa, locale)} ({st.credits} SKS)
                </div>
              ))}
            </div>
          </div>

          {/* Grade Combination Planner */}
          <div className={`${styles.card} ${styles.col12}`}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
              <div>
                <h2 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 800 }}>
                  {t("Grade Combination Planner", "Perencana Kombinasi Nilai")}
                </h2>
                <p style={{ margin: "2px 0 0", fontSize: "0.8rem", color: "var(--muted)" }}>
                  {t(
                    "Lock grades you already expect and explore valid example combinations for your latest semester.",
                    "Kunci nilai mata kuliah yang sudah pasti lalu lihat contoh kombinasi nilai untuk semester terbaru."
                  )}
                </p>
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <select
                  className={styles.select}
                  style={{ width: "auto" }}
                  value={comboTargetMode}
                  onChange={(e) => setComboTargetMode(e.target.value as "semester" | "cumulative")}
                >
                  <option value="semester">{t("Target Semester GPA (IPS)", "Target IPS")}</option>
                  <option value="cumulative">{t("Target Cumulative GPA (IPK)", "Target IPK")}</option>
                </select>
                <input
                  type="text"
                  className={styles.input}
                  style={{ width: 84 }}
                  value={comboTargetGpa}
                  aria-label={t("Combination target GPA", "Target kombinasi IPK")}
                  onChange={(e) => setComboTargetGpa(e.target.value)}
                />
              </div>
            </div>

            {latestSemester && latestSemester.entryMode === "courses" && (
              <>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {latestSemester.courses.map((c) => (
                    <div key={c.id} className={styles.badge} style={{ gap: 6 }}>
                      <span>{c.name || c.code || "Course"} ({c.credits} SKS)</span>
                      <select
                        value={lockedGrades[c.id] ?? ""}
                        aria-label={`Lock grade for ${c.name}`}
                        style={{ border: "none", background: "transparent", color: "inherit", fontWeight: 700 }}
                        onChange={(e) =>
                          setLockedGrades((prev) => {
                            const next = { ...prev };
                            if (e.target.value) next[c.id] = e.target.value;
                            else delete next[c.id];
                            return next;
                          })
                        }
                      >
                        <option value="">{t("Auto", "Otomatis")}</option>
                        {profile.policy.scales.map((sc) => (
                          <option key={sc.label} value={sc.label}>
                            {t("Lock", "Kunci")}: {sc.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>

                {comboPlan.combinations.length === 0 ? (
                  <div style={{ fontSize: "0.85rem", color: "var(--muted)" }}>
                    {t(
                      "No valid combination reaches this target under current locked grades.",
                      "Tidak ada kombinasi yang mencapai target ini dengan nilai terkunci saat ini."
                    )}
                  </div>
                ) : (
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 10 }}>
                    {comboPlan.combinations.map((comb, idx) => (
                      <div key={idx} className={styles.card} style={{ padding: 12 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 800, fontSize: "0.86rem" }}>
                          <span>{t("Example", "Contoh")} #{idx + 1}</span>
                          <span>
                            IPS {formatGpa(comb.semesterGpa, locale)} | IPK {formatGpa(comb.cumulativeGpa, locale)}
                          </span>
                        </div>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                          {latestSemester.courses.map((c) => (
                            <span key={c.id} className={styles.badge}>
                              {c.name || c.code || "Course"}: <strong>{comb.gradesByCourseId[c.id]}</strong>
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* MODE 4: WHAT-IF SCENARIOS */}
      {mode === "whatif" && activeScenario && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            {profile.scenarios.map((sc) => (
              <button
                key={sc.id}
                type="button"
                className={`${styles.btn} ${sc.id === activeScenario.id ? styles.badgeGreen : ""}`}
                onClick={() => setActiveScenarioId(sc.id)}
              >
                {sc.name}
              </button>
            ))}
            <button
              type="button"
              className={styles.btn}
              onClick={() => {
                const newSc = {
                  id: makeId("scn"),
                  name: `${t("Scenario", "Skenario")} ${profile.scenarios.length + 1}`,
                  kind: "custom" as const,
                  gradeOverrides: { ...activeScenario.gradeOverrides },
                  extraCourses: [],
                };
                updateProfile((p) => ({ ...p, scenarios: [...p.scenarios, newSc] }));
                setActiveScenarioId(newSc.id);
              }}
            >
              <Plus size={14} /> {t("New Scenario", "Skenario Baru")}
            </button>
          </div>

          <div className={styles.bentoGrid}>
            {profile.scenarios.map((sc) => {
              const sim = simulateWhatIfScenario(profile, sc);
              return (
                <div key={sc.id} className={`${styles.card} ${styles.col6}`}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <strong>{sc.name}</strong>
                    <span className={`${styles.badge} ${(sim.cumulativeDelta ?? 0) >= 0 ? styles.badgeGreen : styles.badgeOrange}`}>
                      {(sim.cumulativeDelta ?? 0) >= 0 ? "+" : ""}
                      {formatGpa(sim.cumulativeDelta, locale, 3)}
                    </span>
                  </div>
                  <div style={{ fontSize: "0.86rem" }}>
                    {t("Projected Cumulative GPA:", "Proyeksi IPK:")}{" "}
                    <strong>{formatGpa(sim.simulatedCumulativeGpa, locale)}</strong> (
                    {t("Original:", "Asli:")} {formatGpa(sim.originalCumulativeGpa, locale)})
                  </div>
                </div>
              );
            })}
          </div>

          {latestSemester && latestSemester.entryMode === "courses" && (
            <div className={styles.card}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 800 }}>
                  {t("Adjust Hypothetical Grades:", "Ubah Nilai Hipotetis:")} {activeScenario.name}
                </h3>
                <button
                  type="button"
                  className={styles.btn}
                  onClick={() =>
                    updateProfile((p) => ({
                      ...p,
                      scenarios: p.scenarios.map((sc) =>
                        sc.id === activeScenario.id ? { ...sc, gradeOverrides: {} } : sc
                      ),
                    }))
                  }
                >
                  <RotateCcw size={14} /> {t("Reset", "Reset")}
                </button>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {latestSemester.courses.map((c) => {
                  const curGrade = activeScenario.gradeOverrides[c.id] ?? c.grade;
                  return (
                    <div key={c.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                      <span style={{ fontWeight: 600 }}>
                        {c.name || c.code} ({c.credits} SKS) — {t("Actual:", "Asli:")} {c.grade}
                      </span>
                      <select
                        className={styles.select}
                        style={{ width: 130 }}
                        value={curGrade}
                        onChange={(e) =>
                          updateProfile((p) => ({
                            ...p,
                            scenarios: p.scenarios.map((sc) =>
                              sc.id === activeScenario.id
                                ? {
                                    ...sc,
                                    gradeOverrides: {
                                      ...sc.gradeOverrides,
                                      [c.id]: e.target.value,
                                    },
                                  }
                                : sc
                            ),
                          }))
                        }
                      >
                        {profile.policy.scales.map((s) => (
                          <option key={s.label} value={s.label}>
                            {s.label} ({s.points.toFixed(2)})
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* MODE 5: COURSE RETAKE SIMULATOR */}
      {mode === "retake" && (
        <div className={styles.bentoGrid}>
          <div className={`${styles.card} ${styles.col6}`}>
            <h2 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 800 }}>
              {t("Course Retake Simulator", "Simulator Mengulang Mata Kuliah")}
            </h2>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <label className={styles.label}>
                {t("Original Credits", "SKS Awal")}
                <input type="text" className={styles.input} value={retakeOrigCr} onChange={(e) => setRetakeOrigCr(e.target.value)} />
              </label>
              <label className={styles.label}>
                {t("Original Grade", "Nilai Awal")}
                <select className={styles.select} value={retakeOrigGrade} onChange={(e) => setRetakeOrigGrade(e.target.value)}>
                  {profile.policy.scales.map((s) => (
                    <option key={s.label} value={s.label}>{s.label}</option>
                  ))}
                </select>
              </label>
              <label className={styles.label}>
                {t("Retake Credits", "SKS Mengulang")}
                <input type="text" className={styles.input} value={retakeNewCr} onChange={(e) => setRetakeNewCr(e.target.value)} />
              </label>
              <label className={styles.label}>
                {t("Expected Retake Grade", "Target Nilai Baru")}
                <select className={styles.select} value={retakeNewGrade} onChange={(e) => setRetakeNewGrade(e.target.value)}>
                  {profile.policy.scales.map((s) => (
                    <option key={s.label} value={s.label}>{s.label}</option>
                  ))}
                </select>
              </label>
            </div>

            <div className={styles.card} style={{ background: "var(--surface-inset)" }}>
              <div style={{ fontSize: "0.9rem" }}>
                <strong>{t("Original GPA:", "IPK Awal:")}</strong> {formatGpa(retakeSim.originalCumulativeGpa, locale)} →{" "}
                <strong>{t("Projected GPA:", "Proyeksi IPK:")}</strong> {formatGpa(retakeSim.projectedCumulativeGpa, locale)}
              </div>
              <div style={{ fontSize: "0.84rem", color: "var(--muted)" }}>
                {t("Improvement:", "Kenaikan:")}{" "}
                <strong>
                  {(retakeSim.gpaImprovement ?? 0) >= 0 ? "+" : ""}
                  {formatGpa(retakeSim.gpaImprovement, locale, 3)}
                </strong>{" "}
                | {t("Policy:", "Kebijakan:")} {profile.policy.retakePolicy.replace("_", " ")}
              </div>
            </div>
          </div>

          <div className={`${styles.card} ${styles.col6}`}>
            <h2 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 800 }}>
              {t("Highest Mathematical Impact Opportunities", "Peluang Dampak Matematis Tertinggi")}
            </h2>
            <p style={{ margin: 0, fontSize: "0.8rem", color: "var(--muted)" }}>
              {t(
                "Ranked by potential GPA change if replaced with top grade. Always verify university retake rules, cost, and eligibility.",
                "Diurutkan berdasarkan potensi kenaikan IPK. Selalu periksa aturan mengulang, biaya, dan syarat di kampus Anda."
              )}
            </p>
            {retakeOpportunities.length === 0 ? (
              <div style={{ fontSize: "0.84rem", color: "var(--muted)" }}>
                {t("All completed courses already hold top grades.", "Semua mata kuliah selesai sudah bernilai maksimal.")}
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {retakeOpportunities.map((op) => (
                  <div key={op.course.id} className={styles.badge} style={{ justifyContent: "space-between", padding: "8px 12px" }}>
                    <span>
                      {op.course.name || op.course.code} ({op.course.grade}, {op.course.credits} SKS)
                    </span>
                    <strong style={{ color: "var(--palette-green)" }}>
                      +{formatGpa(op.projectedImprovementWithA, locale, 3)}
                    </strong>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Academic Tool Cross-Links */}
      <section className={styles.card}>
        <h3 style={{ margin: 0, fontSize: "0.95rem", fontWeight: 800 }}>
          {t("Continue Planning with Ramupod Academic Tools", "Lanjutkan dengan Alat Akademik Ramupod")}
        </h3>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          <Link href="/tools/graduation-thesis-planner" className={styles.btn} style={{ textDecoration: "none" }}>
            <Sparkles size={14} /> {t("Graduation & Thesis Planner", "Perencana Lulus & Skripsi")} <ArrowRight size={14} />
          </Link>
          <Link href="/tools/class-schedule-maker" className={styles.btn} style={{ textDecoration: "none" }}>
            {t("Class Schedule Maker", "Pembuat Jadwal Kuliah")} <ArrowRight size={14} />
          </Link>
          <Link href="/tools/planner" className={styles.btn} style={{ textDecoration: "none" }}>
            {t("Daily & Weekly Planner", "Planner Harian & Mingguan")} <ArrowRight size={14} />
          </Link>
        </div>
      </section>

      {/* FAQs */}
      <section aria-label={t("Frequently Asked Questions", "Pertanyaan Umum")}>
        <h2 style={{ fontSize: "1.15rem", fontWeight: 800, margin: "4px 0 8px" }}>
          {t("Frequently Asked Questions", "Pertanyaan Umum")}
        </h2>
        <div className={styles.faqGrid}>
          {dict.gpaIpkSimulator.faqs.map((item) => (
            <article key={item.q} className={styles.faqCard}>
              <h3>{item.q}</h3>
              <p>{item.a}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
