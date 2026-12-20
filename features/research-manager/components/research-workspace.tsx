"use client";

import { useToolFile } from "@/hooks/use-tool-file";
import { ConfirmFileRestore } from "@/components/ui/confirm-file-restore";
import { NumberInput } from "@/components/ui/number-input";
import { Checkbox } from "@/components/ui/checkbox";
import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Compass,
  Copy,
  Download,
  FileText,
  FolderOpen,
  GitBranch,
  LayoutGrid,
  LibraryBig,
  List,
  PanelLeft,
  PanelRight,
  Plus,
  Star,
  Table2,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { CustomSelect } from "@/components/ui/custom-select";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { TextAreaField, TextField } from "@/components/ui/text-field";
import { useSnackbar } from "@/hooks/use-snackbar";
import { useI18n } from "@/lib/i18n/context";
import {
  formatBibliographyBatch,
  formatSingleCitation,
} from "../../citation-generator/lib/csl-engine";
import { BUILTIN_CITATION_STYLES } from "../../citation-generator/lib/csl-styles";
import {
  exportToBibtex,
  exportToDocxBlob,
  exportToRis,
  exportToStrictCslJson,
  parseBibtex,
  parseRis,
} from "../../citation-generator/lib/import-export";
import { detectCitationInput } from "../../citation-generator/lib/input-detector";
import { createCitationId } from "../../citation-generator/lib/normalizer";
import {
  lookupByDoi,
  lookupByIsbn,
  lookupByPmid,
  lookupByUrl,
} from "../../citation-generator/lib/providers";
import { evaluateCitationItem } from "../../citation-generator/lib/quality";
import type { CslItem } from "../../citation-generator/lib/types";
import {
  computeProjectStats,
  createDemoWorkspace,
  createEmptyProject,
  createEmptyWorkspace,
  createMatrixFromTemplate,
  cslToResearchReference,
  exportMatrixToCsv,
  exportMatrixToMarkdown,
  exportMatrixToPdf,
  exportResearchWorkspaceJson,
  filterSmartCollection,
  findDuplicateReference,
  makeId,
  MATRIX_TEMPLATES,
  parseAndRestoreResearchJson,
  searchOpenAlexWorks,
  type DiscoveryWork,
  type SmartCollectionId,
} from "../lib/engine";
import {
  clearResearchWorkspace,
  loadPdfAttachment,
  loadResearchWorkspace,
  savePdfAttachment,
  saveResearchWorkspace,
} from "../lib/storage";
import type {
  AnnotationColor,
  LibraryViewMode,
  ReadingStatus,
  ResearchNodeKind,
  ResearchReference,
  ResearchWorkspaceData,
} from "../lib/types";
import styles from "../styles.module.css";

type ActiveArea =
  | "dashboard"
  | "library"
  | "reader"
  | "notes"
  | "matrix"
  | "map"
  | "bibliography"
  | "chapters"
  | "discovery"
  | "trash";

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function formatAuthorsShort(csl: CslItem): string {
  if (!csl.author || csl.author.length === 0) return "Unknown author";
  const first = csl.author[0];
  const name = first.literal || first.family || first.given || "Unknown";
  return csl.author.length > 1 ? `${name} et al.` : name;
}

