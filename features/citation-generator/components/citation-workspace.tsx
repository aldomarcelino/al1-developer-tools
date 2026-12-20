"use client";

import { useToolFile } from "@/hooks/use-tool-file";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  BookMarked,
  CheckCircle2,
  Copy,
  Download,
  FileUp,
  Folder,
  Plus,
  Quote,
  Search,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { Accordion } from "@/components/ui/accordion";
import { ActionButton } from "@/components/ui/action-button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CustomSelect } from "@/components/ui/custom-select";
import { DropArea } from "@/components/ui/drop-area";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { TextAreaField, TextField } from "@/components/ui/text-field";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { downloadBlob } from "@/lib/browser/download";
import { formatBibliographyBatch, formatSingleCitation } from "../lib/csl-engine";
import { BUILTIN_CITATION_STYLES } from "../lib/csl-styles";
import { detectCitationInput } from "../lib/input-detector";
import {
  exportToBibtex,
  exportToCsv,
  exportToDocxBlob,
  exportToMarkdown,
  exportToPdfBlob,
  exportToRis,
  exportToStrictCslJson,
  parseBibtex,
  parseRis,
} from "../lib/import-export";
import { createCitationId } from "../lib/normalizer";
import { lookupByDoi, universalCitationLookup } from "../lib/providers";
import { evaluateBibliographyQuality, evaluateCitationItem } from "../lib/quality";
import {
  clearCitationStore,
  createDefaultCitationStore,
  createEmptyProject,
  loadCitationStore,
  saveCitationStore,
  type CitationStoreState,
} from "../lib/storage";
import type { BibliographyProject, CslItem, FormattedCitationOutput } from "../lib/types";
import { CitationEditor, SOURCE_TYPE_OPTIONS } from "./citation-editor";
import { CitationGuide } from "./citation-guide";
import { useI18n } from "@/lib/i18n/context";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import styles from "../styles.module.css";

const exportFormats = [
  { value: "docx", label: "Word (.docx)" },
  { value: "pdf", label: "PDF (.pdf)" },
  { value: "bib", label: "BibTeX (.bib)" },
  { value: "ris", label: "RIS (.ris)" },
  { value: "csl.json", label: "CSL-JSON (.csl.json)" },
  { value: "md", label: "Markdown (.md)" },
  { value: "csv", label: "CSV (.csv)" },
] as const;
const exportText = {
  bib: (project: BibliographyProject) => exportToBibtex(project.items),
  ris: (project: BibliographyProject) => exportToRis(project.items),
  "csl.json": (project: BibliographyProject) => exportToStrictCslJson(project.items),
  md: (project: BibliographyProject) =>
    exportToMarkdown(
      project.items,
      project.styleId,
      project.locale,
      project.customStyles
    ),
  csv: (project: BibliographyProject) => exportToCsv(project.items),
};
type WorkspaceView = "source" | "bibliography" | "projects";
type InputMode = "lookup" | "manual" | "import";
type ExportFormat = (typeof exportFormats)[number]["value"];
type Confirmation = {
  title: string;
  description: string;
  label: string;
  action: () => void;
};

function createBlankDraft(): CslItem {
  return {
    id: createCitationId(),
    type: "article-journal",
    title: "",
    author: [],
    _createdAt: Date.now(),
  };
}

