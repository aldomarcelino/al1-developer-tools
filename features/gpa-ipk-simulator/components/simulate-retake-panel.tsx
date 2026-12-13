"use client";

import { useMemo, useState } from "react";
import { Plus, Trash2, Zap } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { CustomSelect } from "@/components/ui/custom-select";
import { NumberInput } from "@/components/ui/number-input";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { StatTile } from "@/components/ui/stat-tile";
import { TextField } from "@/components/ui/text-field";
import { useI18n } from "@/lib/i18n/context";
import { formatGpa } from "../lib/grading";
import {
  rankRetakeOpportunities,
  simulateCourseRetake,
  simulateWhatIfScenario,
} from "../lib/simulators";
import { makeId } from "../lib/storage";
import type {
  AcademicProfile,
  CourseRecord,
  CumulativeMetrics,
  RetakePolicy,
  ScenarioRecord,
} from "../lib/types";
import styles from "../styles.module.css";

interface SimulateRetakePanelProps {
  profile: AcademicProfile;
  completedMetrics: CumulativeMetrics;
  onUpdateScenarios: (scenarios: ScenarioRecord[]) => void;
  onAddRetakeToPlanned: (course: CourseRecord, expectedGrade: string) => void;
}

export function SimulateRetakePanel({
  profile,
  completedMetrics,
  onUpdateScenarios,
  onAddRetakeToPlanned,
}: SimulateRetakePanelProps) {
  const { locale, t } = useI18n();
  const c = t.gpaIpkSimulator.simulate;
  const sCopy = t.gpaIpkSimulator.settings;

  const [subTab, setSubTab] = useState<"whatif" | "retake">("whatif");

  // What-If state
  const courseSemesters = profile.semesters.filter(
    (s) => s.entryMode === "courses" && s.courses.length > 0
  );
  const [simSemId, setSimSemId] = useState<string>(
    courseSemesters[courseSemesters.length - 1]?.id ?? ""
  );
  const activeSimSem =
    courseSemesters.find((s) => s.id === simSemId) ??
    courseSemesters[courseSemesters.length - 1];

  const [activeScenarioId, setActiveScenarioId] = useState<string>(
    profile.scenarios[0]?.id ?? ""
  );
  const activeScenario =
    profile.scenarios.find((s) => s.id === activeScenarioId) ??
    profile.scenarios[0];

  const updateActiveScenario = (patch: Partial<ScenarioRecord>) => {
    if (!activeScenario) return;
    onUpdateScenarios(
      profile.scenarios.map((sc) =>
        sc.id === activeScenario.id ? { ...sc, ...patch } : sc
      )
    );
  };

  // Retake Optimizer state (auto-synced with completedMetrics)
  const opportunities = useMemo(
    () => rankRetakeOpportunities(profile),
    [profile]
  );
  const bestGrade = profile.policy.scales[0]?.label ?? "A";
  const [origCredits, setOrigCredits] = useState(
    opportunities[0]?.course.credits ?? 3
  );
  const [origGrade, setOrigGrade] = useState(
    opportunities[0]?.course.grade ??
      profile.policy.scales[Math.min(3, profile.policy.scales.length - 1)]?.label ??
      "C"
  );
  const [retakeCredits, setRetakeCredits] = useState(
    opportunities[0]?.course.credits ?? 3
  );
  const [retakeGrade, setRetakeGrade] = useState(bestGrade);
  const [retakePolicy, setRetakePolicy] = useState<RetakePolicy>(
    profile.policy.retakePolicy
  );

  const retakeRes = useMemo(
    () =>
      simulateCourseRetake({
        currentGpa: completedMetrics.cumulativeGpa ?? 0,
        completedGpaCredits: completedMetrics.totalGpaBearingCredits,
        originalCredits: origCredits,
        originalGrade: origGrade,
        retakeCredits,
        retakeGrade,
        retakePolicy,
        policy: profile.policy,
      }),
    [
      completedMetrics.cumulativeGpa,
      completedMetrics.totalGpaBearingCredits,
      origCredits,
      origGrade,
      retakeCredits,
      retakeGrade,
      retakePolicy,
      profile.policy,
    ]
  );

  const gradeOptions = profile.policy.scales.map((s) => ({
    value: s.label,
    label: `${s.label} (${formatGpa(s.points, locale, 2)})`,
  }));

  return (
    <div className={styles.stackCol}>
      <SegmentedTabs
        size="sm"
        value={subTab}
        onChange={setSubTab}
        ariaLabel={c.whatIfTitle}
        className={styles.modeTabs}
        options={[
          { value: "whatif", label: c.whatIfTitle },
          { value: "retake", label: c.retakeTitle },
        ]}
      />

      {subTab === "whatif" ? (
        <div className={styles.twoColGrid}>
          {/* Left: Grade Overrides & Extra Courses */}
          <section className={styles.bentoCard} aria-label={c.whatIfTitle}>
            <div className={styles.sectionHeader}>
              <h2 className={styles.sectionTitle}>{c.whatIfTitle}</h2>
              {courseSemesters.length > 0 && activeSimSem ? (
                <CustomSelect
                  variant="basic"
                  className={styles.compactSelect}
                  ariaLabel={c.selectSemester}
                  value={activeSimSem.id}
                  onChange={(id) => {
                    setSimSemId(id);
                    updateActiveScenario({ semesterId: id });
                  }}
                  options={courseSemesters.map((s) => ({
                    value: s.id,
                    label: s.name,
                  }))}
                />
              ) : null}
            </div>

            <p className={styles.heroMetaLabel} style={{ margin: 0 }}>
              {c.whatIfDesc}
            </p>

            {profile.scenarios.length > 0 && activeScenario ? (
              <SegmentedTabs
                size="xs"
                value={activeScenario.id}
                onChange={setActiveScenarioId}
                ariaLabel={c.scenarioComparison}
                options={profile.scenarios.map((sc) => ({
                  value: sc.id,
                  label: sc.name,
                }))}
              />
            ) : null}

            {activeSimSem && activeScenario ? (
              <div className={styles.courseRows}>
                {activeSimSem.courses.map((crs) => {
                  const currentVal =
                    activeScenario.gradeOverrides[crs.id] ?? crs.grade;
                  return (
                    <div key={crs.id} className={styles.opportunityRow}>
                      <span style={{ fontSize: 13, fontWeight: 700 }}>
                        {crs.name || crs.code || "Course"} ({crs.credits} SKS ·{" "}
                        {crs.grade})
                      </span>
                      <CustomSelect
                        variant="basic"
                        className={styles.compactSelect}
                        ariaLabel={crs.name}
                        value={currentVal}
                        onChange={(v) =>
                          updateActiveScenario({
                            semesterId: activeSimSem.id,
                            gradeOverrides: {
                              ...activeScenario.gradeOverrides,
                              [crs.id]: v,
                            },
                          })
                        }
                        options={gradeOptions}
                      />
                    </div>
                  );
                })}
              </div>
            ) : (
              <Alert variant="info">{t.gpaIpkSimulator.target.combEmpty}</Alert>
            )}

            {activeScenario ? (
              <div className={styles.stackCol} style={{ gap: 8 }}>
                <div className={styles.sectionHeader}>
                  <span className={styles.kicker}>{c.extraCourses}</span>
                  <ActionButton
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      updateActiveScenario({
                        semesterId: activeSimSem?.id,
                        extraCourses: [
                          ...activeScenario.extraCourses,
                          {
                            id: makeId("ext"),
                            name: "",
                            credits: 3,
                            grade: bestGrade,
                            status: "graded",
                          },
                        ],
                      })
                    }
                  >
                    <Plus size={14} /> {c.addExtraCourse}
                  </ActionButton>
                </div>

                {activeScenario.extraCourses.map((ext) => (
                  <div key={ext.id} className={styles.opportunityRow}>
                    <TextField
                      variant="basic"
                      hideLabel
                      label={t.gpaIpkSimulator.transcript.courseName}
                      placeholder={t.gpaIpkSimulator.transcript.courseNamePlaceholder}
                      value={ext.name}
                      fieldClassName={styles.compactInput}
                      onChange={(e) =>
                        updateActiveScenario({
                          extraCourses: activeScenario.extraCourses.map((item) =>
                            item.id === ext.id ? { ...item, name: e.target.value } : item
                          ),
                        })
                      }
                    />
                    <div className={styles.toolbarGroup}>
                      <NumberInput
                        min={1}
                        max={12}
                        style={{ width: 64 }}
                        value={ext.credits}
                        onChange={(e) =>
                          updateActiveScenario({
                            extraCourses: activeScenario.extraCourses.map((item) =>
                              item.id === ext.id
                                ? { ...item, credits: Math.max(1, Number(e.target.value) || 1) }
                                : item
                            ),
                          })
                        }
                      />
                      <CustomSelect
                        variant="basic"
                        className={styles.compactSelect}
                        value={ext.grade}
                        onChange={(v) =>
                          updateActiveScenario({
                            extraCourses: activeScenario.extraCourses.map((item) =>
                              item.id === ext.id ? { ...item, grade: v } : item
                            ),
                          })
                        }
                        options={gradeOptions}
                      />
                      <ActionButton
                        iconOnly
                        size="sm"
                        variant="secondary"
                        dangerHover
                        aria-label={t.gpaIpkSimulator.transcript.deleteCourse}
                        onClick={() =>
                          updateActiveScenario({
                            extraCourses: activeScenario.extraCourses.filter(
                              (item) => item.id !== ext.id
                            ),
                          })
                        }
                      >
                        <Trash2 size={13} />
                      </ActionButton>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </section>

          {/* Right: Scenario Comparison Bento Cards */}
          <section className={styles.bentoCard} aria-label={c.scenarioComparison}>
            <h2 className={styles.sectionTitle}>{c.scenarioComparison}</h2>
            <div className={styles.stackCol}>
              {profile.scenarios.map((sc) => {
                const res = simulateWhatIfScenario(profile, {
                  ...sc,
                  semesterId: sc.semesterId ?? activeSimSem?.id,
                });
                const delta = res.cumulativeDelta ?? 0;
                return (
                  <div key={sc.id} className={styles.comboCard}>
                    <div className={styles.bentoHeader}>
                      <strong>{sc.name}</strong>
                      <span
                        className={styles.tonePill}
                        data-tone={delta > 0 ? "mint" : delta < 0 ? "orange" : "neutral"}
                      >
                        {delta >= 0 ? "+" : ""}
                        {formatGpa(delta, locale, 2)}
                      </span>
                    </div>
                    <div className={styles.statsRow}>
                      <StatTile
                        label={c.origIps}
                        value={
                          res.originalSemesterGpa !== null
                            ? formatGpa(res.originalSemesterGpa, locale, 2)
                            : "—"
                        }
                      />
                      <StatTile
                        label={c.simIps}
                        tone="lime"
                        value={
                          res.simulatedSemesterGpa !== null
                            ? formatGpa(res.simulatedSemesterGpa, locale, 2)
                            : "—"
                        }
                      />
                      <StatTile
                        label={c.projIpk}
                        tone="mint"
                        value={
                          res.simulatedCumulativeGpa !== null
                            ? formatGpa(res.simulatedCumulativeGpa, locale, 2)
                            : "—"
                        }
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      ) : (
        <div className={styles.twoColGrid}>
          {/* Left: Ranked Retake Opportunities */}
          <section className={styles.bentoCard} aria-label={c.opportunitiesTitle}>
            <h2 className={styles.sectionTitle}>{c.opportunitiesTitle}</h2>
            <p className={styles.heroMetaLabel} style={{ margin: 0 }}>
              {c.retakeDesc}
            </p>
            {opportunities.length === 0 ? (
              <Alert variant="info">{c.noOpportunities}</Alert>
            ) : (
              <div className={styles.courseRows}>
                {opportunities.map((opp) => (
                  <div key={opp.course.id} className={styles.opportunityRow}>
                    <div className={styles.stackCol} style={{ gap: 2 }}>
                      <strong style={{ fontSize: 13 }}>
                        {opp.course.name || opp.course.code || "Course"}
                      </strong>
                      <span style={{ fontSize: 11.5, color: "var(--muted)" }}>
                        {opp.semesterName} · {opp.course.credits} SKS · {opp.course.grade}
                      </span>
                    </div>
                    <div className={styles.toolbarGroup}>
                      <span className={styles.tonePill} data-tone="mint">
                        +{formatGpa(opp.projectedImprovementWithA, locale, 3)}
                      </span>
                      <ActionButton
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setOrigCredits(opp.course.credits);
                          setOrigGrade(opp.course.grade);
                          setRetakeCredits(opp.course.credits);
                          setRetakeGrade(bestGrade);
                        }}
                      >
                        <Zap size={13} /> {c.simulateBtn}
                      </ActionButton>
                      <ActionButton
                        size="sm"
                        variant="primary"
                        onClick={() => onAddRetakeToPlanned(opp.course, bestGrade)}
                      >
                        {c.addPlannedRetake}
                      </ActionButton>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Right: Retake Policy Simulator */}
          <section className={styles.bentoCard} aria-label={c.manualRetakeTitle}>
            <h2 className={styles.sectionTitle}>{c.manualRetakeTitle}</h2>
            <div className={styles.fieldsGrid}>
              <label className={styles.stackCol} style={{ gap: 4 }}>
                <span className={styles.kicker}>{c.origCredits}</span>
                <NumberInput
                  min={1}
                  max={12}
                  value={origCredits}
                  onChange={(e) => setOrigCredits(Math.max(1, Number(e.target.value) || 1))}
                />
              </label>
              <label className={styles.stackCol} style={{ gap: 4 }}>
                <span className={styles.kicker}>{c.origGrade}</span>
                <CustomSelect
                  variant="basic"
                  className={styles.compactSelect}
                  value={origGrade}
                  onChange={setOrigGrade}
                  options={gradeOptions}
                />
              </label>
              <label className={styles.stackCol} style={{ gap: 4 }}>
                <span className={styles.kicker}>{c.retakeCredits}</span>
                <NumberInput
                  min={1}
                  max={12}
                  value={retakeCredits}
                  onChange={(e) => setRetakeCredits(Math.max(1, Number(e.target.value) || 1))}
                />
              </label>
              <label className={styles.stackCol} style={{ gap: 4 }}>
                <span className={styles.kicker}>{c.retakeGrade}</span>
                <CustomSelect
                  variant="basic"
                  className={styles.compactSelect}
                  value={retakeGrade}
                  onChange={setRetakeGrade}
                  options={gradeOptions}
                />
              </label>
            </div>

            <label className={styles.stackCol} style={{ gap: 4 }}>
              <span className={styles.kicker}>{c.retakePolicy}</span>
              <CustomSelect
                variant="basic"
                value={retakePolicy}
                onChange={(v) => setRetakePolicy(v as RetakePolicy)}
                options={[
                  { value: "grade_replacement", label: sCopy.retakePolicies.grade_replacement },
                  { value: "latest_attempt", label: sCopy.retakePolicies.latest_attempt },
                  { value: "highest_grade", label: sCopy.retakePolicies.highest_grade },
                  { value: "both_counted", label: sCopy.retakePolicies.both_counted },
                ]}
              />
            </label>

            <div className={styles.statsRow}>
              <StatTile
                label={c.projectedIpk}
                tone="lime"
                value={
                  retakeRes.projectedCumulativeGpa !== null
                    ? formatGpa(retakeRes.projectedCumulativeGpa, locale, 3)
                    : "—"
                }
              />
              <StatTile
                label={c.ipkGain}
                tone={(retakeRes.gpaImprovement ?? 0) >= 0 ? "mint" : "orange"}
                value={
                  retakeRes.gpaImprovement !== null
                    ? `${retakeRes.gpaImprovement >= 0 ? "+" : ""}${formatGpa(retakeRes.gpaImprovement, locale, 3)}`
                    : "—"
                }
              />
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
