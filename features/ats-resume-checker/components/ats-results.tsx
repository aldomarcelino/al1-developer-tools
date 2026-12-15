"use client";

import {
  useDeferredValue,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import {
  ArrowRight,
  BriefcaseBusiness,
  CheckCircle2,
  CircleHelp,
  ClipboardCheck,
  Copy,
  Download,
  FileSearch,
  FileText,
  GitCompareArrows,
  ListChecks,
  Pencil,
  Printer,
  RefreshCw,
  ScanSearch,
  Search,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import { Accordion } from "@/components/ui/accordion";
import { ActionButton } from "@/components/ui/action-button";
import { ActionMenu } from "@/components/ui/action-menu";
import { Alert } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { StatTile } from "@/components/ui/stat-tile";
import { PdfPagePreview } from "@/components/ui/pdf-page-preview";
import { TextField } from "@/components/ui/text-field";
import type { SnackbarMessage } from "@/hooks/use-snackbar";
import { useI18n } from "@/lib/i18n/context";
import { formatMessage } from "@/lib/i18n/format-message";
import { formatChecklistText, generateAnalysisPdfReport } from "../lib/reports";
import type {
  DiagnosticFinding,
  ResumeAnalysisResult,
  ResumeComparisonResult,
} from "../lib/types";
import styles from "../styles.module.css";

type ResultTab = "overview" | "ats" | "job_match" | "quality" | "extracted";

const severityOrder = { unavailable: 0, high: 1, medium: 2, low: 3, pass: 4 };
const PREVIEW_BATCH = 160;

function downloadFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function ResultPanel({
  title,
  icon: Icon,
  tone,
  description,
  actions,
  progress,
  children,
}: {
  title: string;
  icon: LucideIcon;
  tone: "orange" | "lime" | "lilac" | "mint" | "neutral";
  description?: ReactNode;
  actions?: ReactNode;
  progress?: ReactNode;
  children: ReactNode;
}) {
  const headingId = useId();

  return (
    <section
      className={styles.resultSection}
      data-tone={tone}
      aria-labelledby={headingId}
    >
      <header className={styles.resultSectionHeader}>
        <div className={styles.rowBetween}>
          <div className={styles.detailHeading}>
            <span className={styles.metricIcon}>
              <Icon size={19} aria-hidden="true" />
            </span>
            <div>
              <h2 className={styles.panelTitle} id={headingId}>
                {title}
              </h2>
              {description && <p>{description}</p>}
            </div>
          </div>
          {actions}
        </div>
        {progress}
      </header>
      <div className={styles.resultSectionBody}>{children}</div>
    </section>
  );
}

interface AtsResultsProps {
  result: ResumeAnalysisResult;
  file: File | null;
  comparison: ResumeComparisonResult | null;
  headingRef: RefObject<HTMLHeadingElement | null>;
  addressed: ReadonlySet<string>;
  onToggleAddressed: (id: string) => void;
  onEdit: (focusJob?: boolean) => void;
  onCompare: () => void;
  onReset: () => void;
  notify: (message: string, variant?: SnackbarMessage["variant"]) => void;
}

export function AtsResults({
  result,
  file,
  comparison,
  headingRef,
  addressed,
  onToggleAddressed,
  onEdit,
  onCompare,
  onReset,
  notify,
}: AtsResultsProps) {
  const { locale, t } = useI18n();
  const copy = t.atsResumeChecker;
  const id = locale === "id";
  const [tab, setTab] = useState<ResultTab>("overview");
  const [exporting, setExporting] = useState(false);
  const tabPanel = useRef<HTMLDivElement>(null);
  const findings = useMemo(
    () =>
      result.findings.toSorted(
        (a, b) => severityOrder[a.severity] - severityOrder[b.severity]
      ),
    [result]
  );
  const issues = findings.filter((finding) => finding.severity !== "pass");
  const passed = findings.filter((finding) => finding.severity === "pass");
  const actionable = issues.filter((finding) => finding.severity !== "unavailable");
  const completed = actionable.filter((finding) => addressed.has(finding.id)).length;
  const remaining = actionable.length - completed;
  const band = copy.bands[result.atsBand];
  const job = result.jobMatch;
  const unreadable = result.parsed.extractionStatus === "scanned_or_empty";
  const severityLabels = {
    unavailable: copy.unavailable,
    high: copy.highImpact,
    medium: copy.recommended,
    low: copy.optional,
    pass: copy.passed,
  };

  async function copyText(value: string, message: string) {
    try {
      await navigator.clipboard.writeText(value);
      notify(message);
    } catch {
      notify(copy.copyFailed, "error");
    }
  }

  async function exportPdf() {
    if (exporting) return;
    setExporting(true);
    try {
      const blob = await generateAnalysisPdfReport(result, locale, comparison);
      downloadFile(blob, `ramupod-ats-report-${result.analyzedAt.slice(0, 10)}.pdf`);
      notify(copy.reportDownloaded);
    } catch {
      notify(copy.exportFailed, "error");
    } finally {
      setExporting(false);
    }
  }

  function findingCard(finding: DiagnosticFinding) {
    const done = addressed.has(finding.id);
    const title = id ? finding.titleId : finding.title;
    return (
      <article key={finding.id} className={styles.finding} data-addressed={done}>
        <div className={styles.rowBetween}>
          <h3>{title}</h3>
          <span className={styles.chip} data-severity={finding.severity}>
            {severityLabels[finding.severity]}
          </span>
        </div>
        <p>{id ? finding.explanationId : finding.explanation}</p>
        {finding.severity !== "pass" && (
          <p className={styles.recommendation}>
            <strong>{copy.recommendedFix}</strong>{" "}
            {id ? finding.recommendationId : finding.recommendation}
          </p>
        )}
        {finding.evidence && (
          <Accordion variant="inline" title={copy.viewEvidence}>
            <p>{finding.evidence}</p>
          </Accordion>
        )}
        {finding.severity !== "pass" && finding.severity !== "unavailable" && (
          <label className={styles.checkRow}>
            <Checkbox
              checked={done}
              aria-label={formatMessage(copy.markFinding, { title })}
              onChange={() => onToggleAddressed(finding.id)}
            />
            {done ? copy.addressed : copy.markAddressed}
          </label>
        )}
      </article>
    );
  }

  return (
    <section className={styles.results} aria-labelledby="ats-results-heading">
      <header className={styles.resultHeader}>
        <div>
          <h1 id="ats-results-heading" ref={headingRef} tabIndex={-1}>
            {copy.resultsTitle}
          </h1>
          {!comparison && (
            <p className={styles.resultFile}>
              <FileText size={15} aria-hidden="true" />
              {result.fileName}
            </p>
          )}
        </div>
        <div className={`${styles.row} ${styles.noPrint}`}>
          <ActionButton size="sm" onClick={() => onEdit()}>
            <Pencil size={15} aria-hidden="true" />
            {copy.editInputs}
          </ActionButton>
          <ActionButton size="sm" variant="primary" onClick={onCompare}>
            <GitCompareArrows size={16} aria-hidden="true" />
            {comparison ? copy.compareAnotherRevision : copy.compareRevised}
          </ActionButton>
          <ActionMenu
            label={exporting ? copy.exporting : copy.reportActions}
            icon={<Download size={15} aria-hidden="true" />}
            loading={exporting}
            items={[
              {
                id: "pdf",
                icon: <Download size={15} aria-hidden="true" />,
                label: copy.pdfReport,
                onSelect: exportPdf,
              },
              {
                id: "checklist",
                icon: <Copy size={15} aria-hidden="true" />,
                label: copy.copyChecklist,
                onSelect: () =>
                  void copyText(
                    formatChecklistText(result, locale, addressed),
                    copy.checklistCopied
                  ),
              },
              {
                id: "print",
                icon: <Printer size={15} aria-hidden="true" />,
                label: copy.print,
                onSelect: () => requestAnimationFrame(() => window.print()),
              },
              {
                id: "reset",
                icon: <RefreshCw size={15} aria-hidden="true" />,
                label: copy.newCheck,
                onSelect: onReset,
              },
            ]}
          />
        </div>
      </header>

      {comparison ? (
        <ComparisonPanel
          comparison={comparison}
          onReview={() => {
            setTab("overview");
            requestAnimationFrame(() => tabPanel.current?.focus());
          }}
        />
      ) : (
        <div className={styles.summaryGrid}>
          <section
            className={`${styles.panel} ${styles.scoreCard}`}
            aria-labelledby="ats-summary-score"
          >
            <h2 className={styles.metricLabel} id="ats-summary-score">
              <span className={styles.metricIcon}>
                <ScanSearch size={19} aria-hidden="true" />
              </span>
              {copy.atsCompatibility}
            </h2>
            <div className={styles.scoreValue}>
              <strong>{result.atsScore ?? "-"}</strong>
              {result.atsScore !== null && <span>/100</span>}
            </div>
            {result.atsScore !== null && (
              <progress
                className={styles.overallProgress}
                value={result.atsScore}
                max={100}
                aria-label={copy.atsCompatibility}
              />
            )}
            <strong className={styles.bandLabel}>{band.label}</strong>
            <p>{band.summary}</p>
            <span className={styles.coverage}>
              {formatMessage(copy.checkCoverage, { count: result.coveragePercent })}
            </span>
          </section>
          <section
            className={`${styles.panel} ${styles.matchCard}`}
            aria-labelledby="ats-summary-match"
          >
            <h2 className={styles.metricLabel} id="ats-summary-match">
              <span className={styles.metricIcon}>
                <BriefcaseBusiness size={19} aria-hidden="true" />
              </span>
              {copy.jobMatch}
            </h2>
            {job?.available ? (
              <>
                <div className={styles.matchSummary}>
                  <div className={styles.matchValue}>
                    <strong>{job.overallMatchScore ?? "-"}</strong>
                    {job.overallMatchScore !== null && <span>%</span>}
                  </div>
                  <p>
                    {formatMessage(copy.jobMatchSummary, {
                      matched: job.matched.length,
                      total: job.totalRequirements,
                    })}
                  </p>
                </div>
                <ActionButton
                  className={`${styles.matchAction} ${styles.noPrint}`}
                  size="sm"
                  onClick={() => {
                    setTab("job_match");
                    requestAnimationFrame(() => tabPanel.current?.focus());
                  }}
                >
                  {copy.viewJobMatch}
                </ActionButton>
              </>
            ) : (
              <>
                <p>
                  {unreadable
                    ? copy.jobMatchNeedsReadableText
                    : job
                      ? id
                        ? job.reasonIfUnavailableId
                        : job.reasonIfUnavailable
                      : copy.jobInputHelp}
                </p>
                <ActionButton
                  className={`${styles.matchAction} ${styles.noPrint}`}
                  size="sm"
                  onClick={() => onEdit(!unreadable)}
                >
                  {unreadable
                    ? copy.editInputs
                    : job
                      ? copy.editJobDescription
                      : copy.addJobDescription}
                </ActionButton>
              </>
            )}
          </section>
        </div>
      )}

      <div className={`${styles.tabScroll} ${styles.noPrint}`}>
        <SegmentedTabs<ResultTab>
          value={tab}
          onChange={setTab}
          options={[
            { value: "overview", label: copy.overview },
            { value: "ats", label: copy.atsCompatibility },
            { value: "job_match", label: copy.jobMatch },
            { value: "quality", label: copy.resumeQuality },
            { value: "extracted", label: copy.extractedTextLabel },
          ]}
          ariaLabel={copy.resultsTitle}
          idPrefix="ats-results"
        />
      </div>
      <div
        id={`ats-results-panel-${tab}`}
        role="tabpanel"
        aria-labelledby={`ats-results-tab-${tab}`}
        tabIndex={0}
        ref={tabPanel}
        className={styles.tabPanel}
      >
        {tab === "overview" && (
          <ResultPanel
            title={copy.prioritizedFindingsChecklist}
            icon={ClipboardCheck}
            tone="orange"
            actions={
              <span role="status" className={styles.checklistCount}>
                {formatMessage(copy.remainingActions, { count: remaining })}
              </span>
            }
            progress={
              actionable.length > 0 && (
                <progress
                  className={styles.overallProgress}
                  value={completed}
                  max={actionable.length}
                  aria-label={copy.improvementChecklist}
                />
              )
            }
          >
            <div className={styles.checklistBody}>
              {issues.length ? (
                issues.map(findingCard)
              ) : (
                <Alert variant="success">{copy.noIssues}</Alert>
              )}
              {passed.length > 0 && (
                <Accordion
                  title={formatMessage(copy.passedChecks, { count: passed.length })}
                  className={styles.passedChecks}
                >
                  <div className={styles.stack}>{passed.map(findingCard)}</div>
                </Accordion>
              )}
            </div>
          </ResultPanel>
        )}

        {tab === "ats" && (
          <ResultPanel
            title={copy.scoreBreakdown}
            icon={ScanSearch}
            tone="lime"
            description={copy.scoreExplanation}
          >
            <div className={styles.detailGrid}>
              {result.categoryBreakdowns.map((category) => (
                <article
                  className={`${styles.finding} ${styles.categoryCard}`}
                  key={category.id}
                >
                  <div className={styles.rowBetween}>
                    <h3>{id ? category.labelId : category.label}</h3>
                    <span className={styles.chip}>
                      {category.score === null ? copy.nA : `${category.score}/100`}
                    </span>
                  </div>
                  {category.score !== null && (
                    <progress
                      className={styles.progress}
                      max={100}
                      value={category.score}
                      aria-label={id ? category.labelId : category.label}
                    />
                  )}
                  <p>{id ? category.explanationId : category.explanation}</p>
                  <span className={styles.detailNote}>
                    {formatMessage(copy.categoryWeight, {
                      count: Math.round(category.weight * 100),
                    })}
                  </span>
                </article>
              ))}
            </div>
          </ResultPanel>
        )}

        {tab === "job_match" && (
          <ResultPanel
            title={copy.jobDescriptionRequirementMatch}
            icon={BriefcaseBusiness}
            tone="lilac"
            description={
              job?.available &&
              [job.targetTitle, job.companyName].filter(Boolean).join(" · ")
            }
            actions={
              <ActionButton
                size="sm"
                className={`${styles.detailAction} ${styles.noPrint}`}
                onClick={() => onEdit(!unreadable)}
              >
                <Pencil size={14} aria-hidden="true" />
                {unreadable
                  ? copy.editInputs
                  : job
                    ? copy.editJobDescription
                    : copy.addJobDescription}
              </ActionButton>
            }
          >
            {!job?.available ? (
              <Alert size="sm">
                {unreadable
                  ? copy.jobMatchNeedsReadableText
                  : job
                    ? id
                      ? job.reasonIfUnavailableId
                      : job.reasonIfUnavailable
                    : copy.jobInputHelp}
              </Alert>
            ) : (
              <>
                {(job.requiredCoverage !== null || job.preferredCoverage !== null) && (
                  <div className={styles.detailMetrics}>
                    {job.requiredCoverage !== null && (
                      <StatTile
                        label={copy.requiredCoverage}
                        value={
                          <span className={styles.detailValue}>
                            {job.requiredCoverage}%
                          </span>
                        }
                        tone="mint"
                      />
                    )}
                    {job.preferredCoverage !== null && (
                      <StatTile
                        label={copy.preferredCoverage}
                        value={
                          <span className={styles.detailValue}>
                            {job.preferredCoverage}%
                          </span>
                        }
                        tone="lilac"
                      />
                    )}
                  </div>
                )}
                <div className={styles.requirementGroups}>
                  {(
                    [
                      [copy.notFoundInYourResume, job.missing, "medium", TriangleAlert],
                      [copy.matchedInYourResume, job.matched, "pass", CheckCircle2],
                      [
                        copy.requiresManualVerification,
                        job.unverified,
                        "unavailable",
                        CircleHelp,
                      ],
                    ] as const
                  ).map(
                    ([label, items, severity, Icon]) =>
                      items.length > 0 && (
                        <section
                          className={styles.requirementGroup}
                          data-severity={severity}
                          key={label}
                        >
                          <div className={styles.rowBetween}>
                            <h3>
                              <span className={styles.requirementIcon}>
                                <Icon size={15} aria-hidden="true" />
                              </span>
                              {label} ({items.length})
                            </h3>
                            {severity === "medium" && (
                              <ActionButton
                                size="sm"
                                className={styles.noPrint}
                                onClick={() =>
                                  void copyText(
                                    items
                                      .map((item) => item.requirement.canonical)
                                      .join(", "),
                                    copy.missingKeywordsCopied
                                  )
                                }
                              >
                                <Copy size={14} aria-hidden="true" />
                                {copy.copyMissingKeywords}
                              </ActionButton>
                            )}
                          </div>
                          <ul className={styles.chips}>
                            {items.map((item) => (
                              <li
                                key={item.requirement.id}
                                className={styles.chip}
                                data-severity={severity}
                              >
                                {item.requirement.canonical}
                              </li>
                            ))}
                          </ul>
                        </section>
                      )
                  )}
                </div>
              </>
            )}
          </ResultPanel>
        )}

        {tab === "quality" && (
          <ResultPanel
            title={copy.resumeQuality}
            icon={ListChecks}
            tone="mint"
            description={copy.qualityDescription}
          >
            {result.qualityInsights.totalBullets > 0 ? (
              <div className={styles.detailMetrics}>
                <StatTile
                  label={copy.quantifiedAchievements}
                  value={
                    <span className={styles.detailValue}>
                      {result.qualityInsights.quantifiedCount}/
                      {result.qualityInsights.totalBullets}
                    </span>
                  }
                  tone="mint"
                />
                <StatTile
                  label={copy.overlyLongBullets35Words}
                  value={
                    <span className={styles.detailValue}>
                      {result.qualityInsights.longBulletsCount}
                    </span>
                  }
                  tone="orange"
                />
              </div>
            ) : (
              <Alert size="sm">{copy.noBulletsDetected}</Alert>
            )}
            {result.qualityInsights.weakBulletExamples.length > 0 && (
              <div className={styles.stack}>
                <h3 className={styles.detailSubheading}>
                  {copy.opportunitiesToStrengthenPhrasing}
                </h3>
                {result.qualityInsights.weakBulletExamples.map((example, index) => (
                  <dl key={index} className={styles.rewriteExample}>
                    <div>
                      <dt>{copy.original}</dt>
                      <dd>{example.original}</dd>
                    </div>
                    <div>
                      <dt>{copy.suggestedStructure}</dt>
                      <dd>{id ? example.suggestionId : example.suggestion}</dd>
                    </div>
                  </dl>
                ))}
              </div>
            )}
          </ResultPanel>
        )}

        {tab === "extracted" && (
          <ExtractedText
            result={result}
            file={file}
            onCopy={() => void copyText(result.parsed.rawText, copy.textCopied)}
          />
        )}
      </div>
    </section>
  );
}

function ComparisonPanel({
  comparison,
  onReview,
}: {
  comparison: ResumeComparisonResult;
  onReview: () => void;
}) {
  const { locale, t } = useI18n();
  const copy = t.atsResumeChecker;
  const hasJobScores =
    comparison.previousMatchScore !== null || comparison.updatedMatchScore !== null;
  const jobDelta =
    comparison.previousMatchScore !== null && comparison.updatedMatchScore !== null
      ? comparison.updatedMatchScore - comparison.previousMatchScore
      : null;
  const signedNumber = new Intl.NumberFormat(locale, { signDisplay: "exceptZero" });

  return (
    <ResultPanel
      title={copy.resumeComparisonSummary}
      icon={GitCompareArrows}
      tone="lilac"
      actions={
        <ActionButton
          className={`${styles.detailAction} ${styles.noPrint}`}
          size="sm"
          onClick={onReview}
        >
          <ClipboardCheck size={15} aria-hidden="true" />
          {copy.reviewRevisedChecklist}
        </ActionButton>
      }
    >
      <div className={styles.comparisonVersions}>
        {(
          [
            [
              copy.beforeRevision,
              comparison.previousFileName,
              comparison.previousScore,
              comparison.previousMatchScore,
            ],
            [
              copy.afterRevision,
              comparison.updatedFileName,
              comparison.updatedScore,
              comparison.updatedMatchScore,
            ],
          ] as const
        ).map(([label, name, score, jobScore], index) => (
          <section
            key={label}
            className={styles.versionCard}
            data-version={index === 0 ? "before" : "after"}
            aria-label={label}
          >
            <h3>{label}</h3>
            <p>
              <FileText size={15} aria-hidden="true" />
              {name}
            </p>
            <div className={styles.versionScores}>
              <StatTile
                label={copy.atsCompatibility}
                value={
                  <span className={styles.detailValue}>
                    {score === null ? copy.nA : `${score}/100`}
                  </span>
                }
                tone="lime"
              />
              {hasJobScores && (
                <StatTile
                  label={copy.jobMatch}
                  value={
                    <span className={styles.detailValue}>
                      {jobScore === null ? copy.nA : `${jobScore}%`}
                    </span>
                  }
                  tone="lilac"
                />
              )}
            </div>
          </section>
        ))}
        <span className={styles.versionArrow} aria-hidden="true">
          <ArrowRight size={18} />
        </span>
      </div>

      {(comparison.scoreDelta !== null || jobDelta !== null) && (
        <div className={styles.row}>
          {(
            [
              [
                Math.abs(comparison.scoreDelta ?? 0) === 1
                  ? copy.atsScoreChangeSingle
                  : copy.atsScoreChange,
                comparison.scoreDelta,
              ],
              [
                Math.abs(jobDelta ?? 0) === 1
                  ? copy.jobScoreChangeSingle
                  : copy.jobScoreChange,
                jobDelta,
              ],
            ] as const
          ).map(
            ([label, delta]) =>
              delta !== null && (
                <span
                  key={label}
                  className={styles.scoreChange}
                  data-direction={delta === 0 ? "even" : delta > 0 ? "up" : "down"}
                >
                  {formatMessage(label, { points: signedNumber.format(delta) })}
                </span>
              )
          )}
        </div>
      )}

      {!comparison.canCompareFindings ? (
        <Alert variant="warning" size="sm">
          {copy.comparisonNeedsReadableText}
        </Alert>
      ) : (
        <>
          {comparison.differentFormats && (
            <Alert size="sm">{copy.comparisonFormatChanged}</Alert>
          )}
          <div className={styles.comparisonFindings}>
            {(
              [
                [
                  copy.resolvedFindings,
                  comparison.resolvedFindings,
                  "fixed",
                  copy.noResolvedFindings,
                ],
                [
                  copy.remainingFindings,
                  comparison.remainingFindings,
                  "remaining",
                  copy.noRemainingFindings,
                ],
                [copy.newFindings, comparison.newFindings, "new", copy.noNewFindings],
                [
                  copy.requiresManualVerification,
                  comparison.unverifiedFindings,
                  "unverified",
                  "",
                ],
              ] as const
            ).map(
              ([label, findings, status, empty]) =>
                (status !== "unverified" || findings.length > 0) && (
                  <section
                    key={status}
                    className={styles.comparisonFindingGroup}
                    data-status={status}
                  >
                    <div className={styles.rowBetween}>
                      <h3>{label}</h3>
                      <span className={styles.chip}>{findings.length}</span>
                    </div>
                    {findings.length ? (
                      <ul>
                        {findings
                          .toSorted(
                            (a, b) =>
                              severityOrder[a.severity] - severityOrder[b.severity]
                          )
                          .map((finding) => (
                            <li key={finding.id}>
                              <strong>
                                {locale === "id" ? finding.titleId : finding.title}
                              </strong>
                              {(status === "remaining" || status === "new") && (
                                <p>
                                  {locale === "id"
                                    ? finding.recommendationId
                                    : finding.recommendation}
                                </p>
                              )}
                            </li>
                          ))}
                      </ul>
                    ) : (
                      <p>{empty}</p>
                    )}
                  </section>
                )
            )}
          </div>
        </>
      )}
    </ResultPanel>
  );
}

function ExtractedText({
  result,
  file,
  onCopy,
}: {
  result: ResumeAnalysisResult;
  file: File | null;
  onCopy: () => void;
}) {
  const { t } = useI18n();
  const copy = t.atsResumeChecker;
  const [search, setSearch] = useState("");
  const [highlight, setHighlight] = useState(true);
  const [original, setOriginal] = useState(false);
  const [limit, setLimit] = useState(PREVIEW_BATCH);
  const query = useDeferredValue(search.trim().toLowerCase());
  const rawText = result.parsed.rawText;
  const headings = useMemo(
    () =>
      new Set(
        result.extracted.sections.map((section) => section.heading.trim().toLowerCase())
      ),
    [result]
  );
  const terms = useMemo(
    () =>
      result.jobMatch?.matched.flatMap((item) =>
        item.matchedTokens.map((term) => term.toLowerCase())
      ) ?? [],
    [result]
  );
  const lines = useMemo(
    () => (rawText ? rawText.split("\n").map((line, index) => ({ line, index })) : []),
    [rawText]
  );
  const matches = useMemo(
    () =>
      query ? lines.filter(({ line }) => line.toLowerCase().includes(query)) : lines,
    [lines, query]
  );
  const hasPdf = file !== null && result.sourceType === "pdf";

  const viewer = original ? "pdf" : "text";

  return (
    <ResultPanel
      title={copy.extractedTextLabel}
      icon={FileSearch}
      tone="neutral"
      description={copy.thisIsRamupodsExtractedText}
      actions={
        rawText && (
          <div className={`${styles.row} ${styles.noPrint}`}>
            <ActionButton size="sm" onClick={onCopy}>
              <Copy size={14} aria-hidden="true" />
              {copy.copy}
            </ActionButton>
            <ActionButton
              size="sm"
              onClick={() =>
                downloadFile(
                  new Blob([rawText], { type: "text/plain;charset=utf-8" }),
                  `extracted-${result.fileName.replace(/\.[^.]+$/, "")}.txt`
                )
              }
            >
              <Download size={14} aria-hidden="true" />
              .TXT
            </ActionButton>
          </div>
        )
      }
    >
      {hasPdf && (
        <SegmentedTabs<"text" | "pdf">
          className={styles.noPrint}
          value={viewer}
          onChange={(view) => setOriginal(view === "pdf")}
          options={[
            { value: "text", label: copy.extractedTextLabel },
            { value: "pdf", label: copy.pdfTab },
          ]}
          ariaLabel={copy.documentView}
          idPrefix="ats-document-view"
        />
      )}
      <div
        className={styles.documentView}
        id={hasPdf ? `ats-document-view-panel-${viewer}` : undefined}
        role={hasPdf ? "tabpanel" : undefined}
        aria-labelledby={hasPdf ? `ats-document-view-tab-${viewer}` : undefined}
      >
        {original && hasPdf ? (
          <div className={styles.pdfStage}>
            <PdfPagePreview
              pdf={file}
              label={copy.originalPdfPreview}
              className={styles.pdfPreview}
              copy={copy.pdfPreview}
            />
          </div>
        ) : rawText ? (
          <div className={styles.textStage}>
            <div className={`${styles.textToolbar} ${styles.noPrint}`}>
              <div className={styles.textSearch}>
                <Search size={16} aria-hidden="true" />
                <TextField
                  type="search"
                  name="searchExtractedText"
                  aria-label={copy.searchExtractedText}
                  placeholder={copy.searchExtractedText}
                  value={search}
                  standalone
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setLimit(PREVIEW_BATCH);
                  }}
                />
              </div>
              <label className={styles.checkRow}>
                <Checkbox
                  checked={highlight}
                  onChange={(event) => setHighlight(event.target.checked)}
                />
                {copy.highlightText}
              </label>
            </div>
            {(query || (highlight && (headings.size > 0 || terms.length > 0))) && (
              <div className={styles.previewMeta}>
                {highlight && (
                  <div className={styles.row}>
                    {headings.size > 0 && (
                      <span className={styles.legendLabel} data-highlight="section">
                        {copy.sectionHeadings}
                      </span>
                    )}
                    {terms.length > 0 && (
                      <span className={styles.legendLabel} data-highlight="keyword">
                        {copy.matchedKeywords}
                      </span>
                    )}
                  </div>
                )}
                {query && (
                  <p role="status">
                    {formatMessage(copy.matchingLines, { count: matches.length })}
                  </p>
                )}
              </div>
            )}
            {matches.length ? (
              <div
                className={styles.preview}
                role="region"
                aria-label={copy.extractedTextLabel}
                tabIndex={0}
              >
                {matches.slice(0, limit).map(({ line, index }) => {
                  const lower = line.toLowerCase();
                  const kind =
                    highlight &&
                    (headings.has(lower.trim())
                      ? "section"
                      : terms.some((term) => lower.includes(term))
                        ? "keyword"
                        : undefined);
                  return (
                    <div className={styles.previewLine} key={index}>
                      <span aria-hidden="true">{index + 1}</span>
                      <span data-highlight={kind || undefined}>{line || " "}</span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className={styles.previewEmpty}>
                <Alert size="sm">{copy.noSearchMatches}</Alert>
              </div>
            )}
            {matches.length > limit && (
              <div className={`${styles.previewFooter} ${styles.noPrint}`}>
                <ActionButton
                  size="sm"
                  onClick={() => setLimit((current) => current + PREVIEW_BATCH)}
                >
                  {copy.showMoreLines}
                </ActionButton>
              </div>
            )}
          </div>
        ) : (
          <Alert variant="warning">{copy.noExtractedText}</Alert>
        )}
      </div>
    </ResultPanel>
  );
}
