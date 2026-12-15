"use client";

import { ConfirmFileRestore } from "@/components/ui/confirm-file-restore";
import { useToolFile } from "@/hooks/use-tool-file";
import { useEffect, useMemo, useState } from "react";
import { Download, Plus, Settings, TrendingUp } from "lucide-react";
import { ToolFaq } from "@/components/cummon/tool-faq";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { CustomSelect } from "@/components/ui/custom-select";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { downloadBlob } from "@/lib/browser/download";
import { useI18n } from "@/lib/i18n/context";
import { calculateCumulativeMetrics } from "../lib/calculators";
import {
  exportGpaJson,
  exportProfileCoursesCsv,
  generateAcademicSummaryPdf,
  parseGpaBackupJson,
} from "../lib/reports";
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
  AcademicTarget,
  CourseRecord,
  GpaWorkspaceData,
  SemesterRecord,
} from "../lib/types";
import { GpaHeroBento } from "./gpa-hero-bento";
import { GradingBackupModal } from "./grading-backup-modal";
import { SemesterListPanel } from "./semester-list-panel";
import { SimulateRetakePanel } from "./simulate-retake-panel";
import { TargetPlannerPanel } from "./target-planner-panel";
import styles from "../styles.module.css";

type WorkspaceMode = "transcript" | "target" | "simulate";

function isDefaultSampleProfile(profile: AcademicProfile): boolean {
  if (profile.semesters.length !== 1) return false;
  const sem = profile.semesters[0];
  return (
    sem.entryMode === "courses" &&
    sem.courses.some((c) => c.code === "CS101" && c.name === "Algorithms & Programming")
  );
}

