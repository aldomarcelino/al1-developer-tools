"use client";

import { useToolFile } from "@/hooks/use-tool-file";
import { useRef, useState, type FormEvent, type RefObject } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  BriefcaseBusiness,
  ClipboardCheck,
  ClipboardList,
  FileText,
  Files,
  GitCompareArrows,
  Lock,
  ScanSearch,
  BookOpenText,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { ToolFaq } from "@/components/cummon/tool-faq";
import { Accordion } from "@/components/ui/accordion";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DropArea } from "@/components/ui/drop-area";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { StatTile } from "@/components/ui/stat-tile";
import { TextAreaField, TextField } from "@/components/ui/text-field";
import { useSnackbar } from "@/hooks/use-snackbar";
import { formatBytes } from "@/lib/format/file-size";
import { useI18n } from "@/lib/i18n/context";
import { analyzeResume, compareAnalyses } from "../lib/engine";
import { resumeExamples } from "../lib/examples";
import {
  MAX_RESUME_FILE_SIZE,
  parseDocxArrayBuffer,
  parsePdfArrayBuffer,
  parsePlainText,
  validateResumeFile,
} from "../lib/parsers";
import type { ParsedResume, ResumeAnalysisResult } from "../lib/types";
import { AtsResults } from "./ats-results";
import styles from "../styles.module.css";

type InputMode = "file" | "paste";
type FormMode = "new" | "edit" | "compare";
type ScanInput = {
  mode: InputMode;
  file: File | null;
  text: string;
  jobDescription: string;
  targetTitle: string;
  companyName: string;
};

const EMPTY_INPUT: ScanInput = {
  mode: "file",
  file: null,
  text: "",
  jobDescription: "",
  targetTitle: "",
  companyName: "",
};
const RESUME_ACCEPT =
  ".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain";

async function readResume(input: ScanInput, pastedName: string): Promise<ParsedResume> {
  if (input.mode === "paste") return parsePlainText(input.text, pastedName);
  const file = input.file;
  if (!file) throw new Error("Resume file is missing");
  const { sourceType } = validateResumeFile(file);
  if (sourceType === "txt")
    return parsePlainText(await file.text(), file.name, file.size, "txt");
  const bytes = new Uint8Array(await file.arrayBuffer());
  return sourceType === "docx"
    ? parseDocxArrayBuffer(bytes, file.name, file.size)
    : parsePdfArrayBuffer(bytes, file.name, file.size);
}

