"use client";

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
  Sparkles,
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

type Translate = (en: string, id: string) => string;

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
  const { locale } = useI18n();
  const t: Translate = (en, id) => (locale === "id" ? id : en);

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
  const [noteQuoteType, setNoteQuoteType] = useState<"general" | "direct" | "paraphrase" | "interpretation">("general");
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

  const project =
    ws.projects.find((p) => p.id === ws.activeProjectId) ?? ws.projects[0];

  const updateProject = (
    updater: (prev: typeof project) => typeof project
  ) => {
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
  }, [projectRefs, searchQuery, selectedCollectionId, smartFilter, statusFilter, ws.annotations]);

  const selectedRef = selectedRefId ? ws.references[selectedRefId] ?? null : null;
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
        p.id === project.id
          ? { ...p, referenceIds: [newRef.id, ...p.referenceIds] }
          : p
      ),
      onboardingDismissed: true,
    }));
    setSelectedRefId(newRef.id);
    notify(t("Reference added to project", "Referensi ditambahkan ke proyek"));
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
        setLookupError(
          t(
            "No metadata found. Try manual entry instead.",
            "Metadata tidak ditemukan. Gunakan input manual."
          )
        );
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
      notify(t("No valid BibTeX or RIS entries found.", "Tidak ada entri BibTeX/RIS valid."));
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
    notify(t(`Imported ${items.length} reference(s)`, `Mengimpor ${items.length} referensi`));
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

  const isEmptyState =
    projectRefs.length === 0 && !ws.onboardingDismissed && area === "dashboard";

  return (
    <div className={`workspace-page page-width ${styles.shell}`}>
      <ToolHeader
        title={t("Research & Citation Manager", "Manajer Riset & Sitasi")}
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
            aria-label={t("Toggle sidebar", "Ubah sidebar")}
          >
            <PanelLeft size={15} />
          </ActionButton>

          <CustomSelect
            variant="basic"
            className={styles.compactSelect}
            ariaLabel={t("Research project", "Proyek riset")}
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
              const np = createEmptyProject(`${t("Project", "Proyek")} ${ws.projects.length + 1}`);
              updateWs((prev) => ({
                ...prev,
                activeProjectId: np.id,
                projects: [...prev.projects, np],
              }));
            }}
          >
            <Plus size={14} /> {t("New Project", "Proyek Baru")}
          </ActionButton>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <TextField
            variant="basic"
            type="search"
            hideLabel
            label={t("Search references", "Cari referensi")}
            fieldClassName={styles.searchField}
            placeholder={t("Search references...", "Cari referensi...")}
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              if (area === "dashboard" && e.target.value.trim()) setArea("library");
            }}
          />

          <CustomSelect
            variant="basic"
            className={styles.compactSelect}
            ariaLabel={t("Citation style", "Gaya sitasi")}
            value={project.preferredStyleId}
            onChange={(value) =>
              updateProject((p) => ({ ...p, preferredStyleId: value }))
            }
            options={BUILTIN_CITATION_STYLES.map((st) => ({ value: st.id, label: st.name }))}
          />

          <ActionButton size="sm" variant="primary" onClick={() => setShowAddModal(true)}>
            <Plus size={15} /> {t("Add Reference", "Tambah Referensi")}
          </ActionButton>

          <ActionButton
            iconOnly
            size="sm"
            variant="secondary"
            onClick={() => setRightOpen((v) => !v)}
            aria-label={t("Toggle inspector", "Ubah inspektor")}
          >
            <PanelRight size={15} />
          </ActionButton>
        </div>
      </div>

      {/* 3-Panel Workspace */}
      <div className={gridClass}>
        {/* Left Sidebar */}
        {leftOpen && (
          <aside className={`${styles.sidebar} ${styles.leftDesktop}`} aria-label={t("Research navigation", "Navigasi riset")}>
            {(
              [
                ["dashboard", t("Project Dashboard", "Dasbor Proyek"), LayoutGrid],
                ["library", `${t("All References", "Semua Referensi")} (${projectRefs.length})`, BookOpen],
                ["reader", t("PDF Reader", "Pembaca PDF"), FileText],
                ["notes", `${t("Research Notes", "Catatan Riset")} (${project.notes.length})`, FileText],
                ["matrix", t("Literature Matrix", "Matriks Literatur"), Table2],
                ["map", t("Research Map", "Peta Riset"), GitBranch],
                ["bibliography", t("Bibliography", "Daftar Pustaka"), Sparkles],
                ["chapters", t("Thesis Chapters", "Bab Skripsi (BAB I-V)"), FolderOpen],
                ["discovery", t("Paper Discovery", "Cari Paper (OpenAlex)"), Compass],
                ["trash", `${t("Trash", "Sampah")} (${ws.trashIds.length})`, Trash2],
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
              <div style={{ fontSize: "0.72rem", fontWeight: 800, color: "var(--muted)", marginBottom: 6 }}>
                {t("COLLECTIONS", "KOLEKSI")}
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
                    <span style={{ width: 10, height: 10, borderRadius: 4, background: col.color }} />
                    {col.name}
                  </span>
                </button>
              ))}
            </div>

            <div style={{ borderTop: "1px solid var(--border)", paddingTop: 10 }}>
              <div style={{ fontSize: "0.72rem", fontWeight: 800, color: "var(--muted)", marginBottom: 6 }}>
                {t("SMART COLLECTIONS", "KOLEKSI PINTAR")}
              </div>
              {(
                [
                  ["unread", t("Unread papers", "Belum dibaca")],
                  ["missing_metadata", t("Missing metadata", "Metadata kurang")],
                  ["last_5_years", t("Last 5 years", "5 tahun terakhir")],
                  ["cited_in_notes", t("Cited in notes", "Dikutip di catatan")],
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

            <div style={{ borderTop: "1px solid var(--border)", paddingTop: 10, display: "flex", flexDirection: "column", gap: 6 }}>
              <button
                type="button"
                className={styles.btn}
                onClick={() =>
                  triggerDownload(
                    new Blob([exportResearchWorkspaceJson(ws)], { type: "application/json" }),
                    `ramupod-research-backup-${new Date().toISOString().slice(0, 10)}.json`
                  )
                }
              >
                <Download size={13} /> {t("Backup JSON", "Cadangan JSON")}
              </button>
              <label className={styles.btn} style={{ cursor: "pointer" }}>
                <Upload size={13} /> {t("Restore JSON", "Pulihkan JSON")}
                <input
                  type="file"
                  accept=".json,application/json"
                  hidden
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    try {
                      const restored = parseAndRestoreResearchJson(await f.text());
                      setWs(restored);
                      saveResearchWorkspace(restored);
                      notify(t("Workspace restored", "Ruang kerja dipulihkan"));
                    } catch (err) {
                      notify(err instanceof Error ? err.message : "Invalid backup");
                    }
                  }}
                />
              </label>
            </div>
          </aside>
        )}

        {/* Main Content */}
        <main className={styles.mainPanel}>
          {isEmptyState ? (
            <div style={{ textAlign: "center", padding: "32px 16px", display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
              <svg width="160" height="100" viewBox="0 0 160 100" fill="none" aria-hidden="true">
                <rect x="16" y="18" width="74" height="66" rx="12" fill="var(--palette-lime)" stroke="var(--ink)" strokeWidth="2" />
                <rect x="44" y="10" width="84" height="72" rx="14" fill={BRAND_COLORS.surface} stroke="var(--ink)" strokeWidth="2" />
                <rect x="56" y="24" width="46" height="8" rx="4" fill="var(--palette-orange)" />
                <rect x="56" y="38" width="58" height="8" rx="4" fill="var(--muted)" />
                <circle cx="128" cy="26" r="14" fill="var(--palette-lilac)" stroke="var(--ink)" strokeWidth="2" />
              </svg>
              <h2 style={{ margin: 0, fontSize: "1.45rem", fontWeight: 900 }}>
                {t("Good research starts here.", "Riset yang baik dimulai di sini.")}
              </h2>
              <p style={{ margin: 0, maxWidth: 460, color: "var(--muted)", fontSize: "0.92rem" }}>
                {t(
                  "Collect papers, connect ideas, organize your findings, and build your bibliography in one local-first research workspace.",
                  "Kumpulkan referensi, hubungkan ide, susun matriks literatur, dan buat daftar pustaka dalam satu ruang kerja lokal."
                )}
              </p>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center" }}>
                <button type="button" className={styles.primaryBtn} onClick={() => setShowAddModal(true)}>
                  <Plus size={15} /> {t("Import references", "Impor referensi")}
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
                  <Sparkles size={15} /> {t("Explore demo project", "Coba proyek contoh")}
                </button>
              </div>
            </div>
          ) : area === "dashboard" ? (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: "1.2rem", fontWeight: 900 }}>{project.title}</h2>
                  {project.researchQuestion && (
                    <p style={{ margin: "4px 0 0", fontSize: "0.86rem", color: "var(--muted)" }}>
                      {project.researchQuestion}
                    </p>
                  )}
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button type="button" className={styles.btn} onClick={() => setArea("matrix")}>
                    {t("Open Matrix", "Buka Matriks")}
                  </button>
                  <button type="button" className={styles.btn} onClick={() => setArea("bibliography")}>
                    {t("Bibliography", "Daftar Pustaka")}
                  </button>
                </div>
              </div>

              <div className={styles.bentoStats}>
                <div className={styles.statCard}>
                  <div style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: 700 }}>{t("Total References", "Total Referensi")}</div>
                  <div className={styles.statNum}>{stats.totalReferences}</div>
                </div>
                <div className={styles.statCard}>
                  <div style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: 700 }}>{t("Unread / Reading", "Belum / Dibaca")}</div>
                  <div className={styles.statNum}>{stats.unreadCount} / {stats.readingCount}</div>
                </div>
                <div className={styles.statCard}>
                  <div style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: 700 }}>{t("Completed", "Selesai Dibaca")}</div>
                  <div className={styles.statNum}>{stats.completedCount}</div>
                </div>
                <div className={styles.statCard}>
                  <div style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: 700 }}>{t("Cited / Notes", "Dikutip / Catatan")}</div>
                  <div className={styles.statNum}>{stats.citedCount} / {stats.notesCount}</div>
                </div>
                <div className={styles.statCard}>
                  <div style={{ fontSize: "0.75rem", color: "var(--muted)", fontWeight: 700 }}>{t("Matrix Rows Filled", "Baris Matriks Terisi")}</div>
                  <div className={styles.statNum}>{stats.matrixCompletedRows}</div>
                </div>
              </div>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <Link href="/tools/citation-generator" className={styles.btn} style={{ textDecoration: "none" }}>
                  {t("Open Standalone Citation Generator", "Buka Generator Sitasi")}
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
                  {t("Reset Workspace", "Reset Ruang Kerja")}
                </button>
              </div>
            </>
          ) : area === "library" ? (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <select
                    className={styles.select}
                    style={{ width: "auto" }}
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as ReadingStatus | "all")}
                  >
                    <option value="all">{t("All reading statuses", "Semua status baca")}</option>
                    <option value="to_read">{t("To Read", "Belum Dibaca")}</option>
                    <option value="reading">{t("Reading", "Sedang Dibaca")}</option>
                    <option value="completed">{t("Completed", "Selesai")}</option>
                    <option value="needs_review">{t("Needs Review", "Perlu Tinjau")}</option>
                  </select>
                </div>

                <div style={{ display: "flex", gap: 4 }}>
                  <button type="button" className={styles.btn} onClick={() => setViewMode("table")} aria-label="Table view">
                    <Table2 size={14} />
                  </button>
                  <button type="button" className={styles.btn} onClick={() => setViewMode("list")} aria-label="List view">
                    <List size={14} />
                  </button>
                  <button type="button" className={styles.btn} onClick={() => setViewMode("card")} aria-label="Card view">
                    <LayoutGrid size={14} />
                  </button>
                </div>
              </div>

              {filteredRefs.length === 0 ? (
                <p style={{ color: "var(--muted)" }}>{t("No references match your filters.", "Tidak ada referensi yang cocok.")}</p>
              ) : viewMode === "table" ? (
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>{t("Title", "Judul")}</th>
                        <th>{t("Author", "Penulis")}</th>
                        <th>{t("Year", "Tahun")}</th>
                        <th>{t("Status", "Status")}</th>
                        <th>{t("Actions", "Aksi")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredRefs.map((r) => (
                        <tr
                          key={r.id}
                          style={{
                            background: selectedRefId === r.id ? "var(--control-hover-bg)" : undefined,
                            cursor: "pointer",
                          }}
                          onClick={() => setSelectedRefId(r.id)}
                        >
                          <td style={{ fontWeight: 700 }}>{r.csl.title}</td>
                          <td>{formatAuthorsShort(r.csl)}</td>
                          <td>{r.csl.issued?.["date-parts"]?.[0]?.[0] ?? "—"}</td>
                          <td>
                            <span className={styles.badge}>{r.readingStatus.replace("_", " ")}</span>
                          </td>
                          <td>
                            <button
                              type="button"
                              className={styles.btn}
                              style={{ minHeight: 26, padding: "2px 8px", fontSize: "0.74rem" }}
                              onClick={(e) => {
                                e.stopPropagation();
                                const fmt = formatSingleCitation(
                                  r.csl,
                                  project.preferredStyleId,
                                  locale === "id" ? "id-ID" : "en-US"
                                );
                                navigator.clipboard?.writeText(fmt.inTextParenthetical);
                                notify(t("In-text citation copied", "Sitasi dalam teks disalin"));
                              }}
                            >
                              <Copy size={12} /> {t("Cite", "Sitasi")}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: viewMode === "card" ? "repeat(auto-fill, minmax(240px, 1fr))" : "1fr", gap: 10 }}>
                  {filteredRefs.map((r) => (
                    <div
                      key={r.id}
                      className={styles.statCard}
                      style={{ cursor: "pointer", borderColor: selectedRefId === r.id ? "var(--ink)" : undefined }}
                      onClick={() => setSelectedRefId(r.id)}
                    >
                      <div style={{ fontWeight: 800, fontSize: "0.92rem" }}>{r.csl.title}</div>
                      <div style={{ fontSize: "0.78rem", color: "var(--muted)", marginTop: 4 }}>
                        {formatAuthorsShort(r.csl)} ({r.csl.issued?.["date-parts"]?.[0]?.[0] ?? "n.d."})
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : area === "reader" ? (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                <h2 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 800 }}>
                  {selectedRef ? selectedRef.csl.title : t("PDF Reading Workspace", "Ruang Baca PDF")}
                </h2>
                {selectedRef && (
                  <label className={styles.btn} style={{ cursor: "pointer" }}>
                    <Upload size={14} /> {selectedRef.hasPdfAttachment ? t("Replace PDF", "Ganti PDF") : t("Attach PDF", "Lampirkan PDF")}
                    <input
                      type="file"
                      accept=".pdf,application/pdf"
                      hidden
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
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
                        notify(t("PDF attached locally", "PDF dilampirkan secara lokal"));
                      }}
                    />
                  </label>
                )}
              </div>

              {pdfUrl ? (
                <iframe src={pdfUrl} title="PDF Reader" style={{ width: "100%", height: 500, border: "1px solid var(--border)", borderRadius: 12 }} />
              ) : (
                <div className={styles.statCard}>
                  {selectedRef
                    ? t("Attach a PDF file to this reference to read and annotate it locally.", "Lampirkan file PDF pada referensi ini untuk membaca dan membuat anotasi secara lokal.")
                    : t("Select a reference from the library first.", "Pilih referensi dari perpustakaan terlebih dahulu.")}
                </div>
              )}

              {selectedRef && (
                <div className={styles.statCard} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <strong>{t("Add Annotation / Quotation", "Tambah Anotasi / Kutipan")}</strong>
                  <div style={{ display: "grid", gridTemplateColumns: "90px 130px 1fr", gap: 8 }}>
                    <input type="number" min={1} className={styles.input} value={annotPage} onChange={(e) => setAnnotPage(e.target.value)} placeholder="Page" />
                    <select className={styles.select} value={annotColor} onChange={(e) => setAnnotColor(e.target.value as AnnotationColor)}>
                      <option value="yellow">{t("Yellow (Key)", "Kuning (Penting)")}</option>
                      <option value="green">{t("Green (Evidence)", "Hijau (Bukti)")}</option>
                      <option value="pink">{t("Pink (Gap)", "Merah Muda (Celah)")}</option>
                      <option value="orange">{t("Orange (Method)", "Oranye (Metode)")}</option>
                      <option value="purple">{t("Purple (Theory)", "Ungu (Teori)")}</option>
                    </select>
                    <input type="text" className={styles.input} placeholder={t("Selected quote...", "Kutipan teks...")} value={annotText} onChange={(e) => setAnnotText(e.target.value)} />
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <input type="text" className={styles.input} placeholder={t("Your comment...", "Catatan Anda...")} value={annotNote} onChange={(e) => setAnnotNote(e.target.value)} />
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
                      {t("Save", "Simpan")}
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : area === "notes" ? (
            <>
              <h2 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 800 }}>
                {t("Citation-Aware Research Notes", "Catatan Riset Terhubung Sitasi")}
              </h2>
              <div className={styles.statCard} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 160px 180px", gap: 8 }}>
                  <input type="text" className={styles.input} placeholder={t("Note title...", "Judul catatan...")} value={noteTitle} onChange={(e) => setNoteTitle(e.target.value)} />
                  <select className={styles.select} value={noteQuoteType} onChange={(e) => setNoteQuoteType(e.target.value as typeof noteQuoteType)}>
                    <option value="general">{t("General Note", "Catatan Umum")}</option>
                    <option value="direct">{t("Direct Quotation", "Kutipan Langsung")}</option>
                    <option value="paraphrase">{t("Paraphrase", "Parafrase")}</option>
                    <option value="interpretation">{t("Interpretation", "Interpretasi")}</option>
                  </select>
                  <select className={styles.select} value={noteRefId} onChange={(e) => setNoteRefId(e.target.value)}>
                    <option value="">{t("Link reference (optional)", "Tautkan referensi (opsional)")}</option>
                    {projectRefs.map((r) => (
                      <option key={r.id} value={r.id}>{r.csl.title}</option>
                    ))}
                  </select>
                </div>
                <textarea className={styles.textarea} placeholder={t("Write findings, synthesis, or quotations...", "Tulis temuan, sintesis, atau kutipan...")} value={noteContent} onChange={(e) => setNoteContent(e.target.value)} />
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
                          [noteRefId]: { ...prev.references[noteRefId], citedInNotes: true },
                        },
                      }));
                    }
                    setNoteTitle("");
                    setNoteContent("");
                  }}
                >
                  <Plus size={14} /> {t("Save Note", "Simpan Catatan")}
                </button>
              </div>

              {project.notes.map((n) => (
                <div key={n.id} className={styles.statCard}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <strong>{n.title}</strong>
                    <span className={styles.badge}>{n.quoteType}</span>
                  </div>
                  <p style={{ margin: "6px 0 0", fontSize: "0.86rem", whiteSpace: "pre-wrap" }}>{n.content}</p>
                </div>
              ))}
            </>
          ) : area === "matrix" ? (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                <h2 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 800 }}>
                  {t("Literature Review Matrix", "Matriks Tinjauan Pustaka")}
                </h2>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  <select
                    className={styles.select}
                    style={{ width: "auto" }}
                    value={project.matrix.templateId}
                    onChange={(e) =>
                      updateProject((p) => ({
                        ...p,
                        matrix: {
                          ...createMatrixFromTemplate(e.target.value),
                          entries: p.matrix.entries,
                        },
                      }))
                    }
                  >
                    {Object.entries(MATRIX_TEMPLATES).map(([id, tpl]) => (
                      <option key={id} value={id}>
                        {locale === "id" ? tpl.labelId : tpl.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className={styles.btn}
                    onClick={() =>
                      triggerDownload(
                        new Blob([exportMatrixToCsv(project, ws.references, locale)], { type: "text/csv" }),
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
                        new Blob([exportMatrixToMarkdown(project, ws.references, locale)], { type: "text/markdown" }),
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
                      const blob = await exportMatrixToPdf(project, ws.references, locale);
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
                      <th>{t("Paper", "Artikel")}</th>
                      {project.matrix.columns
                        .filter((c) => c.visible)
                        .map((col) => (
                          <th key={col.id}>{locale === "id" && col.titleId ? col.titleId : col.title}</th>
                        ))}
                    </tr>
                  </thead>
                  <tbody>
                    {projectRefs.map((r) => (
                      <tr key={r.id}>
                        <td style={{ minWidth: 160, fontWeight: 700 }}>
                          {formatAuthorsShort(r.csl)} ({r.csl.issued?.["date-parts"]?.[0]?.[0] ?? "n.d."})
                          <div style={{ fontWeight: 400, fontSize: "0.75rem", color: "var(--muted)" }}>{r.csl.title}</div>
                        </td>
                        {project.matrix.columns
                          .filter((c) => c.visible)
                          .map((col) => (
                            <td key={col.id} style={{ minWidth: 170 }}>
                              <textarea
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
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                <h2 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 800 }}>
                  {t("Research Map (Conceptual & Citation Graph)", "Peta Riset")}
                </h2>
                <div style={{ display: "flex", gap: 6 }}>
                  <select className={styles.select} style={{ width: "auto" }} value={newNodeKind} onChange={(e) => setNewNodeKind(e.target.value as ResearchNodeKind)}>
                    <option value="theme">{t("Theme", "Tema")}</option>
                    <option value="question">{t("Question", "Pertanyaan")}</option>
                    <option value="theory">{t("Theory", "Teori")}</option>
                    <option value="finding">{t("Finding", "Temuan")}</option>
                    <option value="gap">{t("Gap", "Celah")}</option>
                  </select>
                  <input type="text" className={styles.input} style={{ width: 150 }} placeholder={t("Node label...", "Label node...")} value={newNodeLabel} onChange={(e) => setNewNodeLabel(e.target.value)} />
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
                    <Plus size={14} /> {t("Add Node", "Tambah Node")}
                  </button>
                </div>
              </div>

              <div
                ref={mapRef}
                className={styles.mapCanvas}
                onPointerMove={(e) => {
                  if (!draggingNodeId || !mapRef.current) return;
                  const rect = mapRef.current.getBoundingClientRect();
                  const nx = Math.max(8, Math.min(rect.width - 140, e.clientX - rect.left - 50));
                  const ny = Math.max(8, Math.min(rect.height - 44, e.clientY - rect.top - 16));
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
                <svg width="100%" height="100%" style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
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
                        stroke={ed.isVerifiedCitation ? BRAND_COLORS.green : BRAND_COLORS.orange}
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
                    <div style={{ fontSize: "0.66rem", color: "var(--muted)", textTransform: "uppercase" }}>{node.kind}</div>
                    <div>{node.label}</div>
                  </div>
                ))}
              </div>
            </>
          ) : area === "bibliography" ? (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                <h2 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 800 }}>
                  {t("Bibliography Builder", "Pembuat Daftar Pustaka")} (
                  {BUILTIN_CITATION_STYLES.find((s) => s.id === project.preferredStyleId)?.name ??
                    project.preferredStyleId}
                  )
                </h2>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  <button
                    type="button"
                    className={styles.btn}
                    onClick={() => {
                      navigator.clipboard?.writeText(bibBatch.entriesText.join("\n\n"));
                      notify(t("Bibliography copied", "Daftar pustaka disalin"));
                    }}
                  >
                    <Copy size={13} /> {t("Copy", "Salin")}
                  </button>
                  <button
                    type="button"
                    className={styles.btn}
                    onClick={() =>
                      triggerDownload(
                        new Blob([exportToBibtex(projectRefs.map((r) => r.csl))], { type: "text/plain" }),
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
                        new Blob([exportToRis(projectRefs.map((r) => r.csl))], { type: "text/plain" }),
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
                        new Blob([exportToStrictCslJson(projectRefs.map((r) => r.csl))], { type: "application/json" }),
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

              <div className={styles.statCard} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {bibBatch.entriesText.length === 0 ? (
                  <span style={{ color: "var(--muted)" }}>{t("Add references to generate your bibliography.", "Tambahkan referensi untuk membuat daftar pustaka.")}</span>
                ) : (
                  bibBatch.entriesText.map((entry, idx) => (
                    <p key={idx} style={{ margin: 0, paddingLeft: 24, textIndent: -24, lineHeight: 1.6, fontSize: "0.9rem" }}>
                      {entry}
                    </p>
                  ))
                )}
              </div>
            </>
          ) : area === "chapters" ? (
            <>
              <h2 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 800 }}>
                {t("Thesis Chapter Organization", "Organisasi Bab Skripsi / Tesis")}
              </h2>
              {project.chapters.map((ch) => {
                const chRefs = projectRefs.filter((r) => r.chapterIds.includes(ch.id));
                return (
                  <div key={ch.id} className={styles.statCard}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <strong>{ch.title}</strong>
                      <span className={styles.badge}>{chRefs.length} {t("refs", "ref")}</span>
                    </div>
                    {chRefs.map((r) => (
                      <div key={r.id} style={{ fontSize: "0.82rem", color: "var(--muted)", marginTop: 4 }}>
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
                {t("Academic Paper Discovery (OpenAlex)", "Pencarian Paper Akademik (OpenAlex)")}
              </h2>
              <div style={{ display: "flex", gap: 8 }}>
                <input
                  type="text"
                  className={styles.input}
                  placeholder={t("Search topic, author, or title...", "Cari topik, penulis, atau judul...")}
                  value={discQuery}
                  onChange={(e) => setDiscQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      setDiscBusy(true);
                      setDiscError(null);
                      searchOpenAlexWorks(discQuery)
                        .then(setDiscResults)
                        .catch((err) => setDiscError(err instanceof Error ? err.message : "Search failed"))
                        .finally(() => setDiscBusy(false));
                    }
                  }}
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
                      .catch((err) => setDiscError(err instanceof Error ? err.message : "Search failed"))
                      .finally(() => setDiscBusy(false));
                  }}
                >
                  {discBusy ? t("Searching...", "Mencari...") : t("Search", "Cari")}
                </button>
              </div>
              {discError && <div style={{ color: "var(--error)", fontSize: "0.84rem" }}>{discError}</div>}
              {discResults.map((w) => (
                <div key={w.id} className={styles.statCard} style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "flex-start" }}>
                  <div>
                    <div style={{ fontWeight: 800 }}>{w.title}</div>
                    <div style={{ fontSize: "0.78rem", color: "var(--muted)" }}>
                      {w.authors.slice(0, 3).join(", ")} ({w.year ?? "n.d."}) {w.venue ? `• ${w.venue}` : ""}
                    </div>
                  </div>
                  <button type="button" className={styles.btn} onClick={() => addCslToProject(w.csl)}>
                    <Plus size={13} /> {t("Save", "Simpan")}
                  </button>
                </div>
              ))}
            </>
          ) : (
            <div style={{ color: "var(--muted)" }}>
              {ws.trashIds.length === 0
                ? t("Trash is empty.", "Sampah kosong.")
                : t(`${ws.trashIds.length} deleted item(s).`, `${ws.trashIds.length} item terhapus.`)}
            </div>
          )}
        </main>

        {/* Right Inspector */}
        {rightOpen && (
          <aside className={`${styles.sidebar} ${styles.rightDesktop}`} aria-label={t("Reference inspector", "Inspektor referensi")}>
            {!selectedRef ? (
              <div style={{ fontSize: "0.84rem", color: "var(--muted)" }}>
                {t("Select a reference to inspect metadata, reading status, citations, and evaluations.", "Pilih referensi untuk melihat metadata, status baca, sitasi, dan evaluasi.")}
              </div>
            ) : (
              <>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 6 }}>
                  <strong style={{ fontSize: "0.94rem" }}>{selectedRef.csl.title}</strong>
                  <button
                    type="button"
                    onClick={() =>
                      updateWs((prev) => ({
                        ...prev,
                        references: {
                          ...prev.references,
                          [selectedRef.id]: { ...selectedRef, favorite: !selectedRef.favorite },
                        },
                      }))
                    }
                    style={{ background: "none", border: "none", cursor: "pointer", padding: 0 }}
                    aria-label={t("Toggle favorite", "Tandai favorit")}
                  >
                    <Star size={16} fill={selectedRef.favorite ? BRAND_COLORS.orange : "none"} color="var(--palette-orange)" />
                  </button>
                </div>

                <div style={{ fontSize: "0.78rem", color: "var(--muted)" }}>
                  {formatAuthorsShort(selectedRef.csl)} • {selectedRef.csl.issued?.["date-parts"]?.[0]?.[0] ?? "n.d."}
                  {selectedRef.csl.DOI ? ` • DOI: ${selectedRef.csl.DOI}` : ""}
                </div>

                <select
                  className={styles.select}
                  value={selectedRef.readingStatus}
                  aria-label={t("Reading status", "Status baca")}
                  onChange={(e) =>
                    updateWs((prev) => ({
                      ...prev,
                      references: {
                        ...prev.references,
                        [selectedRef.id]: {
                          ...selectedRef,
                          readingStatus: e.target.value as ReadingStatus,
                        },
                      },
                    }))
                  }
                >
                  <option value="to_read">{t("To Read", "Belum Dibaca")}</option>
                  <option value="reading">{t("Reading", "Sedang Dibaca")}</option>
                  <option value="completed">{t("Completed", "Selesai")}</option>
                  <option value="needs_review">{t("Needs Review", "Perlu Tinjau")}</option>
                  <option value="excluded">{t("Excluded", "Dikecualikan")}</option>
                </select>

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
                      notify(t("Full reference copied", "Referensi lengkap disalin"));
                    }}
                  >
                    <Copy size={13} /> {t("Copy Full Reference", "Salin Referensi Lengkap")}
                  </button>
                  <button type="button" className={styles.btn} onClick={() => setArea("reader")}>
                    <FileText size={13} /> {t("Open PDF Workspace", "Buka Ruang PDF")}
                  </button>
                </div>

                {/* Metadata completeness */}
                {evaluateCitationItem(selectedRef.csl).length > 0 && (
                  <div className={styles.statCard} style={{ padding: 10, fontSize: "0.76rem" }}>
                    <strong>{t("Citation Metadata Warnings:", "Peringatan Metadata:")}</strong>
                    {evaluateCitationItem(selectedRef.csl).map((iss, i) => (
                      <div key={i} style={{ color: "var(--muted)" }}>• {iss.message}</div>
                    ))}
                  </div>
                )}

                {/* Chapters assignment */}
                <div style={{ borderTop: "1px solid var(--border)", paddingTop: 8 }}>
                  <div style={{ fontSize: "0.74rem", fontWeight: 800, color: "var(--muted)", marginBottom: 4 }}>
                    {t("ASSIGN TO CHAPTERS", "TETAPKAN KE BAB")}
                  </div>
                  {project.chapters.map((ch) => (
                    <label key={ch.id} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.78rem", marginBottom: 3 }}>
                      <input
                        type="checkbox"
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
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ margin: 0, fontWeight: 800 }}>{t("Add or Import Reference", "Tambah atau Impor Referensi")}</h3>
              <ActionButton iconOnly size="sm" variant="secondary" onClick={() => setShowAddModal(false)} aria-label={t("Close", "Tutup")}>
                <X size={15} />
              </ActionButton>
            </div>

            <SegmentedTabs
              value={addTab}
              onChange={setAddTab}
              size="sm"
              ariaLabel={t("Add reference mode", "Mode tambah referensi")}
              options={[
                { value: "lookup", label: "DOI / ISBN / URL" },
                { value: "bibtex", label: "BibTeX / RIS" },
                { value: "manual", label: t("Manual", "Manual") },
              ]}
            />

            {addTab === "lookup" ? (
              <>
                <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                  <TextField
                    variant="basic"
                    hideLabel
                    label={t("DOI, ISBN, or URL", "DOI, ISBN, atau URL")}
                    fieldClassName={styles.searchField}
                    style={{ flex: 1, width: "100%" }}
                    placeholder={t("Paste a DOI, ISBN, or URL...", "Tempel DOI, ISBN, atau URL...")}
                    value={lookupInput}
                    onChange={(e) => setLookupInput(e.target.value)}
                  />
                  <ActionButton variant="primary" size="sm" loading={lookupBusy} onClick={handleLookup}>
                    {lookupBusy ? t("Looking up...", "Mencari...") : t("Lookup", "Cari")}
                  </ActionButton>
                </div>
                {lookupError && <Alert variant="error">{lookupError}</Alert>}
                {lookupPreview && (
                  <div className={styles.statCard} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    <strong>{lookupPreview.title}</strong>
                    <span style={{ fontSize: "0.8rem", color: "var(--muted)" }}>
                      {formatAuthorsShort(lookupPreview)} ({lookupPreview.issued?.["date-parts"]?.[0]?.[0] ?? "n.d."})
                    </span>
                    {dupWarning && (
                      <Alert variant="warning">
                        {t("Possible duplicate of:", "Kemungkinan duplikat dari:")} {dupWarning.csl.title}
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
                      {t("Save to Project", "Simpan ke Proyek")}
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
                  placeholder={t("Paste BibTeX (@article{...}) or RIS (TY  - JOUR)...", "Tempel BibTeX atau RIS di sini...")}
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                />
                <ActionButton variant="primary" size="sm" onClick={handleImportBibRis}>
                  {t("Import References", "Impor Referensi")}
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
                <TextField variant="basic" required label={t("Title", "Judul")} placeholder={t("Title *", "Judul *")} value={manualTitle} onChange={(e) => setManualTitle(e.target.value)} />
                <TextField variant="basic" label={t("Author(s)", "Penulis")} placeholder={t("Author(s)", "Penulis")} value={manualAuthor} onChange={(e) => setManualAuthor(e.target.value)} />
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  <TextField variant="basic" label={t("Year", "Tahun")} placeholder={t("Year", "Tahun")} value={manualYear} onChange={(e) => setManualYear(e.target.value)} />
                  <TextField variant="basic" label={t("Journal / Publisher", "Jurnal / Penerbit")} placeholder={t("Journal / Publisher", "Jurnal / Penerbit")} value={manualJournal} onChange={(e) => setManualJournal(e.target.value)} />
                </div>
                <TextField variant="basic" label="DOI" placeholder="DOI" value={manualDoi} onChange={(e) => setManualDoi(e.target.value)} />
                <ActionButton type="submit" variant="primary" size="sm">{t("Save Reference", "Simpan Referensi")}</ActionButton>
              </form>
            )}
          </div>
        </div>
      )}
      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