export function CitationWorkspace() {
  const { t } = useI18n();
  const c = t.citationGenerator.workspace;
  const formatReferenceCount = (count: number) =>
    count === 1
      ? c.referenceCountOne
      : c.referenceCountMany.replace("{count}", String(count));
  const [store, setStore] = useState<CitationStoreState>(createDefaultCitationStore);
  const [hydrated, setHydrated] = useState(false);
  const [view, setView] = useState<WorkspaceView>("source");
  const [inputMode, setInputMode] = useState<InputMode>("lookup");
  const [query, setQuery] = useState("");
  const [lookingUp, setLookingUp] = useState(false);
  const [lookupError, setLookupError] = useState("");
  const [candidates, setCandidates] = useState<CslItem[]>([]);
  const [draftItem, setDraftItem] = useState<CslItem>(createBlankDraft);
  const [editingBibId, setEditingBibId] = useState<string | null>(null);
  const [draftDirty, setDraftDirty] = useState(false);
  const [titleError, setTitleError] = useState("");
  const [importText, setImportText] = useState("");
  const [importError, setImportError] = useState("");
  const [bulkDoiText, setBulkDoiText] = useState("");
  const [bulkError, setBulkError] = useState("");
  const [bulkLoading, setBulkLoading] = useState(false);
  const [bibSearch, setBibSearch] = useState("");
  const [bibTypeFilter, setBibTypeFilter] = useState("all");
  const [bibChapterFilter, setBibChapterFilter] = useState("all");
  const [showCompare, setShowCompare] = useState(false);
  const [exportFormat, setExportFormat] = useState<ExportFormat>("docx");
  const [exporting, setExporting] = useState(false);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const lookupRef = useRef<HTMLInputElement>(null);
  const importRef = useRef<HTMLTextAreaElement>(null);
  const bulkRef = useRef<HTMLTextAreaElement>(null);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  useEffect(() => {
    let current = true;
    void loadCitationStore().then((loaded) => {
      if (current) {
        setStore(loaded);
        setHydrated(true);
      }
    });
    return () => {
      current = false;
    };
  }, []);

  useEffect(() => {
    if (hydrated) void saveCitationStore(store);
  }, [store, hydrated]);

  const project =
    store.projects.find((entry) => entry.id === store.activeProjectId) ??
    store.projects[0];
  const detached = !hydrated || lookingUp || bulkLoading;
  const detectedKind = detectCitationInput(query).kind;

  function updateProject(update: (project: BibliographyProject) => BibliographyProject) {
    setStore((previous) => ({
      ...previous,
      projects: previous.projects.map((entry) =>
        entry.id === project.id ? { ...update(entry), updatedAt: Date.now() } : entry
      ),
    }));
  }

  function goTo(next: WorkspaceView) {
    setView(next);
    requestAnimationFrame(() =>
      document.getElementById(`citation-workspace-tab-${next}`)?.focus()
    );
  }

  function resetDraft() {
    setDraftItem(createBlankDraft());
    setEditingBibId(null);
    setDraftDirty(false);
    setTitleError("");
    setShowCompare(false);
  }

  function confirmDiscard(action: () => void) {
    if (draftDirty) {
      setConfirmation({
        title: c.discardTitle,
        description: c.discardDesc,
        label: c.discardLabel,
        action,
      });
    } else action();
  }

  function openDraft(item: CslItem, edit = false) {
    confirmDiscard(() => {
      setDraftItem(item);
      setEditingBibId(edit ? item.id : null);
      setDraftDirty(!edit);
      setTitleError("");
      setShowCompare(false);
      setInputMode("manual");
      setView("source");
      setCandidates([]);
      requestAnimationFrame(() => titleRef.current?.focus());
    });
  }

  function switchProject(next: BibliographyProject, create = false) {
    if (detached || next.id === project.id) return;
    confirmDiscard(() => {
      setStore((previous) => ({
        ...previous,
        activeProjectId: next.id,
        projects: create ? [...previous.projects, next] : previous.projects,
      }));
      resetDraft();
      setQuery("");
      setLookupError("");
      setCandidates([]);
      setImportError("");
      setBulkError("");
      setBibSearch("");
      setBibTypeFilter("all");
      setBibChapterFilter("all");
      setInputMode("lookup");
      goTo("source");
      showSnackbar(c.openedProject.replace("{name}", next.name), "info");
    });
  }

  async function handleLookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (detached) return;
    if (!query.trim()) {
      setLookupError(c.lookupEmptyError);
      lookupRef.current?.focus();
      return;
    }
    setLookingUp(true);
    setLookupError("");
    setCandidates([]);
    try {
      const result = await universalCitationLookup(query);
      if (result.items.length === 1) {
        if (draftDirty) setCandidates(result.items);
        else openDraft(result.items[0]);
        trackToolUsed("citation-generator");
        showSnackbar(c.lookupFound, "success");
      } else if (result.items.length > 1) {
        setCandidates(result.items);
      } else {
        setLookupError(result.error ?? c.lookupNotFound);
      }
    } catch {
      setLookupError(c.lookupFailed);
    } finally {
      setLookingUp(false);
    }
  }

  function saveDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draftItem.title.trim()) {
      setTitleError(c.titleRequired);
      titleRef.current?.focus();
      return;
    }
    const saved = {
      ...draftItem,
      title: draftItem.title.trim(),
      id: editingBibId ?? createCitationId(),
    };
    updateProject((entry) => ({
      ...entry,
      items: editingBibId
        ? entry.items.map((item) => (item.id === editingBibId ? saved : item))
        : [...entry.items, saved],
    }));
    trackToolUsed("citation-generator");
    resetDraft();
    if (editingBibId) {
      goTo("bibliography");
      showSnackbar(c.refUpdated, "success");
    } else {
      requestAnimationFrame(() => titleRef.current?.focus());
      showSnackbar(c.addedToBib, "success", {
        label: c.viewBib,
        onClick: () => goTo("bibliography"),
      });
    }
  }

  const draftFormatted = useMemo(
    () =>
      draftItem.title.trim()
        ? formatSingleCitation(
            draftItem,
            project.styleId,
            project.locale,
            project.customStyles
          )
        : null,
    [draftItem, project.styleId, project.locale, project.customStyles]
  );
  const bibliography = useMemo(
    () =>
      formatBibliographyBatch(
        project.items,
        project.styleId,
        project.locale,
        project.customStyles
      ),
    [project.items, project.styleId, project.locale, project.customStyles]
  );
  const quality = useMemo(
    () => evaluateBibliographyQuality(project.items),
    [project.items]
  );
  const duplicateIds = useMemo(() => new Set(quality.duplicateGroups.flat()), [quality]);
  const references = useMemo(
    () => new Map(project.items.map((item) => [item.id, item])),
    [project.items]
  );
  const chapters = useMemo(
    () => [...new Set(project.items.flatMap((item) => item._chapter?.trim() || []))],
    [project.items]
  );
  const activeChapter = chapters.includes(bibChapterFilter) ? bibChapterFilter : "all";
  const visibleIds = useMemo(() => {
    const search = bibSearch.trim().toLowerCase();
    return bibliography.orderedIds.filter((id) => {
      const item = references.get(id);
      if (
        !item ||
        (bibTypeFilter !== "all" && item.type !== bibTypeFilter) ||
        (activeChapter !== "all" && item._chapter?.trim() !== activeChapter)
      )
        return false;
      return (
        !search ||
        [
          item.title,
          item.DOI,
          ...(item.author ?? []).map(
            (author) =>
              author.literal ?? [author.given, author.family].filter(Boolean).join(" ")
          ),
        ].some((value) => value?.toLowerCase().includes(search))
      );
    });
  }, [bibliography.orderedIds, references, bibSearch, bibTypeFilter, activeChapter]);

  async function copyText(text: string, html?: string) {
    try {
      if (html && typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
        try {
          await navigator.clipboard.write([
            new ClipboardItem({
              "text/html": new Blob([html], { type: "text/html" }),
              "text/plain": new Blob([text], { type: "text/plain" }),
            }),
          ]);
        } catch {
          await navigator.clipboard.writeText(text);
        }
      } else await navigator.clipboard.writeText(text);
      showSnackbar(c.copiedSnack, "success");
    } catch {
      showSnackbar(c.copyFailedSnack, "error");
    }
  }

  function importReferences(parsed: CslItem[]) {
    updateProject((entry) => ({ ...entry, items: [...entry.items, ...parsed] }));
    goTo("bibliography");
  }

  function importEntries(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = importText.trim();
    let parsed: CslItem[] = [];
    try {
      if (input.startsWith("[")) {
        const rows: unknown = JSON.parse(input);
        if (Array.isArray(rows)) {
          parsed = rows
            .filter(
              (item): item is CslItem =>
                !!item &&
                typeof item === "object" &&
                typeof item.title === "string" &&
                typeof item.type === "string" &&
                (item.author === undefined ||
                  (Array.isArray(item.author) &&
                    item.author.every(
                      (name: unknown) => !!name && typeof name === "object"
                    )))
            )
            .map((item) => ({ ...item, id: createCitationId() }));
        }
      } else if (/^TY\s+-\s/m.test(input)) parsed = parseRis(input);
      else if (/^@\w+\s*[({]/m.test(input)) parsed = parseBibtex(input);
    } catch {
      setImportError(c.importParseError);
      importRef.current?.focus();
      return;
    }
    if (!parsed.length) {
      setImportError(c.importEmptyError);
      importRef.current?.focus();
      return;
    }
    importReferences(parsed);
    setImportText("");
    showSnackbar(
      parsed.length === 1
        ? c.importedSnackOne
        : c.importedSnackMany.replace("{count}", String(parsed.length)),
      "success"
    );
  }

  async function importDois(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (detached) return;
    const dois = bulkDoiText
      .split(/\r?\n/)
      .map(detectCitationInput)
      .filter(({ kind }) => kind === "doi")
      .map(({ normalized }) => normalized)
      .slice(0, 25);
    if (!dois.length) {
      setBulkError(c.bulkNoDoi);
      bulkRef.current?.focus();
      return;
    }
    setBulkLoading(true);
    try {
      const found: CslItem[] = [];
      for (const doi of dois) {
        const result = await lookupByDoi(doi);
        if (result.items[0]) found.push(result.items[0]);
      }
      if (!found.length) {
        setBulkError(c.bulkNoMetadata);
        return;
      }
      importReferences(found);
      setBulkDoiText("");
      showSnackbar(
        c.bulkImported
          .replace("{found}", String(found.length))
          .replace("{total}", String(dois.length)),
        "success"
      );
    } catch {
      setBulkError(c.bulkFailed);
    } finally {
      setBulkLoading(false);
    }
  }

  useToolFile("citation-generator", (file, mode) => {
    if (mode === "style") {
      goTo("projects");
      void uploadStyle([file]);
    } else {
      void file
        .text()
        .then((text) => {
          setImportText(text);
          setInputMode("import");
          goTo("source");
        })
        .catch(() => setImportError(c.importParseError));
    }
  });

  async function uploadStyle(files: File[]) {
    const file = files[0];
    if (!file) return;
    try {
      const xml = await file.text();
      if (!xml.includes("<style")) {
        showSnackbar(c.invalidCsl, "error");
        return;
      }
      const id = createCitationId("csl");
      const name =
        /<title>([^<]+)<\/title>/.exec(xml)?.[1] || file.name.replace(/\.csl$/i, "");
      updateProject((entry) => ({
        ...entry,
        styleId: id,
        customStyles: [...(entry.customStyles ?? []), { id, name, xml }],
      }));
      showSnackbar(c.loadedStyle.replace("{name}", name), "success");
    } catch {
      showSnackbar(c.styleReadFailed, "error");
    }
  }

  async function downloadBibliography() {
    setExporting(true);
    try {
      const blob =
        exportFormat === "docx"
          ? await exportToDocxBlob(project)
          : exportFormat === "pdf"
            ? await exportToPdfBlob(project)
            : new Blob([exportText[exportFormat](project)], {
                type:
                  exportFormat === "csl.json"
                    ? "application/json"
                    : exportFormat === "md"
                      ? "text/markdown"
                      : exportFormat === "csv"
                        ? "text/csv"
                        : "text/plain",
              });
      downloadBlob(blob, `${project.name.trim() || "bibliography"}.${exportFormat}`);
      showSnackbar(c.bibExported, "success");
    } catch {
      showSnackbar(c.bibExportFailed, "error");
    } finally {
      setExporting(false);
    }
  }

  const picks = useMemo(
    () => [
      ...BUILTIN_CITATION_STYLES.map((style) => ({
        value: style.id,
        label: style.name,
        keywords: [style.shortName],
      })),
      ...(project.customStyles ?? []).map((style) => ({
        value: style.id,
        label: style.name,
        group: c.customCslGroup,
      })),
    ],
    [project.customStyles, c.customCslGroup]
  );
  const warningCount = quality.issues.filter((issue) => issue.severity !== "info").length;
  const tabOptions = useMemo(
    () =>
      c.workspaceTabs.map((tab) => ({
        ...tab,
        value: tab.value as WorkspaceView,
        badge:
          tab.value === "bibliography" && project.items.length
            ? project.items.length
            : undefined,
      })),
    [project.items.length, c.workspaceTabs]
  );
  const formSettings = (
    <div className={styles.settings}>
      <SearchableSelect
        label={c.citationStyle}
        value={project.styleId}
        options={picks}
        onChange={(styleId) => updateProject((entry) => ({ ...entry, styleId }))}
      />
      <CustomSelect
        variant="basic"
        label={c.citationLanguage}
        layout="stacked"
        value={project.locale}
        onChange={(loc) =>
          updateProject((entry) => ({
            ...entry,
            locale: loc as BibliographyProject["locale"],
          }))
        }
        options={[
          { value: "en-US", label: "English (US)" },
          { value: "id-ID", label: "Bahasa Indonesia" },
        ]}
      />
    </div>
  );

  return (
    <div className={`workspace-page page-width ${styles.workspace}`}>
      <header className={styles.pageHeading}>
        <ToolHeader
          title={c.toolTitle}
          toolSlug="citation-generator"
          icon={<Quote size={21} aria-hidden="true" />}
        />
      </header>
      <div className={styles.workspaceBar}>
        <SegmentedTabs
          idPrefix="citation-workspace"
          ariaLabel={c.workspaceAria}
          value={view}
          onChange={setView}
          options={tabOptions}
          className={styles.workspaceTabs}
        />
        <span className={styles.projectContext}>
          <Folder size={16} aria-hidden="true" /> {project.name || c.untitledProject}
        </span>
      </div>

      <div className={styles.views} inert={!hydrated} aria-busy={!hydrated}>
        <section
          className={styles.panel}
          hidden={view !== "source"}
          id="citation-workspace-panel-source"
          role="tabpanel"
          aria-labelledby="citation-workspace-tab-source"
        >
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>{c.addSourceHeading}</h2>
            <SegmentedTabs
              idPrefix="citation-source"
              size="sm"
              ariaLabel={c.sourceInputModeAria}
              value={inputMode}
              onChange={(next) => setInputMode(next as InputMode)}
              options={[...c.sourceTabs]}
              className={styles.sourceTabs}
            />
          </div>
          <div
            hidden={inputMode !== "lookup"}
            id="citation-source-panel-lookup"
            role="tabpanel"
            aria-labelledby="citation-source-tab-lookup"
            className={styles.lookupBody}
          >
            <form
              className={styles.lookupForm}
              onSubmit={handleLookup}
              aria-busy={lookingUp}
            >
              <TextField
                variant="basic"
                ref={lookupRef}
                name="citation-lookup"
                label={c.lookupLabel}
                placeholder="e.g. 10.1038/s41586-020-2649-2"
                spellCheck={false}
                value={query}
                error={lookupError}
                readOnly={lookingUp}
                hint={
                  query.trim()
                    ? detectedKind === "title"
                      ? c.lookupHintTitle
                      : c.lookupHintKind.replace("{kind}", detectedKind.toUpperCase())
                    : undefined
                }
                onChange={(event) => {
                  setQuery(event.target.value);
                  setLookupError("");
                  setCandidates([]);
                }}
              />
              <ActionButton
                type="submit"
                variant="primary"
                loading={lookingUp}
                disabled={bulkLoading}
              >
                <Search size={16} aria-hidden="true" />{" "}
                {lookingUp ? c.searching : c.findSource}
              </ActionButton>
            </form>
            <div className={styles.toolbarRow}>
              <p className={styles.localNote}>
                <ShieldCheck size={15} aria-hidden="true" /> {c.localNote}
              </p>
              <ActionButton
                variant="ghost"
                size="sm"
                disabled={lookingUp}
                onClick={() =>
                  openDraft({
                    ...createBlankDraft(),
                    type: "book",
                    title: "Research Methods for University Students",
                    author: [{ given: "Maya", family: "Putri" }],
                    publisher: "Example Press",
                    issued: { "date-parts": [[2024]] },
                  })
                }
              >
                {c.tryExample}
              </ActionButton>
            </div>
            {candidates.length > 0 && (
              <section
                className={styles.candidateList}
                aria-label={c.matchingSourcesAria}
              >
                <div className={styles.toolbarRow}>
                  <h3 aria-live="polite">
                    {c.matchingSourcesCount.replace("{n}", String(candidates.length))}
                  </h3>
                  <ActionButton
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setCandidates([]);
                      lookupRef.current?.focus();
                    }}
                  >
                    {c.dismiss}
                  </ActionButton>
                </div>
                {candidates.map((item) => (
                  <article className={styles.candidateCard} key={item.id}>
                    <div>
                      <h4>{item.title}</h4>
                      <p className={styles.muted}>
                        {[
                          (item.author ?? [])
                            .slice(0, 3)
                            .map(
                              (author) => author.literal || author.family || author.given
                            )
                            .filter(Boolean)
                            .join(", "),
                          item.issued?.["date-parts"]?.[0]?.[0],
                          item["container-title"],
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    <ActionButton
                      size="sm"
                      aria-label={c.useSourceAria.replace("{title}", item.title)}
                      onClick={() => openDraft(item)}
                    >
                      {c.useSource}
                    </ActionButton>
                  </article>
                ))}
              </section>
            )}
          </div>

          <div
            hidden={inputMode !== "manual"}
            id="citation-source-panel-manual"
            role="tabpanel"
            aria-labelledby="citation-source-tab-manual"
            className={styles.composeGrid}
          >
            <form className={styles.editorFields} noValidate onSubmit={saveDraft}>
              <h3>{editingBibId ? c.editReferenceHeading : c.sourceDetailsHeading}</h3>
              <CitationEditor
                item={draftItem}
                titleRef={titleRef}
                titleError={titleError}
                onChange={(item) => {
                  setDraftItem(item);
                  setDraftDirty(true);
                  if (item.title.trim()) setTitleError("");
                }}
              />
              <div className={styles.toolbarGroup}>
                <ActionButton type="submit" variant="primary">
                  <Plus size={16} aria-hidden="true" />
                  {editingBibId ? c.saveChanges : c.addToBib}
                </ActionButton>
                {editingBibId && (
                  <ActionButton
                    onClick={() =>
                      confirmDiscard(() => {
                        resetDraft();
                        goTo("bibliography");
                      })
                    }
                  >
                    {c.cancelEdit}
                  </ActionButton>
                )}
              </div>
            </form>
            <section className={styles.preview} aria-labelledby="citation-preview-title">
              <div className={styles.panelHeading}>
                <span className={styles.panelIcon}>
                  <Quote size={17} aria-hidden="true" />
                </span>
                <h3 id="citation-preview-title">{c.citationPreviewTitle}</h3>
              </div>
              {formSettings}
              {draftFormatted ? (
                <>
                  <CitationOutput
                    output={draftFormatted}
                    onCopy={copyText}
                    labels={c.output}
                  />
                  <Accordion
                    title={c.compareStyles}
                    variant="inline"
                    open={showCompare}
                    onToggle={(event) => setShowCompare(event.currentTarget.open)}
                  >
                    {showCompare && (
                      <dl className={styles.comparison}>
                        {(["apa-7", "ieee", "mla-9", "harvard"] as const).map(
                          (styleId) => (
                            <div key={styleId}>
                              <dt>
                                {
                                  BUILTIN_CITATION_STYLES.find(
                                    (style) => style.id === styleId
                                  )?.shortName
                                }
                              </dt>
                              <dd>
                                {
                                  formatSingleCitation(draftItem, styleId, project.locale)
                                    .bibliographyText
                                }
                              </dd>
                            </div>
                          )
                        )}
                      </dl>
                    )}
                  </Accordion>
                </>
              ) : (
                <p className={styles.empty}>{c.previewEmpty}</p>
              )}
            </section>
          </div>

          <div
            hidden={inputMode !== "import"}
            id="citation-source-panel-import"
            role="tabpanel"
            aria-labelledby="citation-source-tab-import"
            className={styles.grid2}
          >
            <form className={styles.editorFields} onSubmit={importEntries}>
              <TextAreaField
                variant="basic"
                ref={importRef}
                name="bibliography-import"
                label={c.importLabel}
                hint={c.importHint}
                rows={6}
                spellCheck={false}
                value={importText}
                error={importError}
                onChange={(event) => {
                  setImportText(event.target.value);
                  setImportError("");
                }}
              />
              <div>
                <ActionButton type="submit" variant="primary">
                  <FileUp size={15} aria-hidden="true" /> {c.importEntriesBtn}
                </ActionButton>
              </div>
            </form>
            <form
              className={styles.editorFields}
              onSubmit={importDois}
              aria-busy={bulkLoading}
            >
              <TextAreaField
                variant="basic"
                ref={bulkRef}
                name="bibliography-dois"
                label={c.doisLabel}
                hint={c.doisHint}
                rows={6}
                spellCheck={false}
                readOnly={bulkLoading}
                value={bulkDoiText}
                error={bulkError}
                onChange={(event) => {
                  setBulkDoiText(event.target.value);
                  setBulkError("");
                }}
              />
              <div>
                <ActionButton
                  type="submit"
                  variant="primary"
                  loading={bulkLoading}
                  disabled={lookingUp}
                >
                  {bulkLoading ? c.lookingUpDois : c.findAndImportDois}
                </ActionButton>
              </div>
            </form>
          </div>
        </section>

        <section
          className={styles.panel}
          hidden={view !== "bibliography"}
          id="citation-workspace-panel-bibliography"
          role="tabpanel"
          aria-labelledby="citation-workspace-tab-bibliography"
        >
          <div className={styles.panelHeader}>
            <div className={styles.panelHeading}>
              <span className={styles.panelIcon}>
                <BookMarked size={17} aria-hidden="true" />
              </span>
              <div>
                <h2 className={styles.panelTitle}>{c.bibHeading}</h2>
                <p className={styles.muted}>
                  {formatReferenceCount(project.items.length)}
                </p>
              </div>
            </div>
            {project.items.length > 0 && (
              <ActionButton
                onClick={() =>
                  copyText(
                    bibliography.entriesText.join("\n\n"),
                    bibliography.entriesHtml.join("")
                  )
                }
              >
                <Copy size={15} aria-hidden="true" /> {c.copyAll}
              </ActionButton>
            )}
          </div>
          {view === "bibliography" &&
            (project.items.length === 0 ? (
              <div className={styles.empty}>
                <p>{c.bibEmpty}</p>
                <ActionButton variant="primary" onClick={() => goTo("source")}>
                  <Plus size={15} aria-hidden="true" /> {c.addSourceHeading}
                </ActionButton>
              </div>
            ) : (
              <>
                <div className={styles.bibTools}>
                  {formSettings}
                  <div className={styles.exportGroup}>
                    <CustomSelect
                      variant="basic"
                      label={c.exportFormat}
                      layout="stacked"
                      value={exportFormat}
                      onChange={(format) => setExportFormat(format as ExportFormat)}
                      options={exportFormats}
                    />
                    <ActionButton
                      variant="primary"
                      onClick={downloadBibliography}
                      loading={exporting}
                    >
                      <Download size={15} aria-hidden="true" />{" "}
                      {exporting ? c.exporting : c.download}
                    </ActionButton>
                  </div>
                </div>
                <div className={styles.filters}>
                  <TextField
                    variant="basic"
                    name="reference-search"
                    type="search"
                    label={c.searchRefs}
                    placeholder={c.searchRefsPlaceholder}
                    value={bibSearch}
                    onChange={(event) => setBibSearch(event.target.value)}
                  />
                  <CustomSelect
                    variant="basic"
                    label={c.sourceType}
                    layout="stacked"
                    value={bibTypeFilter}
                    onChange={setBibTypeFilter}
                    options={[
                      { value: "all", label: c.allTypes },
                      ...SOURCE_TYPE_OPTIONS,
                    ]}
                  />
                  {chapters.length > 0 && (
                    <CustomSelect
                      variant="basic"
                      label={c.chapterOrTag}
                      layout="stacked"
                      value={activeChapter}
                      onChange={setBibChapterFilter}
                      options={[
                        { value: "all", label: c.allChapters },
                        ...chapters.map((chapter) => ({
                          value: chapter,
                          label: chapter,
                        })),
                      ]}
                    />
                  )}
                </div>
                {visibleIds.length === 0 && (
                  <div className={styles.empty}>
                    <p>{c.noMatchingRefs}</p>
                    <ActionButton
                      onClick={() => {
                        setBibSearch("");
                        setBibTypeFilter("all");
                        setBibChapterFilter("all");
                      }}
                    >
                      {c.clearFilters}
                    </ActionButton>
                  </div>
                )}
                {visibleIds.length > 0 && (
                  <div className={styles.references} aria-label={c.referencesAria}>
                    {visibleIds.map((id) => {
                      const item = references.get(id);
                      const output = bibliography.byId[id];
                      if (!item || !output) return null;
                      const issue = evaluateCitationItem(item).find(
                        (entry) => entry.severity !== "info"
                      );
                      return (
                        <article className={styles.bibCard} key={id}>
                          <div
                            className={styles.formattedCitation}
                            dangerouslySetInnerHTML={{ __html: output.bibliographyHtml }}
                          />
                          {(item._chapter ||
                            duplicateIds.has(id) ||
                            issue ||
                            item._verified) && (
                            <div className={styles.toolbarGroup}>
                              {item._chapter && (
                                <span className={styles.tag}>{item._chapter}</span>
                              )}
                              {duplicateIds.has(id) && (
                                <span className={styles.warningPill}>
                                  <AlertTriangle size={14} aria-hidden="true" />{" "}
                                  {c.possibleDuplicate}
                                </span>
                              )}
                              {issue && (
                                <span className={styles.warningPill}>
                                  <AlertTriangle size={14} aria-hidden="true" />{" "}
                                  {issue.message}
                                </span>
                              )}
                              {item._verified && (
                                <span className={styles.verified}>
                                  <CheckCircle2 size={14} aria-hidden="true" />{" "}
                                  {c.metadataMatched}
                                </span>
                              )}
                            </div>
                          )}
                          <div className={styles.toolbarRow}>
                            <ActionButton
                              size="sm"
                              onClick={() => copyText(output.inTextParenthetical)}
                              aria-label={c.copyInTextAria.replace("{title}", item.title)}
                            >
                              <Copy size={13} aria-hidden="true" />{" "}
                              {output.inTextParenthetical}
                            </ActionButton>
                            <div className={styles.toolbarGroup}>
                              <ActionButton
                                size="sm"
                                onClick={() =>
                                  copyText(
                                    output.bibliographyText,
                                    output.bibliographyHtml
                                  )
                                }
                              >
                                {c.copyReference}
                              </ActionButton>
                              <ActionButton
                                size="sm"
                                onClick={() => openDraft(item, true)}
                                aria-label={c.editRefAria.replace("{title}", item.title)}
                              >
                                {c.editBtn}
                              </ActionButton>
                              <ActionButton
                                size="sm"
                                iconOnly
                                dangerHover
                                aria-label={c.deleteRefAria.replace(
                                  "{title}",
                                  item.title
                                )}
                                onClick={() => {
                                  setConfirmation({
                                    title: c.deleteRefTitle,
                                    description: item.title,
                                    label: c.deleteRefLabel,
                                    action: () => {
                                      updateProject((entry) => ({
                                        ...entry,
                                        items: entry.items.filter(
                                          (reference) => reference.id !== id
                                        ),
                                      }));
                                      if (editingBibId === id) resetDraft();
                                      showSnackbar(c.refDeleted, "info");
                                      goTo("bibliography");
                                    },
                                  });
                                }}
                              >
                                <Trash2 size={14} aria-hidden="true" />
                              </ActionButton>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
                <p className={styles.muted} role="status">
                  {c.showingRefs
                    .replace("{visible}", String(visibleIds.length))
                    .replace("{totalText}", formatReferenceCount(project.items.length))}
                </p>
              </>
            ))}
        </section>

        <section
          className={styles.panel}
          hidden={view !== "projects"}
          id="citation-workspace-panel-projects"
          role="tabpanel"
          aria-labelledby="citation-workspace-tab-projects"
        >
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>{c.projectsHeading}</h2>
            <ActionButton
              variant="primary"
              disabled={detached}
              onClick={() =>
                switchProject(
                  createEmptyProject(
                    c.newProjectName.replace("{n}", String(store.projects.length + 1))
                  ),
                  true
                )
              }
            >
              <Plus size={15} aria-hidden="true" /> {c.newProjectBtn}
            </ActionButton>
          </div>
          <div className={styles.grid2}>
            <div className={styles.editorFields}>
              {store.projects.map((entry) => (
                <ActionButton
                  className={styles.projectButton}
                  key={entry.id}
                  aria-pressed={entry.id === project.id}
                  disabled={detached}
                  onClick={() => switchProject(entry)}
                >
                  <span>{entry.name || c.untitledProject}</span>
                  <small>{formatReferenceCount(entry.items.length)}</small>
                </ActionButton>
              ))}
              <TextField
                variant="basic"
                name="project-name"
                label={c.activeProjectName}
                value={project.name}
                onChange={(event) =>
                  updateProject((entry) => ({ ...entry, name: event.target.value }))
                }
              />
            </div>
            <div className={styles.editorFields}>
              <div className={styles.preview}>
                <h3>{c.refQuality}</h3>
                {project.items.length > 0 ? (
                  <div className={styles.toolbarRow}>
                    <strong className={styles.score}>{quality.score}%</strong>
                    <span className={styles.muted}>
                      {warningCount === 1
                        ? c.issuesToReviewOne
                        : c.issuesToReviewMany.replace("{n}", String(warningCount))}
                    </span>
                  </div>
                ) : (
                  <p className={styles.muted}>{c.qualityEmpty}</p>
                )}
              </div>
              <DropArea
                variant="compact"
                title={c.importCustomCsl}
                accept=".csl,application/xml,text/xml"
                onFiles={uploadStyle}
                privacyLabel={false}
                showBackgroundShapes={false}
              />
              <div>
                <ActionButton
                  variant="danger"
                  disabled={detached}
                  onClick={() =>
                    setConfirmation({
                      title: c.clearDataTitle,
                      description: c.clearDataDesc,
                      label: c.clearDataLabel,
                      action: () => {
                        void clearCitationStore().then(() => {
                          setStore(createDefaultCitationStore());
                          resetDraft();
                          setQuery("");
                          setCandidates([]);
                          setLookupError("");
                          setImportText("");
                          setImportError("");
                          setBulkDoiText("");
                          setBulkError("");
                          setBibSearch("");
                          setBibTypeFilter("all");
                          setBibChapterFilter("all");
                          setInputMode("lookup");
                          goTo("source");
                          showSnackbar(c.dataCleared, "info");
                        });
                      },
                    })
                  }
                >
                  <Trash2 size={15} aria-hidden="true" /> {c.clearDataLabel}
                </ActionButton>
              </div>
            </div>
          </div>
        </section>
      </div>

      <CitationGuide />
      <ConfirmDialog
        open={confirmation !== null}
        onClose={() => setConfirmation(null)}
        title={confirmation?.title ?? ""}
        description={confirmation?.description}
        confirmLabel={confirmation?.label ?? ""}
        onConfirm={() => {
          setConfirmation(null);
          confirmation?.action();
        }}
      />
      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}

function CitationOutput({
  output,
  onCopy,
  labels,
}: {
  output: FormattedCitationOutput;
  onCopy: (text: string, html?: string) => void;
  labels: Dictionary["citationGenerator"]["workspace"]["output"];
}) {
  return (
    <div className={styles.output}>
      <div className={styles.outputCard}>
        <h4>{labels.referenceEntry}</h4>
        <div
          className={styles.formattedCitation}
          dangerouslySetInnerHTML={{ __html: output.bibliographyHtml }}
        />
        <ActionButton
          size="sm"
          onClick={() => onCopy(output.bibliographyText, output.bibliographyHtml)}
        >
          <Copy size={14} aria-hidden="true" /> {labels.copyReference}
        </ActionButton>
      </div>
      {(
        [
          [labels.parenthetical, output.inTextParenthetical],
          [labels.narrative, output.inTextNarrative],
          [labels.footnote, output.footnoteText, output.footnoteHtml],
        ] as const
      )
        .filter(([, text]) => Boolean(text))
        .map(([label, text, html]) => (
          <div className={styles.outputCard} key={label}>
            <h4>{label}</h4>
            <p>{text}</p>
            <ActionButton
              size="sm"
              iconOnly
              aria-label={labels.copyCitationAria.replace("{label}", label.toLowerCase())}
              onClick={() => onCopy(text!, html)}
            >
              <Copy size={14} aria-hidden="true" />
            </ActionButton>
          </div>
        ))}
    </div>
  );
}