export function GpaWorkspace() {
  const { locale, t } = useI18n();
  const c = t.gpaIpkSimulator;
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const [ws, setWs] = useState<GpaWorkspaceData>(createInitialGpaWorkspace);
  const [hydrated, setHydrated] = useState(false);
  const [mode, setMode] = useState<WorkspaceMode>("transcript");
  const [sampleDismissed, setSampleDismissed] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  useEffect(() => {
    const saved = loadLocalGpaWorkspace();
    if (saved) {
      setWs(saved);
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated && ws.autoSave) {
      saveLocalGpaWorkspace(ws);
    }
  }, [ws, hydrated]);

  const activeProfile =
    ws.profiles.find((p) => p.id === ws.activeProfileId) ?? ws.profiles[0];

  const updateActiveProfile = (
    updater: (prev: AcademicProfile) => AcademicProfile
  ) => {
    setWs((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) =>
        p.id === activeProfile.id ? updater(p) : p
      ),
    }));
  };

  const completedMetrics = useMemo(
    () =>
      calculateCumulativeMetrics(activeProfile.semesters, activeProfile.policy, {
        includePlanned: false,
      }),
    [activeProfile.semesters, activeProfile.policy]
  );

  const projectedMetrics = useMemo(
    () =>
      calculateCumulativeMetrics(activeProfile.semesters, activeProfile.policy, {
        includePlanned: true,
      }),
    [activeProfile.semesters, activeProfile.policy]
  );

  const showSampleBanner =
    hydrated && !sampleDismissed && isDefaultSampleProfile(activeProfile);

  const handleClearStartFresh = () => {
    updateActiveProfile((p) => ({
      ...p,
      semesters: [
        {
          id: makeId("sem"),
          name: "Semester 1",
          academicYear: "2026/2027",
          status: "completed",
          entryMode: "courses",
          courses: [],
        },
      ],
    }));
    setSampleDismissed(true);
    showSnackbar(c.notices.cleared, "info");
  };

  const handleQuickEntry = () => {
    updateActiveProfile((p) => ({
      ...p,
      semesters: [
        {
          id: makeId("sem"),
          name: "Prior Semesters",
          academicYear: "2025/2026",
          status: "completed",
          entryMode: "summary",
          courses: [],
          summaryGpa: 3.5,
          summaryCredits: 60,
          summaryEarnedCredits: 60,
        },
      ],
    }));
    setSampleDismissed(true);
    showSnackbar(c.notices.quickReady, "info");
  };

  const handleAddSemester = (status: "completed" | "planned") => {
    const nextNum = activeProfile.semesters.length + 1;
    const name =
      status === "planned"
        ? `Semester ${nextNum} (${c.transcript.statusPlanned})`
        : `Semester ${nextNum}`;
    const newSem: SemesterRecord = {
      id: makeId("sem"),
      name,
      academicYear: "2026/2027",
      status,
      entryMode: "courses",
      courses:
        status === "planned"
          ? [
              {
                id: makeId("crs"),
                code: "",
                name: "",
                credits: 3,
                grade: activeProfile.policy.scales[0]?.label ?? "A",
                status: "graded",
              },
            ]
          : [],
    };
    updateActiveProfile((p) => ({
      ...p,
      semesters: [...p.semesters, newSem],
    }));
    showSnackbar(c.notices.semesterAdded.replace("{name}", name), "success");
  };

  const handleDeleteSemester = (semId: string) => {
    const snapshot = activeProfile.semesters;
    const removed = snapshot.find((s) => s.id === semId);
    updateActiveProfile((p) => ({
      ...p,
      semesters: p.semesters.filter((s) => s.id !== semId),
    }));
    showSnackbar(
      c.notices.semesterDeleted.replace("{name}", removed?.name ?? "Semester"),
      "info",
      {
        label: c.notices.undo,
        onClick: () =>
          updateActiveProfile((p) => ({ ...p, semesters: snapshot })),
      }
    );
  };

  const handleDeleteCourse = (semId: string, courseId: string) => {
    const snapshot = activeProfile.semesters;
    updateActiveProfile((p) => ({
      ...p,
      semesters: p.semesters.map((s) =>
        s.id === semId
          ? { ...s, courses: s.courses.filter((crs) => crs.id !== courseId) }
          : s
      ),
    }));
    showSnackbar(c.notices.courseDeleted, "info", {
      label: c.notices.undo,
      onClick: () =>
        updateActiveProfile((p) => ({ ...p, semesters: snapshot })),
    });
  };

  const handleUpdateTarget = (patch: Partial<AcademicTarget>) => {
    updateActiveProfile((p) => {
      const first = p.targets[0] ?? {
        id: makeId("tgt"),
        label: "Graduation Goal",
        targetGpa: 3.5,
        kind: "graduation" as const,
      };
      return {
        ...p,
        targets: [{ ...first, ...patch }, ...p.targets.slice(1)],
      };
    });
  };

  const handleAddRetakeToPlanned = (
    course: CourseRecord,
    expectedGrade: string
  ) => {
    const planned = activeProfile.semesters.find(
      (s) => s.status === "planned" && s.entryMode === "courses"
    );
    const retakeCourse: CourseRecord = {
      id: makeId("crs"),
      code: course.code,
      name: course.name,
      credits: course.credits,
      grade: expectedGrade,
      status: "graded",
      retakeOfCourseId: course.id,
    };

    if (planned) {
      updateActiveProfile((p) => ({
        ...p,
        semesters: p.semesters.map((s) =>
          s.id === planned.id
            ? { ...s, courses: [...s.courses, retakeCourse] }
            : s
        ),
      }));
    } else {
      const nextNum = activeProfile.semesters.length + 1;
      updateActiveProfile((p) => ({
        ...p,
        semesters: [
          ...p.semesters,
          {
            id: makeId("sem"),
            name: `Semester ${nextNum} (${c.transcript.statusPlanned})`,
            academicYear: "2026/2027",
            status: "planned",
            entryMode: "courses",
            courses: [retakeCourse],
          },
        ],
      }));
    }
    showSnackbar(
      c.notices.retakeAdded.replace("{name}", course.name || course.code || "Course"),
      "success"
    );
  };

  const handleCreateProfile = () => {
    const name = `${c.toolbar.newProfile} ${ws.profiles.length + 1}`;
    const np = createDefaultProfile(name);
    setWs((prev) => ({
      ...prev,
      activeProfileId: np.id,
      profiles: [...prev.profiles, np],
    }));
    showSnackbar(c.notices.profileCreated.replace("{name}", name), "success");
  };

  const handleDeleteProfile = () => {
    if (ws.profiles.length <= 1) return;
    const deletedName = activeProfile.name;
    const remaining = ws.profiles.filter((p) => p.id !== activeProfile.id);
    setWs((prev) => ({
      ...prev,
      activeProfileId: remaining[0].id,
      profiles: remaining,
    }));
    showSnackbar(c.notices.profileDeleted.replace("{name}", deletedName), "info");
  };

  const handleExportPdf = async () => {
    setExportingPdf(true);
    try {
      const pdfBlob = await generateAcademicSummaryPdf(
        activeProfile,
        locale === "id" ? "id" : "en"
      );
      downloadBlob(
        pdfBlob,
        `${activeProfile.name.toLowerCase().replace(/\s+/g, "-") || "gpa"}-summary.pdf`
      );
      trackToolUsed("gpa-ipk-simulator");
      showSnackbar(c.notices.exportedPdf, "success");
    } finally {
      setExportingPdf(false);
    }
  };

  const [incomingBackup, setIncomingBackup] = useState<File>();
  useToolFile("gpa-ipk-simulator", (file) => setIncomingBackup(file));

  async function importBackup(file: File) {
    try {
      setWs(parseGpaBackupJson(await file.text()));
      showSnackbar(c.notices.imported, "success");
    } catch {
      showSnackbar(c.notices.importError, "error");
    }
  }

  return (
    <div className={`workspace-page page-width ${styles.workspace}`}>
      <ToolHeader
        toolSlug="gpa-ipk-simulator"
        title={c.title}
        icon={<TrendingUp size={24} />}
      />

      {/* Top Toolbar */}
      <div className={styles.toolbar}>
        <SegmentedTabs
          value={mode}
          onChange={setMode}
          size="sm"
          ariaLabel={c.title}
          className={styles.modeTabs}
          options={[
            { value: "transcript", label: c.modes.transcript },
            { value: "target", label: c.modes.target },
            { value: "simulate", label: c.modes.simulate },
          ]}
        />

        <div className={styles.toolbarGroup}>
          <CustomSelect
            variant="compact"
            ariaLabel={c.toolbar.profileAria}
            value={activeProfile.id}
            onChange={(id) => setWs((prev) => ({ ...prev, activeProfileId: id }))}
            options={ws.profiles.map((p) => ({ value: p.id, label: p.name }))}
          />
          <ActionButton
            size="sm"
            variant="secondary"
            onClick={handleCreateProfile}
          >
            <Plus size={14} /> {c.toolbar.newProfile}
          </ActionButton>
          <ActionButton
            size="sm"
            variant="secondary"
            onClick={() => setSettingsOpen(true)}
          >
            <Settings size={14} /> {c.toolbar.settingsBackup}
          </ActionButton>
          <ActionButton
            size="sm"
            variant="primary"
            loading={exportingPdf}
            onClick={() => void handleExportPdf()}
          >
            <Download size={14} />
            {exportingPdf ? c.toolbar.exportingPdf : c.toolbar.exportPdf}
          </ActionButton>
        </div>
      </div>

      {/* Sample Data Onboarding Banner */}
      {showSampleBanner && (
        <Alert
          variant="info"
          onDismiss={() => setSampleDismissed(true)}
          dismissLabel={c.sample.dismiss}
          action={
            <div className={styles.toolbarGroup}>
              <ActionButton
                size="sm"
                variant="secondary"
                onClick={handleClearStartFresh}
              >
                {c.sample.clearStart}
              </ActionButton>
              <ActionButton
                size="sm"
                variant="primary"
                onClick={handleQuickEntry}
              >
                {c.sample.quickEntry}
              </ActionButton>
            </div>
          }
        >
          {c.sample.banner}
        </Alert>
      )}

      {/* Persistent Hero Bento Summary */}
      <GpaHeroBento
        profile={activeProfile}
        completedMetrics={completedMetrics}
        projectedMetrics={projectedMetrics}
        onUpdateTarget={handleUpdateTarget}
      />

      {/* Active Mode Content */}
      {mode === "transcript" ? (
        <SemesterListPanel
          profile={activeProfile}
          projectedMetrics={projectedMetrics}
          onUpdateSemester={(semId, next) =>
            updateActiveProfile((p) => ({
              ...p,
              semesters: p.semesters.map((s) => (s.id === semId ? next : s)),
            }))
          }
          onAddSemester={handleAddSemester}
          onDeleteSemester={handleDeleteSemester}
          onDeleteCourse={handleDeleteCourse}
        />
      ) : mode === "target" ? (
        <TargetPlannerPanel
          profile={activeProfile}
          completedMetrics={completedMetrics}
          onAddPlannedWithCourses={() => {
            handleAddSemester("planned");
            setMode("transcript");
          }}
          onApplyCombination={(semId, gradesByCourseId) => {
            const sem = activeProfile.semesters.find((s) => s.id === semId);
            updateActiveProfile((p) => ({
              ...p,
              semesters: p.semesters.map((s) =>
                s.id === semId
                  ? {
                      ...s,
                      courses: s.courses.map((crs) => ({
                        ...crs,
                        grade: gradesByCourseId[crs.id] ?? crs.grade,
                      })),
                    }
                  : s
              ),
            }));
            showSnackbar(
              c.target.combApplied.replace("{name}", sem?.name ?? "Semester"),
              "success"
            );
          }}
        />
      ) : (
        <SimulateRetakePanel
          profile={activeProfile}
          completedMetrics={completedMetrics}
          onUpdateScenarios={(scenarios) =>
            updateActiveProfile((p) => ({ ...p, scenarios }))
          }
          onAddRetakeToPlanned={handleAddRetakeToPlanned}
        />
      )}

      {/* Clean Accordion FAQ */}
      <ToolFaq
        title={c.faqTitle}
        className={styles.faqSection}
        items={c.faqs.map((faq) => ({
          question: faq.q,
          answer: faq.a,
        }))}
      />

      <ConfirmFileRestore file={incomingBackup} onClose={() => setIncomingBackup(undefined)} onRestore={(file) => void importBackup(file)} />
      <GradingBackupModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        profile={activeProfile}
        canDeleteProfile={ws.profiles.length > 1}
        onUpdateProfile={(patch) =>
          updateActiveProfile((p) => ({ ...p, ...patch }))
        }
        onDeleteProfile={handleDeleteProfile}
        onExportJson={() => {
          downloadBlob(
            new Blob([exportGpaJson(ws)], { type: "application/json" }),
            "ramupod-gpa-backup.json"
          );
          showSnackbar(c.notices.exportedJson, "success");
        }}
        onExportCsv={() => {
          downloadBlob(
            new Blob([exportProfileCoursesCsv(activeProfile)], {
              type: "text/csv;charset=utf-8",
            }),
            `${activeProfile.name.toLowerCase().replace(/\s+/g, "-") || "gpa"}-courses.csv`
          );
          showSnackbar(c.notices.exportedCsv, "success");
        }}
        onImportJson={(file) => void importBackup(file)}
        onResetAll={() => {
          clearLocalGpaWorkspace();
          setWs(createInitialGpaWorkspace());
          setSampleDismissed(false);
          showSnackbar(c.notices.resetDone, "info");
        }}
      />

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
