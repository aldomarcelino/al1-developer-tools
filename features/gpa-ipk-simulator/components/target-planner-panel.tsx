"use client";

import { useMemo, useState } from "react";
import { Check, Plus } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { CustomSelect } from "@/components/ui/custom-select";
import { NumberInput } from "@/components/ui/number-input";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { StatTile } from "@/components/ui/stat-tile";
import { useI18n } from "@/lib/i18n/context";
import { calculateMultiSemesterPlan, calculateTargetGpa } from "../lib/calculators";
import { formatGpa } from "../lib/grading";
import { planGradeCombinations } from "../lib/simulators";
import type { AcademicProfile, CumulativeMetrics, SemesterRecord } from "../lib/types";
import styles from "../styles.module.css";

interface TargetPlannerPanelProps {
  profile: AcademicProfile;
  completedMetrics: CumulativeMetrics;
  onAddPlannedWithCourses: () => void;
  onApplyCombination: (
    semesterId: string,
    gradesByCourseId: Record<string, string>
  ) => void;
}

export function TargetPlannerPanel({
  profile,
  completedMetrics,
  onAddPlannedWithCourses,
  onApplyCombination,
}: TargetPlannerPanelProps) {
  const { locale, t } = useI18n();
  const c = t.gpaIpkSimulator.target;

  const [manualOverride, setManualOverride] = useState(false);
  const [overrideCurrentGpa, setOverrideCurrentGpa] = useState(
    completedMetrics.cumulativeGpa ?? 3.25
  );
  const [overrideCompletedCredits, setOverrideCompletedCredits] = useState(
    completedMetrics.totalGpaBearingCredits || 60
  );
  const [overrideTargetGpa, setOverrideTargetGpa] = useState(
    profile.targets[0]?.targetGpa ?? 3.5
  );
  const [futureCredits, setFutureCredits] = useState(20);
  const [creditsPerSem, setCreditsPerSem] = useState(20);

  // Synced values vs Manual Override
  const currentGpa = manualOverride
    ? overrideCurrentGpa
    : (completedMetrics.cumulativeGpa ?? 0);
  const completedCredits = manualOverride
    ? overrideCompletedCredits
    : completedMetrics.totalGpaBearingCredits;
  const targetGpa = manualOverride
    ? overrideTargetGpa
    : (profile.targets[0]?.targetGpa ?? 3.5);

  const remainingGradCredits = Math.max(
    0,
    profile.graduationCreditRequirement - completedCredits
  );
  const [manualRemaining, setManualRemaining] = useState(remainingGradCredits || 24);
  const effectiveRemaining = manualOverride ? manualRemaining : remainingGradCredits;

  const targetRes = useMemo(
    () =>
      calculateTargetGpa({
        currentGpa,
        completedCredits,
        futureCredits,
        targetGpa,
        maxGpa: profile.policy.maxGpa,
      }),
    [currentGpa, completedCredits, futureCredits, targetGpa, profile.policy.maxGpa]
  );

  const roadmap = useMemo(
    () =>
      calculateMultiSemesterPlan({
        currentGpa,
        completedCredits,
        remainingCredits: effectiveRemaining,
        creditsPerSemester: creditsPerSem,
        targetGpa,
        maxGpa: profile.policy.maxGpa,
      }),
    [
      currentGpa,
      completedCredits,
      effectiveRemaining,
      creditsPerSem,
      targetGpa,
      profile.policy.maxGpa,
    ]
  );

  // Grade Combination Finder
  const courseSemesters = useMemo(
    () =>
      profile.semesters.filter((s) => s.entryMode === "courses" && s.courses.length > 0),
    [profile.semesters]
  );
  const preferredSem: SemesterRecord | undefined = useMemo(
    () =>
      [...courseSemesters].reverse().find((s) => s.status === "planned") ??
      courseSemesters[courseSemesters.length - 1],
    [courseSemesters]
  );

  const [selectedSemId, setSelectedSemId] = useState<string>(preferredSem?.id ?? "");
  const activeSem = useMemo(
    () => courseSemesters.find((s) => s.id === selectedSemId) ?? preferredSem,
    [courseSemesters, selectedSemId, preferredSem]
  );

  const [combMode, setCombMode] = useState<"semester" | "cumulative">("semester");
  const [combTarget, setCombTarget] = useState(targetGpa);
  const [lockedGrades, setLockedGrades] = useState<Record<string, string>>({});

  const combResult = useMemo(() => {
    if (!activeSem) return { combinations: [], isApproximate: false };
    return planGradeCombinations({
      courses: activeSem.courses,
      currentGpa,
      completedCredits,
      targetGpa: combTarget,
      targetMode: combMode,
      policy: profile.policy,
      lockedGrades,
      maxResults: 6,
    });
  }, [
    activeSem,
    currentGpa,
    completedCredits,
    combTarget,
    combMode,
    profile.policy,
    lockedGrades,
  ]);

  const feasibilityMessage =
    targetRes.feasibility === "already_achieved"
      ? c.feasibility.already_achieved
      : targetRes.feasibility === "invalid_credits"
        ? c.feasibility.invalid_credits
        : targetRes.feasibility === "achievable"
          ? c.feasibility.achievable
              .replace("{req}", formatGpa(targetRes.requiredFutureGpa ?? 0, locale, 2))
              .replace("{credits}", String(futureCredits))
          : c.feasibility.impossible
              .replace("{credits}", String(futureCredits))
              .replace("{req}", formatGpa(targetRes.requiredFutureGpa ?? 0, locale, 2))
              .replace("{max}", formatGpa(profile.policy.maxGpa, locale, 2))
              .replace("{cap}", formatGpa(targetRes.maxAchievableGpa ?? 0, locale, 2));

  const gradeOptions = [
    { value: "", label: c.combUnlocked },
    ...profile.policy.scales.map((s) => ({
      value: s.label,
      label: s.label,
    })),
  ];

  return (
    <div className={styles.stackCol}>
      <div className={styles.twoColGrid}>
        {/* Left: Target IPK Calculator */}
        <section className={styles.bentoCard} aria-label={c.plannerTitle}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>{c.plannerTitle}</h2>
            <SegmentedTabs
              size="xs"
              value={manualOverride ? "manual" : "sync"}
              onChange={(v) => {
                const isManual = v === "manual";
                if (isManual) {
                  setOverrideCurrentGpa(completedMetrics.cumulativeGpa ?? 3.25);
                  setOverrideCompletedCredits(
                    completedMetrics.totalGpaBearingCredits || 60
                  );
                  setOverrideTargetGpa(profile.targets[0]?.targetGpa ?? 3.5);
                  setManualRemaining(remainingGradCredits || 24);
                }
                setManualOverride(isManual);
              }}
              ariaLabel={c.syncTranscript}
              options={[
                { value: "sync", label: c.syncTranscript },
                { value: "manual", label: c.manualOverride },
              ]}
            />
          </div>

          <div className={styles.fieldsGrid}>
            <label className={styles.stackCol} style={{ gap: 4 }}>
              <span className={styles.kicker}>{c.currentGpa}</span>
              <NumberInput
                min={0}
                max={profile.policy.maxGpa}
                step={0.01}
                disabled={!manualOverride}
                value={formatGpa(currentGpa, "en", 2)}
                onChange={(e) => setOverrideCurrentGpa(Number(e.target.value) || 0)}
              />
            </label>
            <label className={styles.stackCol} style={{ gap: 4 }}>
              <span className={styles.kicker}>{c.completedCredits}</span>
              <NumberInput
                min={0}
                max={300}
                step={1}
                disabled={!manualOverride}
                value={completedCredits}
                onChange={(e) => setOverrideCompletedCredits(Number(e.target.value) || 0)}
              />
            </label>
            <label className={styles.stackCol} style={{ gap: 4 }}>
              <span className={styles.kicker}>{c.futureCredits}</span>
              <NumberInput
                min={1}
                max={200}
                step={1}
                value={futureCredits}
                onChange={(e) =>
                  setFutureCredits(Math.max(0, Number(e.target.value) || 0))
                }
              />
            </label>
            <label className={styles.stackCol} style={{ gap: 4 }}>
              <span className={styles.kicker}>{c.targetGpa}</span>
              <NumberInput
                min={0}
                max={profile.policy.maxGpa}
                step={0.05}
                disabled={!manualOverride}
                value={targetGpa}
                onChange={(e) => setOverrideTargetGpa(Number(e.target.value) || 0)}
              />
            </label>
          </div>

          <div className={styles.statsRow}>
            <StatTile
              label={c.requiredIps}
              tone={
                targetRes.feasibility === "impossible"
                  ? "orange"
                  : targetRes.feasibility === "already_achieved"
                    ? "mint"
                    : "lime"
              }
              value={
                targetRes.requiredFutureGpa !== null
                  ? formatGpa(targetRes.requiredFutureGpa, locale, 2)
                  : "-"
              }
            />
            <StatTile
              label={c.maxAchievable}
              tone="lilac"
              value={
                targetRes.maxAchievableGpa !== null
                  ? formatGpa(targetRes.maxAchievableGpa, locale, 2)
                  : "-"
              }
            />
          </div>

          <Alert
            variant={
              targetRes.feasibility === "already_achieved"
                ? "success"
                : targetRes.feasibility === "impossible"
                  ? "warning"
                  : "info"
            }
          >
            {feasibilityMessage}
          </Alert>
        </section>

        {/* Right: Multi-Semester Graduation Roadmap */}
        <section className={styles.bentoCard} aria-label={c.roadmapTitle}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>{c.roadmapTitle}</h2>
            {roadmap.targetReachedAtStep ? (
              <span className={styles.tonePill} data-tone="mint">
                {c.targetReachedAt.replace("{step}", String(roadmap.targetReachedAtStep))}
              </span>
            ) : null}
          </div>

          <div className={styles.fieldsGrid}>
            <label className={styles.stackCol} style={{ gap: 4 }}>
              <span className={styles.kicker}>{c.remainingGradCredits}</span>
              <NumberInput
                min={0}
                max={240}
                step={1}
                disabled={!manualOverride}
                value={effectiveRemaining}
                onChange={(e) =>
                  setManualRemaining(Math.max(0, Number(e.target.value) || 0))
                }
              />
            </label>
            <label className={styles.stackCol} style={{ gap: 4 }}>
              <span className={styles.kicker}>{c.creditsPerSem}</span>
              <NumberInput
                min={1}
                max={30}
                step={1}
                value={creditsPerSem}
                onChange={(e) =>
                  setCreditsPerSem(Math.max(1, Number(e.target.value) || 1))
                }
              />
            </label>
          </div>

          <div className={styles.roadmapGrid}>
            {roadmap.steps.map((step) => (
              <div
                key={step.index}
                className={styles.roadmapStep}
                data-reached={step.reachesTarget ? "true" : undefined}
              >
                <span className={styles.kicker}>
                  {c.roadmapStep.replace("{idx}", String(step.index))} · {step.credits}{" "}
                  SKS
                </span>
                <strong className={styles.heroMetaVal}>
                  IPK {formatGpa(step.projectedCumulativeGpa, locale, 2)}
                </strong>
                <span style={{ fontSize: 11, opacity: 0.8 }}>
                  IPS {formatGpa(step.assumedGpa, locale, 2)}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Grade Combination Finder */}
      <section className={styles.bentoCard} aria-label={c.combTitle}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>{c.combTitle}</h2>
          {courseSemesters.length > 0 && activeSem ? (
            <div className={styles.toolbarGroup}>
              <CustomSelect
                variant="compact"
                ariaLabel={c.combSemester}
                value={activeSem.id}
                onChange={(id) => {
                  setSelectedSemId(id);
                  setLockedGrades({});
                }}
                options={courseSemesters.map((s) => ({
                  value: s.id,
                  label: s.name,
                }))}
              />
              <SegmentedTabs
                size="xs"
                value={combMode}
                onChange={setCombMode}
                ariaLabel={c.combModeLabel}
                options={[
                  { value: "semester", label: c.combModeSem },
                  { value: "cumulative", label: c.combModeCum },
                ]}
              />
              <div className={styles.targetNumberWrap}>
                <NumberInput
                  aria-label={c.combTarget}
                  min={0}
                  max={profile.policy.maxGpa}
                  step={0.05}
                  value={combTarget}
                  onChange={(e) => setCombTarget(Number(e.target.value) || 0)}
                />
              </div>
            </div>
          ) : null}
        </div>

        {!activeSem ? (
          <Alert
            variant="info"
            action={
              <ActionButton size="sm" variant="primary" onClick={onAddPlannedWithCourses}>
                <Plus size={14} /> {c.combAddPlanned}
              </ActionButton>
            }
          >
            {c.combEmpty}
          </Alert>
        ) : (
          <>
            <p className={styles.heroMetaLabel} style={{ margin: 0 }}>
              {c.combLockHint}
            </p>
            <div className={styles.comboGrades}>
              {activeSem.courses.map((crs) => (
                <div key={crs.id} className={styles.comboChip}>
                  <span>
                    {crs.name || crs.code || "Course"} ({crs.credits})
                  </span>
                  <CustomSelect
                    variant="compact"
                    ariaLabel={crs.name || crs.code || "Grade"}
                    value={lockedGrades[crs.id] ?? ""}
                    onChange={(v) =>
                      setLockedGrades((prev) => ({ ...prev, [crs.id]: v }))
                    }
                    options={gradeOptions}
                  />
                </div>
              ))}
            </div>

            {combResult.combinations.length === 0 ? (
              <Alert variant="warning">{c.combNoValid}</Alert>
            ) : (
              <>
                {combResult.isApproximate ? (
                  <Alert variant="info">{c.combApprox}</Alert>
                ) : null}
                <div className={styles.comboGrid}>
                  {combResult.combinations.map((plan, idx) => (
                    <div key={idx} className={styles.comboCard}>
                      <div className={styles.bentoHeader}>
                        <span className={styles.inkPill}>
                          IPS {formatGpa(plan.semesterGpa, locale, 2)}
                        </span>
                        {plan.cumulativeGpa !== null ? (
                          <span className={styles.tonePill} data-tone="mint">
                            IPK {formatGpa(plan.cumulativeGpa, locale, 2)}
                          </span>
                        ) : null}
                      </div>
                      <div className={styles.comboGrades}>
                        {activeSem.courses.map((crs) => (
                          <span key={crs.id} className={styles.comboChip}>
                            {crs.code || crs.name || "Course"}:{" "}
                            <strong>{plan.gradesByCourseId[crs.id] ?? crs.grade}</strong>
                          </span>
                        ))}
                      </div>
                      <ActionButton
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          onApplyCombination(activeSem.id, plan.gradesByCourseId)
                        }
                      >
                        <Check size={14} /> {c.combApply}
                      </ActionButton>
                    </div>
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </section>
    </div>
  );
}