export function ResearchWorkspace() {
  const { locale, t: dict } = useI18n();
  const copy = dict.researchManager;

  const [ws, setWs] = useState<ResearchWorkspaceData>(createEmptyWorkspace);
  const [area, setArea] = useState<ActiveArea>("dashboard");
  const [viewMode, setViewMode] = useState<LibraryViewMode>("table");
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [selectedRefId, setSelectedRefId] = useState<string | null>(null);
  const [selectedCollectionId, setSelectedCollectionId] = useState<string | null>(null);
  const [smartFilter, setSmartFilter] = useState<SmartCollectionId | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<ReadingStatus | "all">("all");
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  // Import / Add Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [addTab, setAddTab] = useState<"lookup" | "bibtex" | "manual">("lookup");
  const [lookupInput, setLookupInput] = useState("");
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupPreview, setLookupPreview] = useState<CslItem | null>(null);
  const [dupWarning, setDupWarning] = useState<ResearchReference | null>(null);
  const [importText, setImportText] = useState("");
  const [manualTitle, setManualTitle] = useState("");
  const [manualAuthor, setManualAuthor] = useState("");
  const [manualYear, setManualYear] = useState("");
  const [manualJournal, setManualJournal] = useState("");
  const [manualDoi, setManualDoi] = useState("");

  // PDF Reader state
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [annotText, setAnnotText] = useState("");
  const [annotNote, setAnnotNote] = useState("");
  const [annotPage, setAnnotPage] = useState("1");
  const [annotColor, setAnnotColor] = useState<AnnotationColor>("yellow");

  // Discovery state
  const [discQuery, setDiscQuery] = useState("");
  const [discBusy, setDiscBusy] = useState(false);
  const [discError, setDiscError] = useState<string | null>(null);
  const [discResults, setDiscResults] = useState<DiscoveryWork[]>([]);

  // Research Map drag state
  const mapRef = useRef<HTMLDivElement | null>(null);
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const [newNodeLabel, setNewNodeLabel] = useState("");
  const [newNodeKind, setNewNodeKind] = useState<ResearchNodeKind>("theme");

  // Notes draft
  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [noteQuoteType, setNoteQuoteType] = useState<
    "general" | "direct" | "paraphrase" | "interpretation"
  >("general");
  const [noteRefId, setNoteRefId] = useState("");

  useEffect(() => {
    const loaded = loadResearchWorkspace();
    if (loaded) setWs(loaded);
  }, []);

  const updateWs = (updater: (prev: ResearchWorkspaceData) => ResearchWorkspaceData) => {
    setWs((prev) => {
      const next = updater(prev);
      saveResearchWorkspace(next);
      return next;
    });
  };

  const project = ws.projects.find((p) => p.id === ws.activeProjectId) ?? ws.projects[0];

  const updateProject = (updater: (prev: typeof project) => typeof project) => {
    updateWs((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === project.id ? { ...updater(p), updatedAt: new Date().toISOString() } : p
      ),
    }));
  };

  const notify = (msg: string) => {
    showSnackbar(msg, "info");
  };

  const projectRefs = useMemo(
    () =>
      project.referenceIds
        .map((id) => ws.references[id])
        .filter((r): r is ResearchReference => Boolean(r)),
    [project.referenceIds, ws.references]
  );

  const filteredRefs = useMemo(() => {
    let list = projectRefs;
    if (smartFilter) {
      list = filterSmartCollection(list, smartFilter, ws.annotations);
    }
    if (selectedCollectionId) {
      list = list.filter((r) => r.collectionIds.includes(selectedCollectionId));
    }
    if (statusFilter !== "all") {
      list = list.filter((r) => r.readingStatus === statusFilter);
    }
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (r) =>
          r.csl.title.toLowerCase().includes(q) ||
          formatAuthorsShort(r.csl).toLowerCase().includes(q) ||
          (r.csl.DOI?.toLowerCase().includes(q) ?? false) ||
          r.tags.some((tg) => tg.toLowerCase().includes(q))
      );
    }
    return list;
  }, [
    projectRefs,
    searchQuery,
    selectedCollectionId,
    smartFilter,
    statusFilter,
    ws.annotations,
  ]);

  const selectedRef = selectedRefId ? (ws.references[selectedRefId] ?? null) : null;
  const stats = useMemo(
    () => computeProjectStats(project, ws.references),
    [project, ws.references]
  );

  // Load PDF attachment into ObjectURL when opening reader
  useEffect(() => {
    let activeUrl: string | null = null;
    if (area !== "reader" || !selectedRef?.hasPdfAttachment) {
      setPdfUrl(null);
      return;
    }
    loadPdfAttachment(selectedRef.id)
      .then((blob) => {
        if (blob) {
          activeUrl = URL.createObjectURL(blob);
          setPdfUrl(activeUrl);
        }
      })
      .catch(() => setPdfUrl(null));
    return () => {
      if (activeUrl) URL.revokeObjectURL(activeUrl);
    };
  }, [area, selectedRef]);

  const addCslToProject = (csl: CslItem) => {
    const newRef = cslToResearchReference(csl);
    updateWs((prev) => ({
      ...prev,
      references: { ...prev.references, [newRef.id]: newRef },
      projects: prev.projects.map((p) =>
        p.id === project.id ? { ...p, referenceIds: [newRef.id, ...p.referenceIds] } : p
      ),
      onboardingDismissed: true,
    }));
    setSelectedRefId(newRef.id);
    notify(copy.referenceAddedToProject);
  };

  const handleLookup = async () => {
    if (!lookupInput.trim()) return;
    setLookupBusy(true);
    setLookupError(null);
    setLookupPreview(null);
    setDupWarning(null);
    try {
      const detected = detectCitationInput(lookupInput);
      const res =
        detected.kind === "doi"
          ? await lookupByDoi(detected.normalized)
          : detected.kind === "isbn"
            ? await lookupByIsbn(detected.normalized)
            : detected.kind === "pmid"
              ? await lookupByPmid(detected.normalized)
              : detected.kind === "url"
                ? await lookupByUrl(detected.normalized)
                : { items: [] };
      if (res.items.length === 0) {
        setLookupError(copy.noMetadataFoundTryManual);
      } else {
        const item = res.items[0];
        setLookupPreview(item);
        setDupWarning(findDuplicateReference(item, projectRefs));
      }
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : "Lookup failed");
    } finally {
      setLookupBusy(false);
    }
  };

  const handleImportBibRis = () => {
    const txt = importText.trim();
    if (!txt) return;
    const items = txt.includes("TY  -") ? parseRis(txt) : parseBibtex(txt);
    if (items.length === 0) {
      notify(copy.noValidBibtexOrRis);
      return;
    }
    updateWs((prev) => {
      const nextRefs = { ...prev.references };
      const addedIds: string[] = [];
      for (const item of items) {
        const r = cslToResearchReference(item);
        nextRefs[r.id] = r;
        addedIds.push(r.id);
      }
      return {
        ...prev,
        references: nextRefs,
        projects: prev.projects.map((p) =>
          p.id === project.id
            ? { ...p, referenceIds: [...addedIds, ...p.referenceIds] }
            : p
        ),
        onboardingDismissed: true,
      };
    });
    setImportText("");
    setShowAddModal(false);
    notify(copy.referencesImported.replace("{count}", () => String(items.length)));
  };

  const bibBatch = useMemo(
    () =>
      formatBibliographyBatch(
        projectRefs.map((r) => r.csl),
        project.preferredStyleId,
        locale === "id" ? "id-ID" : "en-US"
      ),
    [locale, project.preferredStyleId, projectRefs]
  );

  const gridClass = [
    styles.workspaceGrid,
    !leftOpen && !rightOpen
      ? styles.workspaceGridFocus
      : !leftOpen
        ? styles.workspaceGridNoLeft
        : !rightOpen
          ? styles.workspaceGridNoRight
          : "",
  ]
    .filter(Boolean)
    .join(" ");

  async function restoreBackup(f: File) {
    try {
      const restored = parseAndRestoreResearchJson(await f.text());
      setWs(restored);
      saveResearchWorkspace(restored);
      notify(copy.workspaceRestored);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Invalid backup");
    }
  }

  async function attachPendingPdf(f: File) {
    if (!selectedRef) return;
    await savePdfAttachment(selectedRef.id, f);
    updateWs((prev) => ({
      ...prev,
      references: {
        ...prev.references,
        [selectedRef.id]: {
          ...selectedRef,
          hasPdfAttachment: true,
          pdfFileName: f.name,
        },
      },
    }));
    notify(copy.pdfAttachedLocally);
  }

  const [pendingPdf, setPendingPdf] = useState<File>();
  const [incomingBackup, setIncomingBackup] = useState<File>();
  useToolFile("research-citation-manager", (file, mode) => {
    if (mode === "backup") setIncomingBackup(file);
    else if (mode === "bibliography") {
      void file
        .text()
        .then((text) => {
          setImportText(text);
          setAddTab("bibtex");
          setShowAddModal(true);
        })
        .catch(() => notify(dict.common.importFileError));
    } else {
      setPendingPdf(file);
      setArea("library");
    }
  });

  const isEmptyState =
    projectRefs.length === 0 && !ws.onboardingDismissed && area === "dashboard";

  return (
    <div className={`workspace-page page-width ${styles.shell}`}>
      <ConfirmFileRestore
        file={incomingBackup}
        onClose={() => setIncomingBackup(undefined)}
        onRestore={(file) => void restoreBackup(file)}
      />
      {pendingPdf && (
        <div className={styles.toolbar}>
          <p role="status">
            {pendingPdf.name} · {dict.common.chooseFileDestination}
          </p>
          {selectedRef && (
            <button
              type="button"
              className={styles.btn}
              onClick={() => {
                void attachPendingPdf(pendingPdf)
                  .then(() => setPendingPdf(undefined))
                  .catch(() => notify(dict.common.importFileError));
              }}
            >
              {selectedRef.hasPdfAttachment ? copy.replacePdf : copy.attachPdf} ·{" "}
              {selectedRef.csl.title}
            </button>
          )}
          <button
            type="button"
            className={styles.btn}
            onClick={() => setPendingPdf(undefined)}
          >
            {dict.common.cancel}
          </button>
        </div>
      )}
      <ToolHeader
        title={copy.researchCitationManager}
        toolSlug="research-citation-manager"
        icon={<LibraryBig size={22} />}
      />

      {/* Top Toolbar */}
      <div className={styles.topbar}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <ActionButton
            iconOnly
            size="sm"
            variant="secondary"
            onClick={() => setLeftOpen((v) => !v)}
            aria-label={copy.toggleSidebar}
          >
            <PanelLeft size={15} />
          </ActionButton>

          <CustomSelect
            variant="compact"
            ariaLabel={copy.researchProject}
            value={project.id}
            onChange={(value) =>
              updateWs((prev) => ({ ...prev, activeProjectId: value }))
            }
            options={ws.projects.map((p) => ({ value: p.id, label: p.title }))}
          />

          <ActionButton
            size="sm"
            variant="secondary"
            onClick={() => {
              const np = createEmptyProject(`${copy.project} ${ws.projects.length + 1}`);
              updateWs((prev) => ({
                ...prev,
                activeProjectId: np.id,
                projects: [...prev.projects, np],
              }));
            }}
          >
            <Plus size={14} /> {copy.newProject}
          </ActionButton>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <TextField
            variant="compact"
            type="search"
            hideLabel
            label={copy.searchReferences}
            fieldClassName={styles.searchField}
            placeholder={copy.searchReferencesPlaceholder}
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              if (area === "dashboard" && e.target.value.trim()) setArea("library");
            }}
          />

          <CustomSelect
            variant="compact"
            ariaLabel={copy.citationStyle}
            value={project.preferredStyleId}
            onChange={(value) =>
              updateProject((p) => ({ ...p, preferredStyleId: value }))
            }
            options={BUILTIN_CITATION_STYLES.map((st) => ({
              value: st.id,
              label: st.name,
            }))}
          />

          <ActionButton size="sm" variant="primary" onClick={() => setShowAddModal(true)}>
            <Plus size={15} /> {copy.addReference}
          </ActionButton>

          <ActionButton
            iconOnly
            size="sm"
            variant="secondary"
            onClick={() => setRightOpen((v) => !v)}
            aria-label={copy.toggleInspector}
          >
            <PanelRight size={15} />
          </ActionButton>
        </div>
      </div>

      {/* 3-Panel Workspace */}
      <div className={gridClass}>
        {/* Left Sidebar */}
        {leftOpen && (
          <aside
            className={`${styles.sidebar} ${styles.leftDesktop}`}
            aria-label={copy.researchNavigation}
          >
            {(
              [
                ["dashboard", copy.projectDashboard, LayoutGrid],
                ["library", `${copy.allReferences} (${projectRefs.length})`, BookOpen],
                ["reader", copy.pdfReader, FileText],
                ["notes", `${copy.researchNotes} (${project.notes.length})`, FileText],
                ["matrix", copy.literatureMatrix, Table2],
                ["map", copy.researchMap, GitBranch],
                ["bibliography", copy.bibliography, BookOpen],
                ["chapters", copy.thesisChapters, FolderOpen],
                ["discovery", copy.paperDiscovery, Compass],
                ["trash", `${copy.trash} (${ws.trashIds.length})`, Trash2],
              ] as const
            ).map(([id, lbl, Icon]) => (
              <button
                key={id}
                type="button"
                className={`${styles.navBtn} ${area === id && !selectedCollectionId && !smartFilter ? styles.navBtnActive : ""}`}
                onClick={() => {
                  setArea(id);
                  setSelectedCollectionId(null);
                  setSmartFilter(null);
                }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                  <Icon size={15} />
                  {lbl}
                </span>
              </button>
            ))}

            <div style={{ borderTop: "1px solid var(--border)", paddingTop: 10 }}>
              <div
                style={{
                  fontSize: "0.72rem",
                  fontWeight: 800,
                  color: "var(--muted)",
                  marginBottom: 6,
                }}
              >
                {copy.collections}
              </div>
              {project.collections.map((col) => (
                <button
                  key={col.id}
                  type="button"
                  className={`${styles.navBtn} ${selectedCollectionId === col.id ? styles.navBtnActive : ""}`}
                  onClick={() => {
                    setArea("library");
                    setSmartFilter(null);
                    setSelectedCollectionId(col.id);
                  }}
                >
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: 4,
                        background: col.color,
                      }}
                    />
                    {col.name}
                  </span>
                </button>
              ))}
            </div>

            <div style={{ borderTop: "1px solid var(--border)", paddingTop: 10 }}>
              <div
                style={{
                  fontSize: "0.72rem",
                  fontWeight: 800,
                  color: "var(--muted)",
                  marginBottom: 6,
                }}
              >
                {copy.smartCollections}
              </div>
              {(
                [
                  ["unread", copy.unreadPapers],
                  ["missing_metadata", copy.missingMetadata],
                  ["last_5_years", copy.last5Years],
                  ["cited_in_notes", copy.citedInNotes],
                ] as const
              ).map(([sid, lbl]) => (
                <button
                  key={sid}
                  type="button"
                  className={`${styles.navBtn} ${smartFilter === sid ? styles.navBtnActive : ""}`}
                  onClick={() => {
                    setArea("library");
                    setSelectedCollectionId(null);
                    setSmartFilter(sid);
                  }}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div
              style={{
                borderTop: "1px solid var(--border)",
                paddingTop: 10,
                display: "flex",
                flexDirection: "column",
                gap: 6,
              }}
            >
              <button
                type="button"
                className={styles.btn}
                onClick={() =>
                  triggerDownload(
                    new Blob([exportResearchWorkspaceJson(ws)], {
                      type: "application/json",
                    }),
                    `ramupod-research-backup-${new Date().toISOString().slice(0, 10)}.json`
                  )
                }
              >
                <Download size={13} /> {copy.backupJson}
              </button>
              <label className={styles.btn} style={{ cursor: "pointer" }}>
                <Upload size={13} /> {copy.restoreJson}
                <input
                  type="file"
                  accept=".json,application/json"
                  hidden
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    event.currentTarget.value = "";
                    if (file) void restoreBackup(file);
                  }}
                />
              </label>
            </div>
          </aside>
        )}

        {/* Main Content */}
        <main className={styles.mainPanel}>
          {isEmptyState ? (
            <div
              style={{
                textAlign: "center",
                padding: "32px 16px",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 14,
              }}
            >
              <svg
                width="160"
                height="100"
                viewBox="0 0 160 100"
                fill="none"
                aria-hidden="true"
              >
                <rect
                  x="16"
                  y="18"
                  width="74"
                  height="66"
                  rx="12"
                  fill="var(--palette-lime)"
                  stroke="var(--ink)"
                  strokeWidth="2"
                />
                <rect
                  x="44"
                  y="10"
                  width="84"
                  height="72"
                  rx="14"
                  fill={BRAND_COLORS.surface}
                  stroke="var(--ink)"
                  strokeWidth="2"
                />
                <rect
                  x="56"
                  y="24"
                  width="46"
                  height="8"
                  rx="4"
                  fill="var(--palette-orange)"
                />
                <rect x="56" y="38" width="58" height="8" rx="4" fill="var(--muted)" />
                <circle
                  cx="128"
                  cy="26"
                  r="14"
                  fill="var(--palette-lilac)"
                  stroke="var(--ink)"
                  strokeWidth="2"
                />
              </svg>
              <h2 style={{ margin: 0, fontSize: "1.45rem", fontWeight: 900 }}>
                {copy.goodResearchStartsHere}
              </h2>
              <p
                style={{
                  margin: 0,
                  maxWidth: 460,
                  color: "var(--muted)",
                  fontSize: "0.92rem",
                }}
              >
                {copy.collectPapersConnectIdeasOrganize}
              </p>
              <div
                style={{
                  display: "flex",
                  gap: 10,
                  flexWrap: "wrap",
                  justifyContent: "center",
                }}
              >
                <button
                  type="button"
                  className={styles.primaryBtn}
                  onClick={() => setShowAddModal(true)}
                >
                  <Plus size={15} /> {copy.importReferences}
                </button>
                <button
                  type="button"
                  className={styles.btn}
                  onClick={() => {
                    const demo = createDemoWorkspace();
                    setWs(demo);
                    saveResearchWorkspace(demo);
                  }}
                >
                  <FolderOpen size={15} /> {copy.exploreDemoProject}
                </button>
              </div>
            </div>
          ) : area === "dashboard" ? (
            <>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 8,
                }}
              >
                <div>
                  <h2 style={{ margin: 0, fontSize: "1.2rem", fontWeight: 900 }}>
                    {project.title}
                  </h2>
                  {project.researchQuestion && (
                    <p
                      style={{
                        margin: "4px 0 0",
                        fontSize: "0.86rem",
                        color: "var(--muted)",
                      }}
                    >
                      {project.researchQuestion}
                    </p>
                  )}
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    type="button"
                    className={styles.btn}
                    onClick={() => setArea("matrix")}
                  >
                    {copy.openMatrix}
                  </button>
                  <button
                    type="button"
                    className={styles.btn}
                    onClick={() => setArea("bibliography")}
                  >
                    {copy.bibliography}
                  </button>
                </div>
              </div>

              <div className={styles.bentoStats}>
                <div className={styles.statCard}>
                  <div
                    style={{
                      fontSize: "0.75rem",
                      color: "var(--muted)",
                      fontWeight: 700,
                    }}
                  >
                    {copy.totalReferences}
                  </div>
                  <div className={styles.statNum}>{stats.totalReferences}</div>
                </div>
                <div className={styles.statCard}>
                  <div
                    style={{
                      fontSize: "0.75rem",
                      color: "var(--muted)",
                      fontWeight: 700,
                    }}
                  >
                    {copy.unreadReading}
                  </div>
                  <div className={styles.statNum}>
                    {stats.unreadCount} / {stats.readingCount}
                  </div>
                </div>
                <div className={styles.statCard}>
                  <div
                    style={{
                      fontSize: "0.75rem",
                      color: "var(--muted)",
                      fontWeight: 700,
                    }}
                  >
                    {copy.completed}
                  </div>
                  <div className={styles.statNum}>{stats.completedCount}</div>
                </div>
                <div className={styles.statCard}>
                  <div
                    style={{
                      fontSize: "0.75rem",
                      color: "var(--muted)",
                      fontWeight: 700,
                    }}
                  >
                    {copy.citedNotes}
                  </div>
                  <div className={styles.statNum}>
                    {stats.citedCount} / {stats.notesCount}
                  </div>
                </div>
                <div className={styles.statCard}>
                  <div
                    style={{
                      fontSize: "0.75rem",
                      color: "var(--muted)",
                      fontWeight: 700,
                    }}
                  >
                    {copy.matrixRowsFilled}
                  </div>
                  <div className={styles.statNum}>{stats.matrixCompletedRows}</div>
                </div>
              </div>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <Link
                  href="/tools/citation-generator"
                  className={styles.btn}
                  style={{ textDecoration: "none" }}
                >
                  {copy.openStandaloneCitationGenerator}
                </Link>
                <button
                  type="button"
                  className={styles.btn}
                  style={{ color: "var(--error)" }}
                  onClick={() => {
                    clearResearchWorkspace();
                    const fresh = createEmptyWorkspace();
                    setWs(fresh);
                  }}
                >
                  {copy.resetWorkspace}
                </button>
              </div>
            </>
          ) : area === "library" ? (
            <>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 8,
                }}
              >
                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <CustomSelect
                    variant="compact"
                    ariaLabel={copy.allReadingStatuses}
                    value={statusFilter}
                    onChange={(value) => setStatusFilter(value as ReadingStatus | "all")}
                    options={[
                      { value: "all", label: copy.allReadingStatuses },
                      { value: "to_read", label: copy.toRead },
                      { value: "reading", label: copy.reading },
                      { value: "completed", label: copy.completedProgress },
                      { value: "needs_review", label: copy.needsReview },
                    ]}
                  />
                </div>

                <div style={{ display: "flex", gap: 4 }}>
                  <button
                    type="button"
                    className={styles.btn}
                    onClick={() => setViewMode("table")}
                    aria-label={copy.tableView}
                  >
                    <Table2 size={14} />
                  </button>
                  <button
                    type="button"
                    className={styles.btn}
                    onClick={() => setViewMode("list")}
                    aria-label={copy.listView}
                  >
                    <List size={14} />
                  </button>
                  <button
                    type="button"
                    className={styles.btn}
                    onClick={() => setViewMode("card")}
                    aria-label={copy.cardView}
                  >
                    <LayoutGrid size={14} />
                  </button>
                </div>
              </div>

              {filteredRefs.length === 0 ? (
                <p style={{ color: "var(--muted)" }}>
                  {copy.noReferencesMatchYourFilters}
                </p>
              ) : viewMode === "table" ? (
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>{copy.title}</th>
                        <th>{copy.author}</th>
                        <th>{copy.year}</th>
                        <th>{copy.status}</th>
                        <th>{copy.actions}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredRefs.map((r) => (
                        <tr
                          key={r.id}
                          style={{
                            background:
                              selectedRefId === r.id
                                ? "var(--control-hover-bg)"
                                : undefined,
                            cursor: "pointer",
                          }}
                          onClick={() => setSelectedRefId(r.id)}
                        >
                          <td style={{ fontWeight: 700 }}>{r.csl.title}</td>
                          <td>{formatAuthorsShort(r.csl)}</td>
                          <td>{r.csl.issued?.["date-parts"]?.[0]?.[0] ?? "-"}</td>
                          <td>
                            <span className={styles.badge}>
                              {r.readingStatus.replace("_", " ")}
                            </span>
                          </td>
                          <td>
                            <button
                              type="button"
                              className={styles.btn}
                              style={{
                                minHeight: 26,
                                padding: "2px 8px",
                                fontSize: "0.74rem",
                              }}
                              onClick={(e) => {
                                e.stopPropagation();
                                const fmt = formatSingleCitation(
                                  r.csl,
                                  project.preferredStyleId,
                                  locale === "id" ? "id-ID" : "en-US"
                                );
                                navigator.clipboard?.writeText(fmt.inTextParenthetical);
                                notify(copy.inTextCitationCopied);
                              }}
                            >
                              <Copy size={12} /> {copy.cite}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns:
                      viewMode === "card"
                        ? "repeat(auto-fill, minmax(240px, 1fr))"
                        : "1fr",
                    gap: 10,
                  }}
                >
                  {filteredRefs.map((r) => (
                    <div
                      key={r.id}
                      className={styles.statCard}
                      style={{
                        cursor: "pointer",
                        borderColor: selectedRefId === r.id ? "var(--ink)" : undefined,
                      }}
                      onClick={() => setSelectedRefId(r.id)}
                    >
                      <div style={{ fontWeight: 800, fontSize: "0.92rem" }}>
                        {r.csl.title}
                      </div>
                      <div
                        style={{
                          fontSize: "0.78rem",
                          color: "var(--muted)",
                          marginTop: 4,
                        }}
                      >
                        {formatAuthorsShort(r.csl)} (
                        {r.csl.issued?.["date-parts"]?.[0]?.[0] ?? "n.d."})
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : area === "reader" ? (
            <>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 8,
                }}
              >
                <h2 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 800 }}>
                  {selectedRef ? selectedRef.csl.title : copy.pdfReadingWorkspace}
                </h2>
                {selectedRef && (
                  <label className={styles.btn} style={{ cursor: "pointer" }}>
                    <Upload size={14} />{" "}
                    {selectedRef.hasPdfAttachment ? copy.replacePdf : copy.attachPdf}
                    <input
                      type="file"
                      accept=".pdf,application/pdf"
                      hidden
                      onChange={(event) => {
                        const file = event.currentTarget.files?.[0];
                        event.currentTarget.value = "";
                        if (file) void attachPendingPdf(file);
                      }}
                    />
                  </label>
                )}
              </div>

              {pdfUrl ? (
                <iframe
                  src={pdfUrl}
                  title={copy.pdfReader}
                  style={{
                    width: "100%",
                    height: 500,
                    border: "1px solid var(--border)",
                    borderRadius: 12,
                  }}
                />
              ) : (
                <div className={styles.statCard}>
                  {selectedRef ? copy.attachAPdfFileTo : copy.selectAReferenceFromThe}
                </div>
              )}

              {selectedRef && (
                <div
                  className={styles.statCard}
                  style={{ display: "flex", flexDirection: "column", gap: 8 }}
                >
                  <strong>{copy.addAnnotationQuotation}</strong>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "90px 130px 1fr",
                      gap: 8,
                    }}
                  >
                    <NumberInput
                      min={1}
                      className={styles.input}
                      value={annotPage}
                      onChange={(e) => setAnnotPage(e.target.value)}
                      placeholder={copy.pageNumber}
                      aria-label={copy.pageNumber}
                    />
                    <CustomSelect
                      ariaLabel={locale === "id" ? "Warna anotasi" : "Annotation color"}
                      value={annotColor}
                      onChange={(value) => setAnnotColor(value as AnnotationColor)}
                      options={[
                        { value: "yellow", label: copy.yellowKey },
                        { value: "green", label: copy.greenEvidence },
                        { value: "pink", label: copy.pinkGap },
                        { value: "orange", label: copy.orangeMethod },
                        { value: "purple", label: copy.purpleTheory },
                      ]}
                    />
                    <TextField
                      className={styles.input}
                      placeholder={copy.selectedQuote}
                      value={annotText}
                      onChange={(e) => setAnnotText(e.target.value)}
                      standalone
                      aria-label={copy.selectedQuote}
                    />
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <TextField
                      className={styles.input}
                      placeholder={copy.yourComment}
                      value={annotNote}
                      onChange={(e) => setAnnotNote(e.target.value)}
                      standalone
                      aria-label={copy.yourComment}
                    />
                    <button
                      type="button"
                      className={styles.primaryBtn}
                      onClick={() => {
                        if (!annotText.trim() && !annotNote.trim()) return;
                        updateWs((prev) => ({
                          ...prev,
                          annotations: [
                            ...prev.annotations,
                            {
                              id: makeId("ann"),
                              referenceId: selectedRef.id,
                              pageNumber: parseInt(annotPage, 10) || 1,
                              selectedText: annotText.trim(),
                              note: annotNote.trim(),
                              color: annotColor,
                              type: "highlight",
                              createdAt: new Date().toISOString(),
                            },
                          ],
                        }));
                        setAnnotText("");
                        setAnnotNote("");
                      }}
                    >
                      {copy.save}
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : area === "notes" ? (
            <>
              <h2 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 800 }}>
                {copy.citationAwareResearchNotes}
              </h2>
              <div
                className={styles.statCard}
                style={{ display: "flex", flexDirection: "column", gap: 8 }}
              >
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 160px 180px",
                    gap: 8,
                  }}
                >
                  <TextField
                    className={styles.input}
                    placeholder={copy.noteTitle}
                    value={noteTitle}
                    onChange={(e) => setNoteTitle(e.target.value)}
                    standalone
                    aria-label={copy.noteTitle}
                  />
                  <CustomSelect
                    ariaLabel={locale === "id" ? "Jenis catatan" : "Note type"}
                    value={noteQuoteType}
                    onChange={(value) => setNoteQuoteType(value as typeof noteQuoteType)}
                    options={[
                      { value: "general", label: copy.generalNote },
                      { value: "direct", label: copy.directQuotation },
                      { value: "paraphrase", label: copy.paraphrase },
                      { value: "interpretation", label: copy.interpretation },
                    ]}
                  />
                  <CustomSelect
                    ariaLabel={copy.linkReferenceOptional}
                    value={noteRefId}
                    onChange={(value) => setNoteRefId(value)}
                    options={[
                      { value: "", label: copy.linkReferenceOptional },
                      ...projectRefs.map((r) => ({
                        value: String(r.id),
                        label: r.csl.title,
                      })),
                    ]}
                  />
                </div>
                <TextAreaField
                  className={styles.textarea}
                  placeholder={copy.writeFindingsSynthesisOrQuotations}
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  standalone
                  aria-label={copy.writeFindingsSynthesisOrQuotations}
                />
                <button
                  type="button"
                  className={styles.primaryBtn}
                  style={{ alignSelf: "flex-start" }}
                  onClick={() => {
                    if (!noteTitle.trim() && !noteContent.trim()) return;
                    updateProject((p) => ({
                      ...p,
                      notes: [
                        {
                          id: makeId("note"),
                          projectId: p.id,
                          kind: noteRefId ? "source" : "independent",
                          referenceId: noteRefId || undefined,
                          title: noteTitle.trim() || "Untitled note",
                          content: noteContent.trim(),
                          quoteType: noteQuoteType,
                          tags: [],
                          citedReferenceIds: noteRefId ? [noteRefId] : [],
                          updatedAt: new Date().toISOString(),
                        },
                        ...p.notes,
                      ],
                    }));
                    if (noteRefId && ws.references[noteRefId]) {
                      updateWs((prev) => ({
                        ...prev,
                        references: {
                          ...prev.references,
                          [noteRefId]: {
                            ...prev.references[noteRefId],
                            citedInNotes: true,
                          },
                        },
                      }));
                    }
                    setNoteTitle("");
                    setNoteContent("");
                  }}
                >
                  <Plus size={14} /> {copy.saveNote}
                </button>
              </div>

              {project.notes.map((n) => (
                <div key={n.id} className={styles.statCard}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <strong>{n.title}</strong>
                    <span className={styles.badge}>{n.quoteType}</span>
                  </div>
                  <p
                    style={{
                      margin: "6px 0 0",
                      fontSize: "0.86rem",
                      whiteSpace: "pre-wrap",
                    }}
                  >
                    {n.content}
                  </p>
                </div>
              ))}
            </>
          ) : area === "matrix" ? (
            <>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 8,
                }}
              >
                <h2 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 800 }}>
                  {copy.literatureReviewMatrix}
                </h2>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  <CustomSelect
                    variant="compact"
                    ariaLabel={locale === "id" ? "Template matriks" : "Matrix template"}
                    value={project.matrix.templateId}
                    onChange={(value) =>
                      updateProject((p) => ({
                        ...p,
                        matrix: {
                          ...createMatrixFromTemplate(value),
                          entries: p.matrix.entries,
                        },
                      }))
                    }
                    options={[
                      ...Object.entries(MATRIX_TEMPLATES).map(([id, tpl]) => ({
                        value: String(id),
                        label: locale === "id" ? tpl.labelId : tpl.label,
                      })),
                    ]}
                  />
                  <button
                    type="button"
                    className={styles.btn}
                    onClick={() =>
                      triggerDownload(
                        new Blob([exportMatrixToCsv(project, ws.references, locale)], {
                          type: "text/csv",
                        }),
                        `literature-matrix.csv`
                      )
                    }
                  >
                    CSV
                  </button>
                  <button
                    type="button"
                    className={styles.btn}
                    onClick={() =>
                      triggerDownload(
                        new Blob(
                          [exportMatrixToMarkdown(project, ws.references, locale)],
                          { type: "text/markdown" }
                        ),
                        `literature-matrix.md`
                      )
                    }
                  >
                    Markdown
                  </button>
                  <button
                    type="button"
                    className={styles.btn}
                    onClick={async () => {
                      const blob = await exportMatrixToPdf(
                        project,
                        ws.references,
                        locale
                      );
                      triggerDownload(blob, `literature-matrix.pdf`);
                    }}
                  >
                    PDF
                  </button>
                </div>
              </div>

              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>{copy.paper}</th>
                      {project.matrix.columns
                        .filter((c) => c.visible)
                        .map((col) => (
                          <th key={col.id}>
                            {locale === "id" && col.titleId ? col.titleId : col.title}
                          </th>
                        ))}
                    </tr>
                  </thead>
                  <tbody>
                    {projectRefs.map((r) => (
                      <tr key={r.id}>
                        <td style={{ minWidth: 160, fontWeight: 700 }}>
                          {formatAuthorsShort(r.csl)} (
                          {r.csl.issued?.["date-parts"]?.[0]?.[0] ?? "n.d."})
                          <div
                            style={{
                              fontWeight: 400,
                              fontSize: "0.75rem",
                              color: "var(--muted)",
                            }}
                          >
                            {r.csl.title}
                          </div>
                        </td>
                        {project.matrix.columns
                          .filter((c) => c.visible)
                          .map((col) => (
                            <td key={col.id} style={{ minWidth: 170 }}>
                              <TextAreaField
                                className={styles.input}
                                style={{ minHeight: 54, resize: "vertical" }}
                                value={project.matrix.entries[r.id]?.[col.id] ?? ""}
                                onChange={(e) =>
                                  updateProject((p) => ({
                                    ...p,
                                    matrix: {
                                      ...p.matrix,
                                      entries: {
                                        ...p.matrix.entries,
                                        [r.id]: {
                                          ...(p.matrix.entries[r.id] ?? {}),
                                          [col.id]: e.target.value,
                                        },
                                      },
                                    },
                                  }))
                                }
                                standalone
                              />
                            </td>
                          ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : area === "map" ? (
            <>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 8,
                }}
              >
                <h2 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 800 }}>
                  {copy.researchMapConceptualCitationGraph}
                </h2>
                <div style={{ display: "flex", gap: 6 }}>
                  <CustomSelect
                    variant="compact"
                    ariaLabel={locale === "id" ? "Jenis koneksi" : "Connection type"}
                    value={newNodeKind}
                    onChange={(value) => setNewNodeKind(value as ResearchNodeKind)}
                    options={[
                      { value: "theme", label: copy.theme },
                      { value: "question", label: copy.question },
                      { value: "theory", label: copy.theory },
                      { value: "finding", label: copy.finding },
                      { value: "gap", label: copy.gap },
                    ]}
                  />
                  <TextField
                    className={styles.input}
                    style={{ width: 150 }}
                    placeholder={copy.nodeLabel}
                    value={newNodeLabel}
                    onChange={(e) => setNewNodeLabel(e.target.value)}
                    standalone
                    aria-label={copy.nodeLabel}
                  />
                  <button
                    type="button"
                    className={styles.primaryBtn}
                    onClick={() => {
                      if (!newNodeLabel.trim()) return;
                      updateProject((p) => ({
                        ...p,
                        map: {
                          ...p.map,
                          nodes: [
                            ...p.map.nodes,
                            {
                              id: makeId("node"),
                              kind: newNodeKind,
                              label: newNodeLabel.trim(),
                              x: 60 + ((p.map.nodes.length * 70) % 420),
                              y: 50 + ((p.map.nodes.length * 55) % 260),
                            },
                          ],
                        },
                      }));
                      setNewNodeLabel("");
                    }}
                  >
                    <Plus size={14} /> {copy.addNode}
                  </button>
                </div>
              </div>

              <div
                ref={mapRef}
                className={styles.mapCanvas}
                onPointerMove={(e) => {
                  if (!draggingNodeId || !mapRef.current) return;
                  const rect = mapRef.current.getBoundingClientRect();
                  const nx = Math.max(
                    8,
                    Math.min(rect.width - 140, e.clientX - rect.left - 50)
                  );
                  const ny = Math.max(
                    8,
                    Math.min(rect.height - 44, e.clientY - rect.top - 16)
                  );
                  updateProject((p) => ({
                    ...p,
                    map: {
                      ...p.map,
                      nodes: p.map.nodes.map((n) =>
                        n.id === draggingNodeId ? { ...n, x: nx, y: ny } : n
                      ),
                    },
                  }));
                }}
                onPointerUp={() => setDraggingNodeId(null)}
              >
                <svg
                  width="100%"
                  height="100%"
                  style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
                >
                  {project.map.edges.map((ed) => {
                    const from = project.map.nodes.find((n) => n.id === ed.fromId);
                    const to = project.map.nodes.find((n) => n.id === ed.toId);
                    if (!from || !to) return null;
                    return (
                      <line
                        key={ed.id}
                        x1={from.x + 60}
                        y1={from.y + 18}
                        x2={to.x + 60}
                        y2={to.y + 18}
                        stroke={
                          ed.isVerifiedCitation ? BRAND_COLORS.green : BRAND_COLORS.orange
                        }
                        strokeWidth="2"
                        strokeDasharray={ed.isVerifiedCitation ? undefined : "5 4"}
                      />
                    );
                  })}
                </svg>
                {project.map.nodes.map((node) => (
                  <div
                    key={node.id}
                    className={styles.mapNode}
                    style={{ left: node.x, top: node.y }}
                    onPointerDown={() => setDraggingNodeId(node.id)}
                  >
                    <div
                      style={{
                        fontSize: "0.66rem",
                        color: "var(--muted)",
                        textTransform: "uppercase",
                      }}
                    >
                      {node.kind}
                    </div>
                    <div>{node.label}</div>
                  </div>
                ))}
              </div>
            </>
          ) : area === "bibliography" ? (
            <>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 8,
                }}
              >
                <h2 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 800 }}>
                  {copy.bibliographyBuilder} (
                  {BUILTIN_CITATION_STYLES.find((s) => s.id === project.preferredStyleId)
                    ?.name ?? project.preferredStyleId}
                  )
                </h2>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  <button
                    type="button"
                    className={styles.btn}
                    onClick={() => {
                      navigator.clipboard?.writeText(bibBatch.entriesText.join("\n\n"));
                      notify(copy.bibliographyCopied);
                    }}
                  >
                    <Copy size={13} /> {copy.copy}
                  </button>
                  <button
                    type="button"
                    className={styles.btn}
                    onClick={() =>
                      triggerDownload(
                        new Blob([exportToBibtex(projectRefs.map((r) => r.csl))], {
                          type: "text/plain",
                        }),
                        "bibliography.bib"
                      )
                    }
                  >
                    BibTeX
                  </button>
                  <button
                    type="button"
                    className={styles.btn}
                    onClick={() =>
                      triggerDownload(
                        new Blob([exportToRis(projectRefs.map((r) => r.csl))], {
                          type: "text/plain",
                        }),
                        "bibliography.ris"
                      )
                    }
                  >
                    RIS
                  </button>
                  <button
                    type="button"
                    className={styles.btn}
                    onClick={() =>
                      triggerDownload(
                        new Blob([exportToStrictCslJson(projectRefs.map((r) => r.csl))], {
                          type: "application/json",
                        }),
                        "bibliography.csl.json"
                      )
                    }
                  >
                    CSL-JSON
                  </button>
                  <button
                    type="button"
                    className={styles.btn}
                    onClick={async () => {
                      const blob = await exportToDocxBlob({
                        id: project.id,
                        name: project.title,
                        styleId: project.preferredStyleId,
                        locale: locale === "id" ? "id-ID" : "en-US",
                        items: projectRefs.map((r) => r.csl),
                        updatedAt: Date.now(),
                      });
                      triggerDownload(blob, "bibliography.docx");
                    }}
                  >
                    DOCX
                  </button>
                </div>
              </div>

              <div
                className={styles.statCard}
                style={{ display: "flex", flexDirection: "column", gap: 10 }}
              >
                {bibBatch.entriesText.length === 0 ? (
                  <span style={{ color: "var(--muted)" }}>
                    {copy.addReferencesToGenerateYour}
                  </span>
                ) : (
                  bibBatch.entriesText.map((entry, idx) => (
                    <p
                      key={idx}
                      style={{
                        margin: 0,
                        paddingLeft: 24,
                        textIndent: -24,
                        lineHeight: 1.6,
                        fontSize: "0.9rem",
                      }}
                    >
                      {entry}
                    </p>
                  ))
                )}
              </div>
            </>
          ) : area === "chapters" ? (
            <>
              <h2 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 800 }}>
                {copy.thesisChapterOrganization}
              </h2>
              {project.chapters.map((ch) => {
                const chRefs = projectRefs.filter((r) => r.chapterIds.includes(ch.id));
                return (
                  <div key={ch.id} className={styles.statCard}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <strong>{ch.title}</strong>
                      <span className={styles.badge}>
                        {chRefs.length} {copy.refs}
                      </span>
                    </div>
                    {chRefs.map((r) => (
                      <div
                        key={r.id}
                        style={{
                          fontSize: "0.82rem",
                          color: "var(--muted)",
                          marginTop: 4,
                        }}
                      >
                        • {r.csl.title}
                      </div>
                    ))}
                  </div>
                );
              })}
            </>
          ) : area === "discovery" ? (
            <>
              <h2 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 800 }}>
                {copy.academicPaperDiscoveryOpenalex}
              </h2>
              <div style={{ display: "flex", gap: 8 }}>
                <TextField
                  className={styles.input}
                  placeholder={copy.searchTopicAuthorOrTitle}
                  value={discQuery}
                  onChange={(e) => setDiscQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      setDiscBusy(true);
                      setDiscError(null);
                      searchOpenAlexWorks(discQuery)
                        .then(setDiscResults)
                        .catch((err) =>
                          setDiscError(
                            err instanceof Error ? err.message : "Search failed"
                          )
                        )
                        .finally(() => setDiscBusy(false));
                    }
                  }}
                  standalone
                  aria-label={copy.searchTopicAuthorOrTitle}
                />
                <button
                  type="button"
                  className={styles.primaryBtn}
                  disabled={discBusy}
                  onClick={() => {
                    setDiscBusy(true);
                    setDiscError(null);
                    searchOpenAlexWorks(discQuery)
                      .then(setDiscResults)
                      .catch((err) =>
                        setDiscError(err instanceof Error ? err.message : "Search failed")
                      )
                      .finally(() => setDiscBusy(false));
                  }}
                >
                  {discBusy ? copy.searching : copy.search}
                </button>
              </div>
              {discError && (
                <div style={{ color: "var(--error)", fontSize: "0.84rem" }}>
                  {discError}
                </div>
              )}
              {discResults.map((w) => (
                <div
                  key={w.id}
                  className={styles.statCard}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 10,
                    alignItems: "flex-start",
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 800 }}>{w.title}</div>
                    <div style={{ fontSize: "0.78rem", color: "var(--muted)" }}>
                      {w.authors.slice(0, 3).join(", ")} ({w.year ?? "n.d."}){" "}
                      {w.venue ? `• ${w.venue}` : ""}
                    </div>
                  </div>
                  <button
                    type="button"
                    className={styles.btn}
                    onClick={() => addCslToProject(w.csl)}
                  >
                    <Plus size={13} /> {copy.save}
                  </button>
                </div>
              ))}
            </>
          ) : (
            <div style={{ color: "var(--muted)" }}>
              {ws.trashIds.length === 0
                ? copy.trashIsEmpty
                : copy.deletedItemsCount.replace("{count}", () =>
                    String(ws.trashIds.length)
                  )}
            </div>
          )}
        </main>

        {/* Right Inspector */}
        {rightOpen && (
          <aside
            className={`${styles.sidebar} ${styles.rightDesktop}`}
            aria-label={copy.referenceInspector}
          >
            {!selectedRef ? (
              <div style={{ fontSize: "0.84rem", color: "var(--muted)" }}>
                {copy.selectAReferenceToInspect}
              </div>
            ) : (
              <>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: 6,
                  }}
                >
                  <strong style={{ fontSize: "0.94rem" }}>{selectedRef.csl.title}</strong>
                  <button
                    type="button"
                    onClick={() =>
                      updateWs((prev) => ({
                        ...prev,
                        references: {
                          ...prev.references,
                          [selectedRef.id]: {
                            ...selectedRef,
                            favorite: !selectedRef.favorite,
                          },
                        },
                      }))
                    }
                    style={{
                      background: "none",
                      border: "none",
                      cursor: "pointer",
                      padding: 0,
                    }}
                    aria-label={copy.toggleFavorite}
                  >
                    <Star
                      size={16}
                      fill={selectedRef.favorite ? BRAND_COLORS.orange : "none"}
                      color="var(--palette-orange)"
                    />
                  </button>
                </div>

                <div style={{ fontSize: "0.78rem", color: "var(--muted)" }}>
                  {formatAuthorsShort(selectedRef.csl)} •{" "}
                  {selectedRef.csl.issued?.["date-parts"]?.[0]?.[0] ?? "n.d."}
                  {selectedRef.csl.DOI ? ` • DOI: ${selectedRef.csl.DOI}` : ""}
                </div>

                <CustomSelect
                  ariaLabel={copy.readingStatus}
                  value={selectedRef.readingStatus}
                  onChange={(value) =>
                    updateWs((prev) => ({
                      ...prev,
                      references: {
                        ...prev.references,
                        [selectedRef.id]: {
                          ...selectedRef,
                          readingStatus: value as ReadingStatus,
                        },
                      },
                    }))
                  }
                  options={[
                    { value: "to_read", label: copy.toRead },
                    { value: "reading", label: copy.reading },
                    { value: "completed", label: copy.completedProgress },
                    { value: "needs_review", label: copy.needsReview },
                    { value: "excluded", label: copy.excluded },
                  ]}
                />

                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <button
                    type="button"
                    className={styles.btn}
                    onClick={() => {
                      const fmt = formatSingleCitation(
                        selectedRef.csl,
                        project.preferredStyleId,
                        locale === "id" ? "id-ID" : "en-US"
                      );
                      navigator.clipboard?.writeText(fmt.bibliographyText);
                      notify(copy.fullReferenceCopied);
                    }}
                  >
                    <Copy size={13} /> {copy.copyFullReference}
                  </button>
                  <button
                    type="button"
                    className={styles.btn}
                    onClick={() => setArea("reader")}
                  >
                    <FileText size={13} /> {copy.openPdfWorkspace}
                  </button>
                </div>

                {/* Metadata completeness */}
                {evaluateCitationItem(selectedRef.csl).length > 0 && (
                  <div
                    className={styles.statCard}
                    style={{ padding: 10, fontSize: "0.76rem" }}
                  >
                    <strong>{copy.citationMetadataWarnings}</strong>
                    {evaluateCitationItem(selectedRef.csl).map((iss, i) => (
                      <div key={i} style={{ color: "var(--muted)" }}>
                        • {iss.message}
                      </div>
                    ))}
                  </div>
                )}

                {/* Chapters assignment */}
                <div style={{ borderTop: "1px solid var(--border)", paddingTop: 8 }}>
                  <div
                    style={{
                      fontSize: "0.74rem",
                      fontWeight: 800,
                      color: "var(--muted)",
                      marginBottom: 4,
                    }}
                  >
                    {copy.assignToChapters}
                  </div>
                  {project.chapters.map((ch) => (
                    <label
                      key={ch.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        fontSize: "0.78rem",
                        marginBottom: 3,
                      }}
                    >
                      <Checkbox
                        checked={selectedRef.chapterIds.includes(ch.id)}
                        onChange={(e) => {
                          const nextIds = e.target.checked
                            ? [...selectedRef.chapterIds, ch.id]
                            : selectedRef.chapterIds.filter((id) => id !== ch.id);
                          updateWs((prev) => ({
                            ...prev,
                            references: {
                              ...prev.references,
                              [selectedRef.id]: { ...selectedRef, chapterIds: nextIds },
                            },
                          }));
                        }}
                      />
                      <span>{ch.title}</span>
                    </label>
                  ))}
                </div>
              </>
            )}
          </aside>
        )}
      </div>

      {/* Add Reference Modal */}
      {showAddModal && (
        <div className={styles.modalBackdrop} onClick={() => setShowAddModal(false)}>
          <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <h3 style={{ margin: 0, fontWeight: 800 }}>{copy.addOrImportReference}</h3>
              <ActionButton
                iconOnly
                size="sm"
                variant="secondary"
                onClick={() => setShowAddModal(false)}
                aria-label={copy.close}
              >
                <X size={15} />
              </ActionButton>
            </div>

            <SegmentedTabs
              value={addTab}
              onChange={setAddTab}
              size="sm"
              ariaLabel={copy.addReferenceMode}
              options={[
                { value: "lookup", label: "DOI / ISBN / URL" },
                { value: "bibtex", label: "BibTeX / RIS" },
                { value: "manual", label: copy.manual },
              ]}
            />

            {addTab === "lookup" ? (
              <>
                <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                  <TextField
                    variant="compact"
                    hideLabel
                    label={copy.doiIsbnOrUrl}
                    fieldClassName={styles.searchField}
                    style={{ flex: 1, width: "100%" }}
                    placeholder={copy.pasteADoiIsbnOr}
                    value={lookupInput}
                    onChange={(e) => setLookupInput(e.target.value)}
                  />
                  <ActionButton
                    variant="primary"
                    size="sm"
                    loading={lookupBusy}
                    onClick={handleLookup}
                  >
                    {lookupBusy ? copy.lookingUp : copy.lookup}
                  </ActionButton>
                </div>
                {lookupError && <Alert variant="error">{lookupError}</Alert>}
                {lookupPreview && (
                  <div
                    className={styles.statCard}
                    style={{ display: "flex", flexDirection: "column", gap: 8 }}
                  >
                    <strong>{lookupPreview.title}</strong>
                    <span style={{ fontSize: "0.8rem", color: "var(--muted)" }}>
                      {formatAuthorsShort(lookupPreview)} (
                      {lookupPreview.issued?.["date-parts"]?.[0]?.[0] ?? "n.d."})
                    </span>
                    {dupWarning && (
                      <Alert variant="warning">
                        {copy.possibleDuplicateOf} {dupWarning.csl.title}
                      </Alert>
                    )}
                    <ActionButton
                      variant="primary"
                      size="sm"
                      style={{ alignSelf: "flex-start" }}
                      onClick={() => {
                        addCslToProject(lookupPreview);
                        setShowAddModal(false);
                        setLookupPreview(null);
                      }}
                    >
                      {copy.saveToProject}
                    </ActionButton>
                  </div>
                )}
              </>
            ) : addTab === "bibtex" ? (
              <>
                <TextAreaField
                  variant="basic"
                  hideLabel
                  label="BibTeX / RIS"
                  placeholder={copy.pasteBibtexArticleOrRis}
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                />
                <ActionButton variant="primary" size="sm" onClick={handleImportBibRis}>
                  {copy.importReferencesTitle}
                </ActionButton>
              </>
            ) : (
              <form
                style={{ display: "flex", flexDirection: "column", gap: 10 }}
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!manualTitle.trim()) return;
                  const csl: CslItem = {
                    id: createCitationId(),
                    type: "article-journal",
                    title: manualTitle.trim(),
                    author: manualAuthor.trim()
                      ? [{ literal: manualAuthor.trim() }]
                      : undefined,
                    issued: manualYear.trim()
                      ? { "date-parts": [[parseInt(manualYear, 10) || 2026]] }
                      : undefined,
                    "container-title": manualJournal.trim() || undefined,
                    DOI: manualDoi.trim() || undefined,
                  };
                  addCslToProject(csl);
                  setManualTitle("");
                  setManualAuthor("");
                  setShowAddModal(false);
                }}
              >
                <TextField
                  variant="basic"
                  required
                  label={copy.title}
                  placeholder={copy.requiredTitle}
                  value={manualTitle}
                  onChange={(e) => setManualTitle(e.target.value)}
                />
                <TextField
                  variant="basic"
                  label={copy.authorS}
                  placeholder={copy.authorS}
                  value={manualAuthor}
                  onChange={(e) => setManualAuthor(e.target.value)}
                />
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  <TextField
                    variant="basic"
                    label={copy.year}
                    placeholder={copy.year}
                    value={manualYear}
                    onChange={(e) => setManualYear(e.target.value)}
                  />
                  <TextField
                    variant="basic"
                    label={copy.journalPublisher}
                    placeholder={copy.journalPublisher}
                    value={manualJournal}
                    onChange={(e) => setManualJournal(e.target.value)}
                  />
                </div>
                <TextField
                  variant="basic"
                  label="DOI"
                  placeholder="DOI"
                  value={manualDoi}
                  onChange={(e) => setManualDoi(e.target.value)}
                />
                <ActionButton type="submit" variant="primary" size="sm">
                  {copy.saveReference}
                </ActionButton>
              </form>
            )}
          </div>
        </div>
      )}
      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