export function AtsWorkspace() {
  const { locale, t } = useI18n();
  const copy = t.atsResumeChecker;
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();
  const [input, setInput] = useState<ScanInput>(EMPTY_INPUT);
  const [jobOpen, setJobOpen] = useState(false);
  const [formMode, setFormMode] = useState<FormMode | null>("new");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const [scan, setScan] = useState<{
    input: ScanInput;
    result: ResumeAnalysisResult;
    comparison: ReturnType<typeof compareAnalyses> | null;
  } | null>(null);
  const [addressed, setAddressed] = useState<ReadonlySet<string>>(() => new Set());
  const formHeading = useRef<HTMLHeadingElement>(null);
  const compareHeading = useRef<HTMLHeadingElement>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const filePicker = useRef<HTMLInputElement>(null);
  const resumeField = useRef<HTMLTextAreaElement>(null);
  const jobField = useRef<HTMLTextAreaElement>(null);
  const errorRegion = useRef<HTMLDivElement>(null);

  const focusNext = (target: RefObject<HTMLElement | null>) => {
    requestAnimationFrame(() => target.current?.focus());
  };

  function updateSource(patch: Partial<ScanInput>) {
    setInput((current) => ({ ...current, ...patch }));
    setError("");
  }

  function selectFile(files: File[]) {
    const file = files[0];
    if (!file) return;
    const validation = validateResumeFile(file);
    if (files.length > 1 || !validation.valid) {
      const message =
        files.length > 1
          ? copy.oneFileOnly
          : file.size === 0
            ? copy.emptyResumeFile
            : file.size > MAX_RESUME_FILE_SIZE
              ? copy.resumeFileTooLarge
              : copy.unsupportedResumeFile;
      setError(message);
      focusNext(errorRegion);
      return;
    }
    updateSource({ file });
  }

  function loadExample() {
    const example = resumeExamples[locale];
    setInput({ ...EMPTY_INPUT, mode: "paste", ...example });
    setJobOpen(true);
    setError("");
    focusNext(formHeading);
  }

  function editInputs(mode: "edit" | "compare", focusJob = false) {
    if (!scan) return;
    setInput(mode === "compare" ? { ...scan.input, file: null, text: "" } : scan.input);
    setJobOpen(focusJob || Boolean(scan.input.jobDescription.trim()));
    setFormMode(mode);
    setError("");
    if (mode === "compare") dismissSnackbar();
    focusNext(mode === "compare" ? compareHeading : focusJob ? jobField : formHeading);
  }

  function newCheck() {
    setScan(null);
    setInput(EMPTY_INPUT);
    setJobOpen(false);
    setFormMode("new");
    setAddressed(new Set());
    setError("");
    setConfirmReset(false);
    dismissSnackbar();
    focusNext(formHeading);
  }

  async function runAnalysis(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (input.mode === "file" && !input.file) {
      setError(copy.pleaseSelectAResumeFile);
      focusNext(errorRegion);
      return;
    }
    if (input.mode === "paste" && input.text.trim().length < 20) {
      setError(copy.pleasePasteAtLeast20);
      focusNext(resumeField);
      return;
    }

    setError("");
    setBusy(true);
    try {
      const parsed = await readResume(input, copy.pastedResumeName);
      const result = analyzeResume(parsed, input);
      setScan({
        input,
        result,
        comparison:
          formMode === "compare" && scan ? compareAnalyses(scan.result, result) : null,
      });
      setAddressed(new Set());
      setFormMode(null);
      focusNext(resultHeading);
    } catch {
      setError(copy.weCouldntReadThisDocument);
      focusNext(errorRegion);
    } finally {
      setBusy(false);
    }
  }

  const isComparing = formMode === "compare";
  const isFirstCheck = formMode === "new";
  const hasInput = Boolean(
    input.file ||
    input.text ||
    input.jobDescription ||
    input.targetTitle ||
    input.companyName
  );

  useToolFile("ats-resume-checker", (file) => selectFile([file]));

  return (
    <div className={`workspace-page page-width ${styles.shell}`}>
      {formMode ? (
        <div
          className={`${styles.stageGrid}${isFirstCheck ? ` ${styles.landingGrid}` : ""}${isComparing ? ` ${styles.compareGrid}` : ""}`}
        >
          {isComparing && (
            <header className={styles.compareHeader}>
              <span className={styles.metricIcon}>
                <GitCompareArrows size={20} aria-hidden="true" />
              </span>
              <div>
                <h1 ref={compareHeading} tabIndex={-1}>
                  {copy.compareRevised}
                </h1>
                <p>{copy.compareIntro}</p>
              </div>
            </header>
          )}
          {isFirstCheck && (
            <div className={styles.landingIntro}>
              <header className={styles.hero}>
                <div className={styles.heroCopy}>
                  <h1>{copy.atsResumeChecker}</h1>
                  <p>{copy.intro}</p>
                </div>
                <div className={styles.heroArt} aria-hidden="true">
                  <span className={styles.artOrbit} />
                  <div className={styles.artPaper}>
                    <span />
                    <span />
                    <span />
                    <span />
                  </div>
                  <span className={styles.artScanLine} />
                  <span className={styles.artIcon}>
                    <ScanSearch size={28} />
                  </span>
                </div>
              </header>
              {!hasInput && (
                <ActionButton className={styles.exampleButton} onClick={loadExample}>
                  <BookOpenText size={17} aria-hidden="true" />
                  <span>{copy.tryExample}</span>
                  <ArrowUpRight size={17} aria-hidden="true" />
                </ActionButton>
              )}
            </div>
          )}
          <form
            className={`${styles.form}${isFirstCheck || isComparing ? ` ${styles.landingForm}` : ""}`}
            onSubmit={runAnalysis}
            aria-busy={busy}
          >
            <div className={`${styles.panel} ${styles.sourcePanel}`}>
              <div className={styles.stepHeading}>
                {isComparing ? (
                  <span className={styles.compareUploadIcon} aria-hidden="true">
                    <Files size={15} />
                  </span>
                ) : (
                  <span aria-hidden="true">1</span>
                )}
                <div>
                  <h2 ref={formHeading} tabIndex={-1}>
                    {isComparing ? copy.revisedResumeTitle : copy.resumeInputTitle}
                  </h2>
                  <p>{isComparing ? copy.revisedResumeHelp : copy.resumeInputHelp}</p>
                </div>
              </div>
              <fieldset className={styles.sourceFields} disabled={busy}>
                <SegmentedTabs<InputMode>
                  value={input.mode}
                  onChange={(mode) => updateSource({ mode })}
                  options={[
                    { value: "file", label: copy.uploadFile },
                    { value: "paste", label: copy.pasteText },
                  ]}
                  ariaLabel={
                    isComparing ? copy.revisedResumeTitle : copy.resumeInputTitle
                  }
                  idPrefix="ats-source"
                />
                <div
                  id="ats-source-panel-file"
                  role="tabpanel"
                  aria-labelledby="ats-source-tab-file"
                  hidden={input.mode !== "file"}
                >
                  {input.file && (
                    <div className={styles.selectedFile} data-revised={isComparing}>
                      <FileText size={21} aria-hidden="true" />
                      <div className={styles.fileName}>
                        {isComparing && <small>{copy.revisedFileReady}</small>}
                        <strong>{input.file.name}</strong>
                        <small>{formatBytes(input.file.size)}</small>
                      </div>
                      {isComparing && (
                        <ActionButton
                          size="sm"
                          onClick={() => filePicker.current?.click()}
                        >
                          <RefreshCw size={14} aria-hidden="true" />
                          {copy.replaceRevisedFile}
                        </ActionButton>
                      )}
                      <ActionButton
                        size="sm"
                        iconOnly
                        aria-label={copy.remove}
                        onClick={() => updateSource({ file: null })}
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </ActionButton>
                    </div>
                  )}
                  <DropArea
                    title={isComparing ? copy.dropRevisedResume : copy.dropYourResumeHere}
                    description={copy.supportsPdfDocxAndTxt}
                    accept={RESUME_ACCEPT}
                    variant={isFirstCheck || isComparing ? "stacked" : "compact"}
                    fileKind="doc"
                    icon={<Files size={isFirstCheck || isComparing ? 30 : 19} />}
                    buttonVariant="secondary"
                    buttonLabel={
                      isComparing ? copy.browseRevisedResume : copy.browseResume
                    }
                    privacyLabel={false}
                    showBackgroundShapes={false}
                    className={
                      isFirstCheck || isComparing ? styles.landingDrop : undefined
                    }
                    inputRef={filePicker}
                    hidden={Boolean(input.file)}
                    disabled={busy || input.mode !== "file"}
                    onFiles={selectFile}
                  />
                </div>
                <div
                  id="ats-source-panel-paste"
                  role="tabpanel"
                  aria-labelledby="ats-source-tab-paste"
                  hidden={input.mode !== "paste"}
                >
                  <TextAreaField
                    ref={resumeField}
                    name="resume"
                    label={copy.pasteResumeText}
                    value={input.text}
                    error={error === copy.pleasePasteAtLeast20 ? error : undefined}
                    onChange={(event) => updateSource({ text: event.target.value })}
                    placeholder={copy.pasteYourResumeTextHere}
                    className={styles.resumeTextarea}
                  />
                </div>
              </fieldset>
              {error && error !== copy.pleasePasteAtLeast20 && (
                <div ref={errorRegion} tabIndex={-1}>
                  <Alert variant="error">{error}</Alert>
                </div>
              )}
            </div>

            {!isComparing && (
              <Accordion
                className={isFirstCheck ? styles.landingJob : undefined}
                title={copy.jobDescriptionOptional}
                description={copy.jobInputHelp}
                icon={<ClipboardList size={18} />}
                open={jobOpen}
                onToggle={(event) => setJobOpen(event.currentTarget.open)}
              >
                <fieldset className={styles.jobFields} disabled={busy}>
                  <TextAreaField
                    ref={jobField}
                    name="jobDescription"
                    label={copy.jobDescription}
                    value={input.jobDescription}
                    onChange={(event) =>
                      setInput((current) => ({
                        ...current,
                        jobDescription: event.target.value,
                      }))
                    }
                    placeholder={copy.pasteRequiredAndPreferredQualifications}
                  />
                  <div className={styles.columns}>
                    <TextField
                      name="targetTitle"
                      label={copy.targetJobTitleOptional}
                      value={input.targetTitle}
                      onChange={(event) =>
                        setInput((current) => ({
                          ...current,
                          targetTitle: event.target.value,
                        }))
                      }
                    />
                    <TextField
                      name="companyName"
                      label={copy.companyNameOptional}
                      value={input.companyName}
                      onChange={(event) =>
                        setInput((current) => ({
                          ...current,
                          companyName: event.target.value,
                        }))
                      }
                    />
                  </div>
                </fieldset>
              </Accordion>
            )}

            <div className={styles.submitRow}>
              {(isFirstCheck || isComparing) && (
                <p className={styles.landingPrivacy}>
                  <Lock size={14} aria-hidden="true" />
                  {copy.localPrivacy}
                </p>
              )}
              {scan && (
                <ActionButton
                  disabled={busy}
                  onClick={() => {
                    setFormMode(null);
                    focusNext(resultHeading);
                  }}
                >
                  <ArrowLeft size={15} aria-hidden="true" />
                  {copy.backToResults}
                </ActionButton>
              )}
              <ActionButton type="submit" variant="primary" loading={busy}>
                <ScanSearch size={17} aria-hidden="true" />
                {busy
                  ? copy.readingDocument
                  : isComparing
                    ? copy.compareRevisedResume
                    : copy.analyzeResume}
              </ActionButton>
            </div>
          </form>

          <aside className={styles.flowCard} aria-labelledby="ats-flow-heading">
            {isComparing && scan ? (
              <div className={styles.baselineCard}>
                <h2 id="ats-flow-heading">
                  <FileText size={18} aria-hidden="true" />
                  {copy.baselineResume}
                </h2>
                <p className={styles.baselineFile}>{scan.result.fileName}</p>
                <div className={styles.baselineStats}>
                  <StatTile
                    label={copy.atsCompatibility}
                    value={
                      scan.result.atsScore === null
                        ? copy.nA
                        : `${scan.result.atsScore}/100`
                    }
                    tone="lime"
                  />
                  {scan.result.jobMatch?.overallMatchScore != null && (
                    <StatTile
                      label={copy.jobMatch}
                      value={`${scan.result.jobMatch.overallMatchScore}%`}
                      tone="lilac"
                    />
                  )}
                </div>
                <p>
                  {scan.input.jobDescription.trim()
                    ? copy.sameJobForComparison
                    : copy.comparingWithoutJob}
                </p>
              </div>
            ) : (
              <>
                <h2 id="ats-flow-heading">{copy.whatYouGet}</h2>
                <dl>
                  <div className={styles.outcome}>
                    <dt>
                      <span className={styles.outcomeIcon} aria-hidden="true">
                        <ScanSearch size={19} />
                      </span>
                      {copy.atsCompatibility}
                    </dt>
                    <dd>{copy.compatibilityDescription}</dd>
                  </div>
                  <div className={styles.outcome}>
                    <dt>
                      <span className={styles.outcomeIcon} aria-hidden="true">
                        <BriefcaseBusiness size={19} />
                      </span>
                      {copy.jobMatch}
                    </dt>
                    <dd>{copy.jobMatchDescription}</dd>
                  </div>
                  <div className={styles.outcome}>
                    <dt>
                      <span className={styles.outcomeIcon} aria-hidden="true">
                        <ClipboardCheck size={19} />
                      </span>
                      {copy.improvementChecklist}
                    </dt>
                    <dd>{copy.improvementChecklistDescription}</dd>
                  </div>
                </dl>
                {!isFirstCheck && (
                  <p className={styles.privacy}>
                    <Lock size={15} aria-hidden="true" />
                    {copy.yourResumeStaysOnYour}
                  </p>
                )}
              </>
            )}
          </aside>
        </div>
      ) : (
        scan && (
          <AtsResults
            key={scan.result.id}
            result={scan.result}
            file={scan.input.mode === "file" ? scan.input.file : null}
            comparison={scan.comparison}
            headingRef={resultHeading}
            addressed={addressed}
            onToggleAddressed={(id) =>
              setAddressed((current) => {
                const next = new Set(current);
                if (!next.delete(id)) next.add(id);
                return next;
              })
            }
            onEdit={(focusJob) => editInputs("edit", focusJob)}
            onCompare={() => editInputs("compare")}
            onReset={() => setConfirmReset(true)}
            notify={showSnackbar}
          />
        )
      )}

      {isFirstCheck && (
        <ToolFaq
          title={copy.frequentlyAskedQuestions}
          items={copy.faqs.map(({ q, a }) => ({ question: q, answer: a }))}
        />
      )}
      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={newCheck}
        title={copy.newCheck}
        description={copy.newCheckConfirmation}
        confirmLabel={copy.newCheck}
      />
      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
