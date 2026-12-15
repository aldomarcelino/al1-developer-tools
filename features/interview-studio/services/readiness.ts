import { COMPETENCIES } from "../constants";
import type { CompetencyId, InterviewProject, InterviewLanguage } from "../types";

export interface ReadinessBreakdown {
  overallPercent: number;
  answersPercent: number;
  mockPercent: number;
  researchPercent: number;
  storiesPercent: number;
  checklistPercent: number;
  answersCount: number;
  practicedQuestionsCount: number;
  mockCount: number;
  coveredCompetencies: CompetencyId[];
  missingCompetencies: CompetencyId[];
  recommendations: string[];
}

export function computeReadiness(
  project: InterviewProject,
  language: InterviewLanguage
): ReadinessBreakdown {
  const answersCount = Object.values(project.answers).filter((a) =>
    Object.values(a.sections).some((v) => v.trim().length > 0)
  ).length;
  const practicedQuestionsCount = Object.values(project.questionProgress).filter(
    (p) => p.practiceCount > 0 || p.status === "practiced" || p.status === "confident"
  ).length;
  const mockCount = project.mockSessions.filter((s) => s.completedAt !== null).length;

  const researchFields = [
    project.research.products,
    project.research.mission,
    project.research.roleResponsibilities,
    project.research.whyInterest,
    project.research.whyContribution,
  ];
  const filledResearch = researchFields.filter((f) => f.trim().length > 0).length;
  const shortlistedInterviewerQ = project.interviewerQuestions.filter(
    (q) => q.shortlisted || q.bookmarked
  ).length;

  const coveredSet = new Set<CompetencyId>();
  for (const story of project.stories) {
    for (const c of story.competencies) coveredSet.add(c);
  }
  const coveredCompetencies = COMPETENCIES.filter((c) => coveredSet.has(c));
  const missingCompetencies = COMPETENCIES.filter((c) => !coveredSet.has(c));

  const checklistTotal = Math.max(1, project.checklist.length);
  const checklistDone = project.checklist.filter((c) => c.done).length;

  const answersPercent = Math.min(100, Math.round((answersCount / 5) * 100));
  const mockPercent = Math.min(100, Math.round((mockCount / 2) * 100));
  const researchPercent = Math.min(
    100,
    Math.round(((filledResearch + (shortlistedInterviewerQ >= 2 ? 1 : 0)) / 6) * 100)
  );
  const storiesPercent = Math.min(
    100,
    Math.round((Math.min(coveredCompetencies.length, 5) / 5) * 100)
  );
  const checklistPercent = Math.round((checklistDone / checklistTotal) * 100);

  const w = project.readinessWeights;
  const weightSum = Math.max(
    1,
    w.answers + w.mock + w.research + w.stories + w.checklist
  );
  const overallPercent = Math.round(
    (answersPercent * w.answers +
      mockPercent * w.mock +
      researchPercent * w.research +
      storiesPercent * w.stories +
      checklistPercent * w.checklist) /
      weightSum
  );

  const recommendations: string[] = [];
  const isId = language === "id";
  if (answersCount < 3) {
    recommendations.push(
      isId
        ? `Siapkan minimal ${3 - answersCount} draf jawaban inti di Answer Workshop.`
        : `Prepare ${3 - answersCount} more core answers in the Answer Workshop.`
    );
  }
  if (coveredCompetencies.length < 3) {
    recommendations.push(
      isId
        ? "Tambahkan cerita pengalaman di Story Bank untuk memperluas cakupan kompetensi."
        : "Add personal stories in the Story Bank to cover key competencies."
    );
  }
  if (filledResearch < 3) {
    recommendations.push(
      isId
        ? "Lengkapi riset perusahaan dan alasan melamar di tab Company Research."
        : "Complete company overview and why-this-company notes in Company Research."
    );
  }
  if (mockCount < 1) {
    recommendations.push(
      isId
        ? "Jalankan satu sesi simulasi Mock Interview untuk menguji ketepatan waktu."
        : "Complete at least one timed Mock Interview session."
    );
  }
  if (checklistPercent < 100) {
    recommendations.push(
      isId
        ? "Selesaikan item persiapan di Interview Day Checklist."
        : "Finish remaining items in your Interview Day Checklist."
    );
  }

  return {
    overallPercent,
    answersPercent,
    mockPercent,
    researchPercent,
    storiesPercent,
    checklistPercent,
    answersCount,
    practicedQuestionsCount,
    mockCount,
    coveredCompetencies,
    missingCompetencies,
    recommendations,
  };
}
