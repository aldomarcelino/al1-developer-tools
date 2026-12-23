"use client";

import { useToolFile } from "@/hooks/use-tool-file";
import { TextField } from "@/components/ui/text-field";
import { trackToolUsed } from "@/lib/browser/analytics";

import styles from "../styles.module.css";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileDown,
  FileJson,
  FileText,
  Folder,
  FolderInput,
  FolderOpen,
  FolderPlus,
  Hash,
  Info,
  Layers,
  Loader2,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Printer,
  RotateCcw,
  Search,
  ShieldCheck,
  StickyNote,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { NotesIconButton } from "./notes-icon-button";
import { NotesRichEditor } from "./notes-rich-editor";
import { printNote } from "../print-note";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { InlineTitleInput } from "@/components/ui/inline-title-input";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { downloadBlob } from "@/lib/browser/download";
import { useI18n } from "@/lib/i18n/context";
import { useLocalNotes } from "@/features/notes/hooks/use-local-notes";
import { noteToMarkdown } from "@/lib/notes/note-export";
import {
  addNote,
  createNote,
  deleteNote,
  duplicateNote,
  extractNoteTitle,
  formatNoteTime,
  importNotes,
  NOTES_LIMITS,
  NOTES_VERSION,
  parseNotesDocument,
  pinNote,
  searchNotes,
  serializeNotes,
  updateNote,
  validateNotesDocument,
  type ImportMode,
  type Note,
  type NotesDocument,
} from "@/lib/notes/notes";

type Modal =
  | { kind: "delete"; note: Note }
  | { kind: "import"; document: NotesDocument; name: string }
  | { kind: "reset" | "reload" | "keep" };
function downloadText(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function extractNotePreview(content: string, explicitTitle: string): string {
  const lines = content
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  if (!lines.length) return "";
  if (explicitTitle.trim()) return lines.join(" ");
  return lines.length > 1 ? lines.slice(1).join(" ") : "";
}

const DEFAULT_NOTES_FOLDER = "Notes";

function resolveNoteFolder(folder?: string): string {
  const trimmed = folder?.trim();
  return trimmed ? trimmed : DEFAULT_NOTES_FOLDER;
}

const ACCENT_TONES = ["lime", "orange", "lilac", "green"] as const;
type AccentTone = (typeof ACCENT_TONES)[number];

function pickAccentTone(name: string): AccentTone {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return ACCENT_TONES[hash % ACCENT_TONES.length];
}

export function NotesWorkspace() {
  const { t, locale } = useI18n();
  const c = t.notesApp.workspace;
  const organization = c.organization;
  const store = useLocalNotes();
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [autoFocusNoteId, setAutoFocusNoteId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [folderFilter, setFolderFilter] = useState("");
  const [tagFilter, setTagFilter] = useState("");
  const [organizerOpen, setOrganizerOpen] = useState(false);
  const organizerToggleBtnRef = useRef<HTMLButtonElement>(null);
  const [editingFolderName, setEditingFolderName] = useState<string | null>(null);
  const [editingFolderDraft, setEditingFolderDraft] = useState("");
  const folderRenameInputRef = useRef<HTMLInputElement>(null);
  const skipFolderBlurRef = useRef(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteDraft, setEditingNoteDraft] = useState("");
  const noteRenameInputRef = useRef<HTMLInputElement>(null);
  const skipNoteBlurRef = useRef(false);
  const [draggedNoteId, setDraggedNoteId] = useState<string | null>(null);
  const [dragOverFolder, setDragOverFolder] = useState<string | null>(null);
  const [moveMenuOpen, setMoveMenuOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const moveMenuRef = useRef<HTMLDivElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const [organizationDialog, setOrganizationDialog] = useState<
    { kind: "create" } | { kind: "rename" | "remove"; folder: string } | null
  >(null);
  const [organizationInput, setOrganizationInput] = useState("");
  const [organizationError, setOrganizationError] = useState("");
  const [cardTagEditorId, setCardTagEditorId] = useState<string | null>(null);
  const [cardTagDraft, setCardTagDraft] = useState("");
  const cardTagInputRef = useRef<HTMLInputElement>(null);
  const [panel, setPanel] = useState<"list" | "editor">("list");
  const [modal, setModal] = useState<Modal | null>(null);
  const [importMode, setImportMode] = useState<ImportMode>("copies");
  const [actionError, setActionError] = useState("");
  const [reading, setReading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const editorPane = useRef<HTMLElement>(null);
  const listPane = useRef<HTMLElement>(null);
  const dialogReturnFocus = useRef<HTMLElement | null>(null);
  const importButton = useRef<HTMLButtonElement>(null);
  const customFolders = useMemo(
    () =>
      [
        ...new Set(
          store.folders
            .map((name) => name.trim())
            .filter((name) => name && name !== DEFAULT_NOTES_FOLDER)
        ),
      ].sort((a, b) => a.localeCompare(b)),
    [store.folders]
  );
  const folders = useMemo(
    () => [DEFAULT_NOTES_FOLDER, ...customFolders],
    [customFolders]
  );
  const { tags, folderCounts, tagCounts } = useMemo(() => {
    const fCounts = new Map<string, number>();
    const tCounts = new Map<string, number>();
    for (const note of store.notes) {
      const resolved = resolveNoteFolder(note.folder);
      fCounts.set(resolved, (fCounts.get(resolved) ?? 0) + 1);
      for (const noteTag of note.tags ?? []) {
        tCounts.set(noteTag, (tCounts.get(noteTag) ?? 0) + 1);
      }
    }
    const sortedTags = [...tCounts.keys()].sort((a, b) => a.localeCompare(b));
    return {
      tags: sortedTags,
      folderCounts: fCounts,
      tagCounts: tCounts,
    };
  }, [store.notes]);
  const activeFolder = folders.find((name) => folderFilter === `folder:${name}`);
  const tag = tags.includes(tagFilter) ? tagFilter : "";
  const hasFilters = Boolean(activeFolder || tag || query.trim());
  const organized = useMemo(
    () =>
      store.notes.filter(
        (note) =>
          (!activeFolder || resolveNoteFolder(note.folder) === activeFolder) &&
          (!tag || note.tags?.includes(tag))
      ),
    [store.notes, activeFolder, tag]
  );
  const visible = useMemo(() => searchNotes(organized, query), [organized, query]);
  const selected =
    organized.find((note) => note.id === selectedId) ||
    searchNotes(organized, "")[0] ||
    null;
  useEffect(() => {
    const el = workspaceRef.current;
    if (!el) return;
    let raf = 0;
    const syncTop = () => {
      raf = 0;
      const top = Math.max(80, Math.round(el.getBoundingClientRect().top));
      el.style.setProperty("--notes-pane-top", `${top}px`);
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(syncTop);
    };
    syncTop();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [store.loaded, store.error, actionError]);
  useEffect(() => {
    if (!moveMenuOpen && !exportMenuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (moveMenuOpen && !moveMenuRef.current?.contains(target)) {
        setMoveMenuOpen(false);
      }
      if (exportMenuOpen && !exportMenuRef.current?.contains(target)) {
        setExportMenuOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMoveMenuOpen(false);
        setExportMenuOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [moveMenuOpen, exportMenuOpen]);
  useEffect(() => {
    if (modal) {
      const active = document.activeElement;
      dialogReturnFocus.current =
        active instanceof HTMLElement && active !== fileInput.current
          ? active
          : importButton.current;
    }
  }, [modal]);
  function closeModal() {
    setModal(null);
    const target = dialogReturnFocus.current;
    if (target?.isConnected) target.focus();
    else importButton.current?.focus();
  }
  function act(action: () => void) {
    try {
      setActionError("");
      action();
    } catch (error) {
      const msg = error instanceof Error ? error.message : c.actionFailed;
      setActionError(msg);
      showSnackbar(msg, "error");
    }
  }
  function scrollEditorToTop() {
    const pane = editorPane.current;
    if (!pane) return;
    const rect = pane.getBoundingClientRect();
    const headerOffset = window.matchMedia("(max-width: 640px)").matches ? 64 : 80;
    if (rect.top < headerOffset || rect.top > window.innerHeight * 0.5) {
      const top = Math.max(0, Math.round(window.scrollY + rect.top - headerOffset));
      const prefersReducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      window.scrollTo({
        top,
        behavior: prefersReducedMotion ? "auto" : "smooth",
      });
    }
  }
  function newNote() {
    act(() => {
      const note = {
        ...createNote(),
        folder: activeFolder ?? DEFAULT_NOTES_FOLDER,
        tags: tag ? [tag] : undefined,
      };
      store.change((notes) => addNote(notes, note));
      trackToolUsed("notes");
      setSelectedId(note.id);
      setAutoFocusNoteId(note.id);
      setCardTagEditorId(null);
      setCardTagDraft("");
      setQuery("");
      setPanel("editor");
      requestAnimationFrame(scrollEditorToTop);
    });
  }
  function openOrganization(
    dialog: NonNullable<typeof organizationDialog>,
    initialValue = ""
  ) {
    setOrganizationInput(initialValue);
    setOrganizationError("");
    setOrganizationDialog(dialog);
  }
  function startFolderRename(name: string) {
    if (name === DEFAULT_NOTES_FOLDER) return;
    skipFolderBlurRef.current = false;
    setEditingFolderName(name);
    setEditingFolderDraft(name);
    requestAnimationFrame(() => {
      folderRenameInputRef.current?.focus();
      folderRenameInputRef.current?.select();
    });
  }
  function commitFolderRename(previous: string, fromEnter = false) {
    if (!fromEnter && skipFolderBlurRef.current) {
      skipFolderBlurRef.current = false;
      return;
    }
    const nextName = editingFolderDraft.trim();
    setEditingFolderName(null);
    if (!nextName || nextName === previous) return;
    if (nextName.length > NOTES_LIMITS.folderName) {
      showSnackbar(organization.folderNameLimit, "error");
      return;
    }
    if (nextName === DEFAULT_NOTES_FOLDER || store.folders.includes(nextName)) {
      showSnackbar(organization.folderExists, "error");
      return;
    }
    store.changeCollection(({ folders, notes }) => ({
      folders: folders.map((item) => (item === previous ? nextName : item)),
      notes: notes.map((note) =>
        note.folder === previous ? { ...note, folder: nextName } : note
      ),
    }));
    if (activeFolder === previous) {
      setFolderFilter(`folder:${nextName}`);
    }
  }
  function startNoteRename(note: Note) {
    skipNoteBlurRef.current = false;
    setEditingNoteId(note.id);
    setEditingNoteDraft(note.title || extractNoteTitle(note.content, ""));
    requestAnimationFrame(() => {
      noteRenameInputRef.current?.focus();
      noteRenameInputRef.current?.select();
    });
  }
  function commitNoteRename(note: Note, fromEnter = false) {
    if (!fromEnter && skipNoteBlurRef.current) {
      skipNoteBlurRef.current = false;
      return;
    }
    const nextTitle = editingNoteDraft.trim().slice(0, NOTES_LIMITS.title);
    setEditingNoteId(null);
    if (nextTitle === note.title) return;
    store.change((notes) => {
      const latest = notes.find((item) => item.id === note.id);
      if (!latest) return notes;
      return updateNote(notes, latest.id, {
        title: nextTitle,
        content: latest.content,
        ...(latest.richText ? { richText: latest.richText } : {}),
      });
    });
  }
  function clearAllFilters() {
    setFolderFilter("");
    setTagFilter("");
    setQuery("");
  }
  function closeOrganizerOnMobile() {
    if (window.matchMedia("(max-width: 640px)").matches) {
      setOrganizerOpen(false);
      requestAnimationFrame(() => organizerToggleBtnRef.current?.focus());
    }
  }
  function moveNoteToFolder(noteId: string, destination: string) {
    const target = store.notes.find((item) => item.id === noteId);
    if (!target) return;
    const currentFolder = resolveNoteFolder(target.folder);
    if (currentFolder === destination) return;
    if (destination !== DEFAULT_NOTES_FOLDER && !store.folders.includes(destination)) {
      return;
    }
    store.changeCollection(({ folders, notes }) => ({
      folders,
      notes: notes.map((note) =>
        note.id === noteId ? { ...note, folder: destination } : note
      ),
    }));
    showSnackbar(organization.movedToFolder.replace("{folder}", destination), "success");
  }
  function addTagToNote(noteId: string, rawValue: string) {
    const target = store.notes.find((item) => item.id === noteId);
    if (!target) return;
    const parts = rawValue
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    if (!parts.length) return;
    const existing = target.tags ?? [];
    const next = [...existing];
    let added = false;
    for (const part of parts) {
      if (part.length > NOTES_LIMITS.tagName) {
        showSnackbar(organization.tagLimit, "error");
        return;
      }
      if (next.includes(part)) continue;
      if (next.length >= NOTES_LIMITS.tagsPerNote) {
        showSnackbar(organization.tagLimit, "error");
        return;
      }
      next.push(part);
      added = true;
    }
    if (!added) {
      showSnackbar(organization.tagAlreadyAdded, "info");
      setCardTagDraft("");
      return;
    }
    store.change((notes) =>
      notes.map((note) => (note.id === noteId ? { ...note, tags: next } : note))
    );
    setCardTagDraft("");
  }
  function removeTagFromNote(noteId: string, tagName: string) {
    const target = store.notes.find((item) => item.id === noteId);
    if (!target) return;
    const next = (target.tags ?? []).filter((item) => item !== tagName);
    store.change((notes) =>
      notes.map((note) =>
        note.id === noteId ? { ...note, tags: next.length ? next : undefined } : note
      )
    );
    if (
      tag === tagName &&
      !store.notes.some((item) => item.id !== noteId && item.tags?.includes(tagName)) &&
      !next.length
    ) {
      setTagFilter("");
    }
  }
  function saveOrganization() {
    if (!organizationDialog) return;
    try {
      const name = organizationInput.trim();
      if (organizationDialog.kind === "remove") {
        const previous = organizationDialog.folder;
        if (previous === DEFAULT_NOTES_FOLDER) return;
        store.changeCollection(({ folders, notes }) => ({
          folders: folders.filter((item) => item !== previous),
          notes: notes.map((note) =>
            resolveNoteFolder(note.folder) === previous
              ? { ...note, folder: DEFAULT_NOTES_FOLDER }
              : note
          ),
        }));
        setFolderFilter(`folder:${DEFAULT_NOTES_FOLDER}`);
      } else {
        if (!name || name.length > NOTES_LIMITS.folderName)
          throw new Error(organization.folderNameLimit);
        const previous =
          organizationDialog.kind === "rename" ? organizationDialog.folder : undefined;
        if (previous === DEFAULT_NOTES_FOLDER) return;
        store.changeCollection(({ folders, notes }) => {
          if (name === previous) return { folders, notes };
          if (name === DEFAULT_NOTES_FOLDER || folders.includes(name))
            throw new Error(organization.folderExists);
          if (!previous && folders.length >= NOTES_LIMITS.folders)
            throw new Error(organization.folderLimit);
          return {
            folders: previous
              ? folders.map((item) => (item === previous ? name : item))
              : [...folders, name],
            notes: previous
              ? notes.map((note) =>
                  note.folder === previous ? { ...note, folder: name } : note
                )
              : notes,
          };
        });
        setFolderFilter(`folder:${name}`);
        setTagFilter("");
        setQuery("");
        setPanel("list");
      }
      setOrganizationDialog(null);
    } catch (error) {
      setOrganizationError(error instanceof Error ? error.message : c.actionFailed);
    }
  }
  function showList() {
    setPanel("list");
    if (window.matchMedia("(max-width: 640px)").matches) {
      setSelectedId(null);
    }
    requestAnimationFrame(() => listPane.current?.focus({ preventScroll: true }));
  }
  function openNote(id: string) {
    setSelectedId(id);
    setAutoFocusNoteId(null);
    setPanel("editor");
    requestAnimationFrame(() => {
      editorPane.current?.focus({ preventScroll: true });
      scrollEditorToTop();
    });
  }
  function openLinkedNote(id: string) {
    if (!store.notes.some((note) => note.id === id)) {
      showSnackbar(t.notesApp.richEditor.noteLinkMissing, "error");
      return;
    }
    if (!organized.some((note) => note.id === id)) {
      setFolderFilter("");
      setTagFilter("");
    }
    setQuery("");
    openNote(id);
  }
  function edit(changes: Partial<Pick<Note, "title" | "content" | "richText">>) {
    if (!selected) return;
    setSelectedId(selected.id);
    trackToolUsed("notes");
    setActionError("");
    store.change((notes) => {
      const latest = notes.find((n) => n.id === selected.id);
      if (!latest) return notes;
      return updateNote(notes, latest.id, {
        title: changes.title ?? latest.title,
        content: changes.content ?? latest.content,
        ...(changes.richText ? { richText: changes.richText } : {}),
      });
    });
  }
  function duplicate(noteId = selected?.id) {
    if (!noteId) return;
    act(() => {
      const id = crypto.randomUUID();
      store.change((notes) => duplicateNote(notes, noteId, Date.now(), id));
      setSelectedId(id);
      setPanel("editor");
      setQuery("");
      requestAnimationFrame(scrollEditorToTop);
    });
  }
  function exportNotes() {
    act(() => {
      downloadText(
        serializeNotes(store.notes, store.folders),
        `ramupod-notes-${new Date().toISOString().slice(0, 10)}.json`
      );
      showSnackbar(c.exportNotice, "success");
    });
  }
  async function copySelectedNote() {
    if (!selected) return;
    try {
      const text = [selected.title.trim(), selected.content.trim()]
        .filter(Boolean)
        .join("\n\n");
      await navigator.clipboard.writeText(text);
      showSnackbar(c.copiedNote, "success");
    } catch {
      showSnackbar(c.actionFailed, "error");
    }
  }
  function exportSelectedMarkdown() {
    if (!selected) return;
    const title = selected.title.trim() || c.untitledNote;
    const slug =
      title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "note";
    const md = noteToMarkdown(selected, title);
    downloadBlob(new Blob([md], { type: "text/markdown;charset=utf-8" }), `${slug}.md`);
    showSnackbar(c.exportedMarkdown, "success");
  }
  async function exportSelectedPdf() {
    if (!selected) return;
    try {
      await printNote(selected, selected.title.trim() || c.untitledNote, locale);
    } catch {
      showSnackbar(c.exportPdfFailed, "error");
    }
  }
  useToolFile("notes", (file) => void readImport(file));

  async function readImport(file?: File) {
    if (!file) return;
    setActionError("");
    setReading(true);
    try {
      if (file.size > NOTES_LIMITS.fileBytes) throw new Error(c.fileTooLarge);
      const data = parseNotesDocument(await file.text());
      setImportMode("copies");
      setModal({ kind: "import", document: data, name: file.name });
    } catch (error) {
      const msg = error instanceof Error ? error.message : c.readFailed;
      setActionError(msg);
      showSnackbar(msg, "error");
    } finally {
      setReading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }
  function confirm() {
    act(() => {
      if (!modal) return;
      if (modal.kind === "delete") {
        store.change((notes) => deleteNote(notes, modal.note.id));
        if (selected?.id === modal.note.id) setSelectedId(null);
      }
      if (modal.kind === "import") {
        store.changeCollection(({ notes, folders }) => {
          const incomingFolders = modal.document.folders ?? [];
          const merged = validateNotesDocument({
            version: NOTES_VERSION,
            notes: importNotes(notes, modal.document.notes, importMode),
            folders:
              importMode === "replace"
                ? incomingFolders
                : [...new Set([...folders, ...incomingFolders])],
          });
          return { notes: merged.notes, folders: merged.folders ?? [] };
        });
        setSelectedId(null);
        setQuery("");
        setFolderFilter("");
        setTagFilter("");
        showSnackbar(c.importApplied, "success");
      }
      if (modal.kind === "reset") store.reset();
      if (modal.kind === "reload") store.reload();
      if (modal.kind === "keep") store.keepThisTab();
      closeModal();
    });
  }
  const status =
    store.status === "loading"
      ? c.status.loading
      : store.status === "pending"
        ? c.status.pending
        : store.status === "saved"
          ? c.status.saved
          : store.status === "error"
            ? c.status.error
            : c.status.ready;
  const conflict = store.error?.code === "conflict";
  return (
    <div className={`workspace-page page-width notes-page ${styles.scope}`}>
      <ToolHeader toolSlug="notes" title={c.toolTitle} icon={<StickyNote size={24} />} />
      <div className="notes-toolbar">
        <div className="toolbar-group">
          <ActionButton
            variant="primary"
            size="sm"
            onClick={newNote}
            disabled={!store.loaded}
          >
            <Plus size={15} />
            {c.newNote}
          </ActionButton>
          <ActionButton
            variant="secondary"
            size="sm"
            loading={reading}
            onClick={() => fileInput.current?.click()}
            disabled={!store.loaded || reading}
          >
            <Upload size={14} />
            {c.importJson}
          </ActionButton>
          <input
            ref={fileInput}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={(event) => void readImport(event.target.files?.[0])}
          />
        </div>
        <span
          className={`notes-save-status ${store.status === "error" ? "is-error" : ""}`}
          role="status"
          aria-live="polite"
        >
          {store.status === "loading" || store.status === "pending" ? (
            <Loader2 size={14} className="notes-spin" />
          ) : store.status === "saved" ? (
            <Check size={15} />
          ) : (
            <Info size={14} />
          )}{" "}
          {status}
        </span>
      </div>
      {store.error && (
        <div className="notes-alert" role="alert">
          <Info size={17} />
          <div>
            <strong>{store.error.message}</strong>
            <div className="notes-recovery-actions">
              {conflict ? (
                <>
                  <button onClick={() => setModal({ kind: "reload" })}>
                    {c.recovery.loadOtherTab}
                  </button>
                  <button onClick={() => setModal({ kind: "keep" })}>
                    {c.recovery.keepThisTab}
                  </button>
                </>
              ) : store.loaded ? (
                <button onClick={store.flush}>{c.recovery.retrySave}</button>
              ) : (
                <>
                  <button onClick={store.reload}>{c.recovery.retryOpen}</button>
                  {store.error.raw !== undefined && (
                    <>
                      <button
                        onClick={() =>
                          downloadText(store.error!.raw!, "ramupod-notes-recovery.json")
                        }
                      >
                        {c.recovery.downloadRaw}
                      </button>
                      <button onClick={() => setModal({ kind: "reset" })}>
                        {c.recovery.resetLocal}
                      </button>
                    </>
                  )}
                </>
              )}
              {store.loaded && (store.notes.length > 0 || store.folders.length > 0) && (
                <button onClick={exportNotes}>{c.recovery.exportUnsaved}</button>
              )}
            </div>
          </div>
        </div>
      )}
      {actionError && (
        <div className="notes-inline-alert">
          <Alert variant="error" onDismiss={() => setActionError("")}>
            {actionError}
          </Alert>
        </div>
      )}
      <div
        ref={workspaceRef}
        className={`notes-workspace notes-show-${panel} ${organizerOpen && store.loaded ? styles.workspaceWithOrganizer : ""}`}
        data-organizer={organizerOpen && store.loaded ? "open" : "closed"}
        aria-busy={store.status === "loading"}
      >
        <div
          className={`${styles.organizerSlot} ${organizerOpen && store.loaded ? styles.organizerSlotOpen : ""}`}
          aria-hidden={!organizerOpen || !store.loaded}
          inert={!organizerOpen || !store.loaded}
        >
          <div className={styles.organizerSlotInner}>
            <aside
              className={styles.organizerSidebar}
              aria-label={organization.organizerHeading}
            >
              <div className={styles.organizerHeader}>
                <span>{organization.organizerHeading}</span>
                <button
                  type="button"
                  className={styles.organizerMobileCloseBtn}
                  aria-label={organization.closeOrganizer}
                  title={organization.closeOrganizer}
                  onClick={() => {
                    setOrganizerOpen(false);
                    requestAnimationFrame(() => organizerToggleBtnRef.current?.focus());
                  }}
                >
                  <ChevronLeft size={15} aria-hidden="true" />
                </button>
              </div>

              <div className={styles.organizerSection}>
                <div className={styles.organizerSectionTitle}>
                  <span>{organization.foldersHeading}</span>
                </div>
                <div
                  className={styles.folderList}
                  role="group"
                  aria-label={organization.filterFolder}
                >
                  <button
                    type="button"
                    className={`${styles.folderRow} ${!activeFolder ? styles.folderRowActive : ""}`}
                    aria-pressed={!activeFolder}
                    onClick={() => {
                      setFolderFilter("");
                      closeOrganizerOnMobile();
                    }}
                  >
                    <span className={styles.folderRowLeft}>
                      <Layers size={14} aria-hidden="true" />
                      <span className={styles.folderRowName}>
                        {organization.allNotesFolder}
                      </span>
                    </span>
                    <span className={styles.folderRowCount}>{store.notes.length}</span>
                  </button>
                  {folders.map((name) => {
                    const isDefault = name === DEFAULT_NOTES_FOLDER;
                    const active = activeFolder === name;
                    const tone = pickAccentTone(name);
                    const isDropTarget = dragOverFolder === name;
                    const isRenaming = editingFolderName === name;
                    return (
                      <div
                        key={name}
                        className={`${styles.folderRowWrap} ${active ? styles.folderRowWrapActive : ""} ${isDropTarget ? styles.folderRowDropTarget : ""}`}
                        data-tone={isDefault ? undefined : tone}
                        onDragOver={(event) => {
                          if (!draggedNoteId) return;
                          event.preventDefault();
                          event.dataTransfer.dropEffect = "move";
                          if (dragOverFolder !== name) setDragOverFolder(name);
                        }}
                        onDragLeave={(event) => {
                          if (
                            !event.currentTarget.contains(event.relatedTarget as Node)
                          ) {
                            setDragOverFolder((current) =>
                              current === name ? null : current
                            );
                          }
                        }}
                        onDrop={(event) => {
                          event.preventDefault();
                          const noteId =
                            event.dataTransfer.getData("text/x-ramupod-note-id") ||
                            draggedNoteId;
                          setDragOverFolder(null);
                          setDraggedNoteId(null);
                          if (noteId) moveNoteToFolder(noteId, name);
                        }}
                      >
                        {isRenaming ? (
                          <div className={styles.inlineRenameRow}>
                            <Folder size={14} aria-hidden="true" />
                            <input
                              ref={folderRenameInputRef}
                              type="text"
                              className={styles.inlineRenameInput}
                              value={editingFolderDraft}
                              maxLength={NOTES_LIMITS.folderName}
                              aria-label={organization.renameFolder}
                              onChange={(event) =>
                                setEditingFolderDraft(event.target.value)
                              }
                              onBlur={() => commitFolderRename(name)}
                              onKeyDown={(event) => {
                                if (event.key === "Enter") {
                                  event.preventDefault();
                                  skipFolderBlurRef.current = true;
                                  commitFolderRename(name, true);
                                } else if (event.key === "Escape") {
                                  event.preventDefault();
                                  skipFolderBlurRef.current = true;
                                  setEditingFolderName(null);
                                }
                              }}
                            />
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              className={`${styles.folderRow} ${active ? styles.folderRowActive : ""}`}
                              aria-pressed={active}
                              onClick={() => {
                                setFolderFilter(`folder:${name}`);
                                closeOrganizerOnMobile();
                              }}
                              onDoubleClick={() => {
                                if (!isDefault) startFolderRename(name);
                              }}
                            >
                              <span className={styles.folderRowLeft}>
                                {active ? (
                                  <FolderOpen size={14} aria-hidden="true" />
                                ) : (
                                  <Folder size={14} aria-hidden="true" />
                                )}
                                <span className={styles.folderRowName}>{name}</span>
                              </span>
                              <span className={styles.folderRowCount}>
                                {folderCounts.get(name) ?? 0}
                              </span>
                            </button>
                            {!isDefault && (
                              <div className={styles.folderRowActions}>
                                <button
                                  type="button"
                                  className={styles.folderRowActionBtn}
                                  aria-label={`${organization.renameFolder} ${name}`}
                                  title={organization.renameFolder}
                                  onClick={() => startFolderRename(name)}
                                >
                                  <Pencil size={12} aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  className={`${styles.folderRowActionBtn} ${styles.folderRowActionDanger}`}
                                  aria-label={`${organization.removeFolder} ${name}`}
                                  title={organization.removeFolder}
                                  onClick={() =>
                                    openOrganization({ kind: "remove", folder: name })
                                  }
                                >
                                  <Trash2 size={12} aria-hidden="true" />
                                </button>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
                <button
                  type="button"
                  className={styles.newFolderRowBtn}
                  onClick={() => openOrganization({ kind: "create" })}
                >
                  <FolderPlus size={14} aria-hidden="true" />
                  <span>{organization.newFolderShort}</span>
                </button>
              </div>

              {tags.length > 0 && (
                <div className={styles.organizerSection}>
                  <div className={styles.organizerSectionTitle}>
                    <span>{organization.tagsHeading}</span>
                  </div>
                  <div
                    className={styles.sidebarTagCloud}
                    role="group"
                    aria-label={organization.filterTag}
                  >
                    {tags.map((name) => {
                      const active = tag === name;
                      const tone = pickAccentTone(name);
                      return (
                        <button
                          key={name}
                          type="button"
                          className={`${styles.tagFilterChip} ${active ? styles.tagFilterChipActive : ""}`}
                          data-tone={tone}
                          aria-pressed={active}
                          onClick={() => {
                            setTagFilter(active ? "" : name);
                            closeOrganizerOnMobile();
                          }}
                        >
                          <span aria-hidden="true">#</span>
                          <span className={styles.tagChipLabel}>{name}</span>
                          <span className={styles.tagChipCount}>
                            {tagCounts.get(name) ?? 0}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </aside>
          </div>
        </div>
        <section
          className="notes-list-pane"
          aria-label={c.yourNotesAria}
          ref={listPane}
          tabIndex={-1}
        >
          <button
            ref={organizerToggleBtnRef}
            type="button"
            className={styles.sidebarEdgeToggle}
            aria-expanded={organizerOpen && store.loaded}
            aria-label={
              organizerOpen ? organization.closeOrganizer : organization.toggleOrganizer
            }
            title={
              organizerOpen ? organization.closeOrganizer : organization.openOrganizer
            }
            onClick={() => setOrganizerOpen((prev) => !prev)}
            disabled={!store.loaded}
          >
            {organizerOpen ? (
              <ChevronLeft size={14} aria-hidden="true" />
            ) : (
              <ChevronRight size={14} aria-hidden="true" />
            )}
            {!organizerOpen && (activeFolder || tag) && (
              <span className={styles.filterActiveDot} aria-hidden="true" />
            )}
          </button>
          <div className="notes-list-heading">
            <div className={styles.listHeadingLeft}>
              <strong className={styles.listHeadingTitle}>
                <span className={styles.listHeadingName}>
                  {activeFolder ?? c.yourNotes}
                </span>
                <span className={styles.listHeadingCount}>{visible.length}</span>
              </strong>
            </div>
            <span>{c.pinnedFirst}</span>
          </div>
          {store.loaded && hasFilters && (
            <div className={styles.activeFilterBanner}>
              <div className={styles.activeFilterPills}>
                {activeFolder && (
                  <span className={styles.activeFilterChip}>
                    <Folder size={10} aria-hidden="true" />
                    <span>{activeFolder}</span>
                    <button
                      type="button"
                      aria-label={organization.clearFilters}
                      onClick={() => {
                        setFolderFilter("");
                        closeOrganizerOnMobile();
                      }}
                    >
                      <X size={10} aria-hidden="true" />
                    </button>
                  </span>
                )}
                {tag && (
                  <span
                    className={styles.activeFilterChip}
                    data-tone={pickAccentTone(tag)}
                  >
                    <Hash size={10} aria-hidden="true" />
                    <span>{tag}</span>
                    <button
                      type="button"
                      aria-label={organization.clearFilters}
                      onClick={() => setTagFilter("")}
                    >
                      <X size={10} aria-hidden="true" />
                    </button>
                  </span>
                )}
              </div>
              <button
                type="button"
                className={styles.resetFiltersBtn}
                onClick={clearAllFilters}
              >
                <RotateCcw size={11} aria-hidden="true" />
                <span>{organization.clearFilters}</span>
              </button>
            </div>
          )}
          <div className="notes-search">
            <Search size={16} className="notes-search-icon" aria-hidden="true" />
            <TextField
              type="search"
              className="notes-search-input"
              aria-label={c.searchAria}
              placeholder={c.searchPlaceholder}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              disabled={!store.loaded}
              standalone
            />
            {query && (
              <button
                type="button"
                className="icon-button notes-search-clear"
                aria-label={c.clearSearchAria}
                onClick={() => setQuery("")}
              >
                <X size={14} />
              </button>
            )}
          </div>
          <div className="notes-list">
            {!store.loaded ? (
              <div className="notes-empty-list">
                <FileText size={26} />
                <p>
                  {store.status === "loading" ? c.openingNotes : c.resolveStorageIssue}
                </p>
              </div>
            ) : !visible.length ? (
              <div className="notes-empty-list">
                {query ? <Search size={26} /> : <StickyNote size={28} />}
                <strong>{hasFilters ? c.noMatchingNotes : c.cleanSlate}</strong>
                <p>{query ? c.tryDifferentWord : c.saveFirstThought}</p>
                {hasFilters ? (
                  <button className="notes-text-button" onClick={clearAllFilters}>
                    {organization.clearFilters}
                  </button>
                ) : (
                  <button className="notes-text-button" onClick={newNote}>
                    {c.createFirstNote} <Plus size={14} />
                  </button>
                )}
              </div>
            ) : (
              visible.map((note) => {
                const displayTitle =
                  extractNoteTitle(note.content, note.title) || c.untitledNote;
                const displayPreview =
                  extractNotePreview(note.content, note.title) || c.noContentYet;
                const noteTags = note.tags ?? [];
                const isEditingTags = cardTagEditorId === note.id;
                const isRenamingNote = editingNoteId === note.id;
                const cardSuggestions = isEditingTags
                  ? tags
                      .filter((item) => !noteTags.includes(item))
                      .filter(
                        (item) =>
                          !cardTagDraft.trim() ||
                          item.toLowerCase().includes(cardTagDraft.trim().toLowerCase())
                      )
                      .slice(0, 6)
                  : [];
                return (
                  <div
                    key={note.id}
                    draggable={!isRenamingNote}
                    title={organizerOpen ? organization.dragNoteHint : undefined}
                    onDragStart={(event) => {
                      if (
                        isRenamingNote ||
                        (event.target instanceof HTMLElement &&
                          event.target.closest("input"))
                      ) {
                        event.preventDefault();
                        return;
                      }
                      event.dataTransfer.setData("text/x-ramupod-note-id", note.id);
                      event.dataTransfer.effectAllowed = "move";
                      setDraggedNoteId(note.id);
                    }}
                    onDragEnd={() => {
                      setDraggedNoteId(null);
                      setDragOverFolder(null);
                    }}
                    onClick={(event) => {
                      if (isRenamingNote) return;
                      if (
                        event.target instanceof Element &&
                        event.target.closest("button, input, textarea, select, a, label")
                      ) {
                        return;
                      }
                      openNote(note.id);
                    }}
                    className={`notes-list-item ${selected?.id === note.id ? "is-selected" : ""} ${draggedNoteId === note.id ? styles.noteCardDragging : ""}`}
                    role="group"
                    aria-label={displayTitle}
                  >
                    {isRenamingNote ? (
                      <div className={styles.cardRenameWrap}>
                        <div className={styles.inlineRenameRow}>
                          {note.pinned && <Pin size={12} aria-label={c.pinnedAria} />}
                          <input
                            ref={noteRenameInputRef}
                            type="text"
                            className={styles.inlineRenameInput}
                            value={editingNoteDraft}
                            maxLength={NOTES_LIMITS.title}
                            aria-label={c.noteTitleAria}
                            onChange={(event) => setEditingNoteDraft(event.target.value)}
                            onBlur={() => commitNoteRename(note)}
                            onKeyDown={(event) => {
                              if (event.key === "Enter") {
                                event.preventDefault();
                                skipNoteBlurRef.current = true;
                                commitNoteRename(note, true);
                              } else if (event.key === "Escape") {
                                event.preventDefault();
                                skipNoteBlurRef.current = true;
                                setEditingNoteId(null);
                              }
                            }}
                          />
                        </div>
                        <span className="notes-list-preview">{displayPreview}</span>
                      </div>
                    ) : (
                      <button
                        className="notes-select-note"
                        aria-current={selected?.id === note.id ? "true" : undefined}
                        onClick={() => openNote(note.id)}
                        onDoubleClick={(event) => {
                          event.stopPropagation();
                          startNoteRename(note);
                        }}
                      >
                        <span className="notes-list-title">
                          {note.pinned && <Pin size={12} aria-label={c.pinnedAria} />}
                          <strong>{displayTitle}</strong>
                        </span>
                        <span className="notes-list-preview">{displayPreview}</span>
                      </button>
                    )}

                    <div className={styles.cardMetaRow}>
                      {noteTags.map((noteTag) => (
                        <span
                          key={noteTag}
                          className={styles.cardTagChip}
                          data-tone={pickAccentTone(noteTag)}
                        >
                          <button
                            type="button"
                            className={styles.cardTagFilterBtn}
                            title={organization.filterTag}
                            onClick={() => setTagFilter(tag === noteTag ? "" : noteTag)}
                          >
                            #{noteTag}
                          </button>
                          <button
                            type="button"
                            className={styles.cardTagRemoveBtn}
                            aria-label={organization.removeTagAria.replace(
                              "{tag}",
                              noteTag
                            )}
                            onClick={() => removeTagFromNote(note.id, noteTag)}
                          >
                            <X size={9} aria-hidden="true" />
                          </button>
                        </span>
                      ))}
                      {!isEditingTags && noteTags.length < NOTES_LIMITS.tagsPerNote && (
                        <button
                          type="button"
                          className={styles.cardAddTagBtn}
                          aria-label={`${organization.addTag} — ${displayTitle}`}
                          onClick={() => {
                            setCardTagEditorId(note.id);
                            setCardTagDraft("");
                            requestAnimationFrame(() => cardTagInputRef.current?.focus());
                          }}
                        >
                          <Plus size={10} aria-hidden="true" />
                          <span>{organization.addTagShort}</span>
                        </button>
                      )}
                    </div>

                    {isEditingTags && (
                      <div className={styles.cardTagComposer}>
                        <div className={styles.cardTagInputWrap}>
                          <Hash size={11} aria-hidden="true" />
                          <input
                            ref={cardTagInputRef}
                            type="text"
                            value={cardTagDraft}
                            maxLength={NOTES_LIMITS.tagName}
                            placeholder={organization.tagInputPlaceholder}
                            aria-label={organization.tagInputAria}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val.includes(",")) {
                                addTagToNote(note.id, val);
                              } else {
                                setCardTagDraft(val);
                              }
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                addTagToNote(note.id, cardTagDraft);
                              } else if (e.key === "Escape") {
                                e.preventDefault();
                                setCardTagEditorId(null);
                                setCardTagDraft("");
                              } else if (
                                e.key === "Backspace" &&
                                !cardTagDraft &&
                                noteTags.length > 0
                              ) {
                                removeTagFromNote(note.id, noteTags[noteTags.length - 1]);
                              }
                            }}
                          />
                          <button
                            type="button"
                            className={styles.inlineTagCloseBtn}
                            aria-label={t.common.cancel}
                            onClick={() => {
                              setCardTagEditorId(null);
                              setCardTagDraft("");
                            }}
                          >
                            <X size={11} aria-hidden="true" />
                          </button>
                        </div>
                        {cardSuggestions.length > 0 && (
                          <div className={styles.cardTagSuggestions}>
                            {cardSuggestions.map((suggestion) => (
                              <button
                                key={suggestion}
                                type="button"
                                className={styles.cardSuggestionChip}
                                data-tone={pickAccentTone(suggestion)}
                                onClick={() => {
                                  addTagToNote(note.id, suggestion);
                                  cardTagInputRef.current?.focus();
                                }}
                              >
                                <Plus size={9} aria-hidden="true" />
                                <span>{suggestion}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                    <div className="notes-list-item-footer">
                      <time
                        dateTime={new Date(note.updatedAt).toISOString()}
                        title={c.lastUpdated.replace(
                          "{time}",
                          formatNoteTime(note.updatedAt)
                        )}
                      >
                        {formatNoteTime(note.updatedAt)}
                      </time>
                      <div className="notes-row-actions" aria-label={c.noteActionsAria}>
                        <NotesIconButton
                          label={note.pinned ? c.unpinNote : c.pinNote}
                          active={note.pinned}
                          onClick={() => store.change((notes) => pinNote(notes, note.id))}
                        >
                          {note.pinned ? <PinOff size={14} /> : <Pin size={14} />}
                        </NotesIconButton>
                        <NotesIconButton
                          label={c.duplicateNote}
                          onClick={() => duplicate(note.id)}
                        >
                          <Copy size={14} />
                        </NotesIconButton>
                        <NotesIconButton
                          label={c.deleteNote}
                          className="notes-delete"
                          onClick={() => setModal({ kind: "delete", note })}
                        >
                          <Trash2 size={14} />
                        </NotesIconButton>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
        <section
          className="notes-editor-pane"
          aria-label={c.noteEditorAria}
          ref={editorPane}
          tabIndex={-1}
        >
          {selected && store.loaded ? (
            <>
              <div className="notes-editor-toolbar">
                <button
                  className="notes-text-button notes-back"
                  aria-label={c.backToNotesAria}
                  onClick={showList}
                >
                  <ArrowLeft size={15} />
                  {c.allNotes}
                </button>
                <div className={styles.editorTitleBreadcrumb}>
                  <span
                    className={styles.editorFolderCrumb}
                    data-tone={
                      resolveNoteFolder(selected.folder) === DEFAULT_NOTES_FOLDER
                        ? undefined
                        : pickAccentTone(resolveNoteFolder(selected.folder))
                    }
                    title={resolveNoteFolder(selected.folder)}
                  >
                    <Folder size={13} aria-hidden="true" />
                    <span>{resolveNoteFolder(selected.folder)}</span>
                  </span>
                  <span className={styles.editorCrumbSep} aria-hidden="true">
                    /
                  </span>
                  <InlineTitleInput
                    size="md"
                    className="notes-header-title-input"
                    aria-label={c.noteTitleAria}
                    placeholder={extractNoteTitle(selected.content, "") || c.untitledNote}
                    value={selected.title}
                    maxLength={NOTES_LIMITS.title}
                    onChange={(e) => edit({ title: e.target.value })}
                  />
                </div>
                <div
                  className="notes-editor-quick-actions"
                  aria-label={c.noteActionsAria}
                >
                  <div ref={moveMenuRef} className={styles.headerMenuWrap}>
                    <ActionButton
                      variant="ghost"
                      size="sm"
                      iconOnly
                      active={moveMenuOpen}
                      aria-expanded={moveMenuOpen}
                      aria-haspopup="menu"
                      onClick={() => {
                        setExportMenuOpen(false);
                        setMoveMenuOpen((prev) => !prev);
                      }}
                      title={organization.moveToFolder}
                      aria-label={organization.moveToFolder}
                    >
                      <FolderInput size={14} />
                    </ActionButton>
                    {moveMenuOpen && (
                      <div
                        role="menu"
                        aria-label={organization.moveToFolder}
                        className={styles.headerMenuPopover}
                      >
                        <div className={styles.headerMenuLabel}>
                          {organization.moveToFolder}
                        </div>
                        {folders.map((name) => {
                          const current = resolveNoteFolder(selected.folder) === name;
                          const isDefault = name === DEFAULT_NOTES_FOLDER;
                          return (
                            <button
                              key={name}
                              type="button"
                              role="menuitem"
                              className={`${styles.headerMenuItem} ${current ? styles.headerMenuItemActive : ""}`}
                              data-tone={isDefault ? undefined : pickAccentTone(name)}
                              onClick={() => {
                                moveNoteToFolder(selected.id, name);
                                setMoveMenuOpen(false);
                              }}
                            >
                              <Folder size={14} aria-hidden="true" />
                              <span className={styles.headerMenuItemText}>{name}</span>
                              {current && <Check size={13} aria-hidden="true" />}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  <ActionButton
                    variant="ghost"
                    size="sm"
                    iconOnly
                    active={selected.pinned}
                    onClick={() => store.change((notes) => pinNote(notes, selected.id))}
                    title={selected.pinned ? c.unpinNote : c.pinNote}
                    aria-label={selected.pinned ? c.unpinNote : c.pinNote}
                  >
                    {selected.pinned ? <PinOff size={14} /> : <Pin size={14} />}
                  </ActionButton>
                  <ActionButton
                    variant="ghost"
                    size="sm"
                    iconOnly
                    onClick={() => void copySelectedNote()}
                    title={c.copyNote}
                    aria-label={c.copyNote}
                  >
                    <Copy size={14} />
                  </ActionButton>
                  <div ref={exportMenuRef} className={styles.headerMenuWrap}>
                    <ActionButton
                      variant="ghost"
                      size="sm"
                      iconOnly
                      active={exportMenuOpen}
                      aria-expanded={exportMenuOpen}
                      aria-haspopup="menu"
                      onClick={() => {
                        setMoveMenuOpen(false);
                        setExportMenuOpen((prev) => !prev);
                      }}
                      title={c.exportMenuLabel}
                      aria-label={c.exportMenuLabel}
                    >
                      <Download size={14} />
                    </ActionButton>
                    {exportMenuOpen && (
                      <div
                        role="menu"
                        aria-label={c.exportMenuLabel}
                        className={styles.headerMenuPopover}
                      >
                        <div className={styles.headerMenuLabel}>{c.exportMenuLabel}</div>
                        <button
                          type="button"
                          role="menuitem"
                          className={styles.headerMenuItem}
                          onClick={() => {
                            setExportMenuOpen(false);
                            void exportSelectedPdf();
                          }}
                        >
                          <Printer size={14} aria-hidden="true" />
                          <span className={styles.headerMenuItemText}>
                            {c.exportOptionPdf}
                          </span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          className={styles.headerMenuItem}
                          onClick={() => {
                            setExportMenuOpen(false);
                            exportSelectedMarkdown();
                          }}
                        >
                          <FileDown size={14} aria-hidden="true" />
                          <span className={styles.headerMenuItemText}>
                            {c.exportOptionMd}
                          </span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          className={styles.headerMenuItem}
                          disabled={!store.notes.length}
                          onClick={() => {
                            setExportMenuOpen(false);
                            exportNotes();
                          }}
                        >
                          <FileJson size={14} aria-hidden="true" />
                          <span className={styles.headerMenuItemText}>
                            {c.exportOptionJson}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                  <ActionButton
                    variant="ghost"
                    size="sm"
                    iconOnly
                    dangerHover
                    onClick={() => setModal({ kind: "delete", note: selected })}
                    title={c.deleteNote}
                    aria-label={c.deleteNote}
                  >
                    <Trash2 size={14} />
                  </ActionButton>
                </div>
              </div>
              <div className="notes-editor-fields notes-editor-fields--direct">
                <NotesRichEditor
                  key={selected.id}
                  note={selected}
                  notes={store.notes}
                  onOpenNote={openLinkedNote}
                  autoFocus={autoFocusNoteId === selected.id}
                  onChange={(content, richText) => edit({ content, richText })}
                  onError={setActionError}
                />
              </div>
              <div className="notes-editor-footer">
                <span>
                  {c.wordsCount.replace(
                    "{count}",
                    String(
                      selected.content.trim()
                        ? selected.content.trim().split(/\s+/).length
                        : 0
                    )
                  )}{" "}
                  ·{" "}
                  {c.charactersLimit.replace(
                    "{count}",
                    selected.content.length.toLocaleString()
                  )}
                </span>
                <span className="notes-footer-dates">
                  <time dateTime={new Date(selected.updatedAt).toISOString()}>
                    {c.lastUpdated.replace("{time}", formatNoteTime(selected.updatedAt))}
                  </time>
                  <span aria-hidden="true">·</span>
                  <span>
                    {c.createdAt.replace("{time}", formatNoteTime(selected.createdAt))}
                  </span>
                </span>
              </div>
            </>
          ) : (
            <div className="notes-editor-empty">
              <span className="notes-empty-icon">
                <StickyNote size={31} />
              </span>
              <span className="notes-eyebrow">{c.emptyEyebrow}</span>
              <h2>{c.emptyHeading}</h2>
              <p>{c.emptyBody}</p>
              <ActionButton variant="primary" onClick={newNote} disabled={!store.loaded}>
                <Plus size={16} />
                {c.createNote}
              </ActionButton>
            </div>
          )}
        </section>
      </div>
      <p className="notes-privacy">
        <ShieldCheck size={16} />
        <span>
          <strong>{c.privacyStrong}</strong>
          {c.privacyBody}
        </span>
      </p>
      <ModalDialog
        open={organizationDialog !== null}
        onClose={() => setOrganizationDialog(null)}
        title={
          organizationDialog?.kind === "rename"
            ? organization.renameFolder
            : organizationDialog?.kind === "remove"
              ? organization.removeFolder
              : organization.newFolder
        }
        maxWidth={440}
      >
        <form
          className={styles.organizationForm}
          onSubmit={(event) => {
            event.preventDefault();
            saveOrganization();
          }}
        >
          {organizationDialog?.kind === "remove" ? (
            <p>
              {organization.removeDescription.replace(
                "{folder}",
                organizationDialog.folder
              )}
            </p>
          ) : (
            <TextField
              label={organization.folderName}
              value={organizationInput}
              maxLength={NOTES_LIMITS.folderName}
              onChange={(event) => setOrganizationInput(event.target.value)}
            />
          )}
          {organizationError && <Alert variant="error">{organizationError}</Alert>}
          <div className={styles.organizationRow}>
            <ActionButton variant="secondary" onClick={() => setOrganizationDialog(null)}>
              {t.common.cancel}
            </ActionButton>
            <ActionButton
              type="submit"
              variant={organizationDialog?.kind === "remove" ? "danger" : "primary"}
            >
              {organizationDialog?.kind === "remove"
                ? organization.removeFolder
                : organization.save}
            </ActionButton>
          </div>
        </form>
      </ModalDialog>
      <ConfirmDialog
        open={modal !== null}
        onClose={closeModal}
        onConfirm={confirm}
        maxWidth={modal?.kind === "import" ? 520 : undefined}
        eyebrow={
          modal?.kind === "import"
            ? c.modal.eyebrowImport
            : modal?.kind === "reload" || modal?.kind === "keep"
              ? c.modal.eyebrowSync
              : c.modal.eyebrowNotes
        }
        tone={
          modal?.kind === "delete" ||
          modal?.kind === "reset" ||
          (modal?.kind === "import" && importMode === "replace")
            ? "danger"
            : "primary"
        }
        title={
          modal?.kind === "delete"
            ? c.modal.titleDelete
            : modal?.kind === "import"
              ? c.modal.titleImport
              : modal?.kind === "reset"
                ? c.modal.titleReset
                : modal?.kind === "reload"
                  ? c.modal.titleReload
                  : c.modal.titleKeep
        }
        description={
          modal?.kind === "delete" ? (
            c.modal.descDelete.replace(
              "{title}",
              modal.note.title.trim() || c.untitledNote
            )
          ) : modal?.kind === "import" ? (
            <>
              <strong>
                {(modal.document.notes.length === 1
                  ? c.modal.descImportValidSingular
                  : c.modal.descImportValidPlural
                ).replace("{count}", String(modal.document.notes.length))}
              </strong>
              {c.modal.descImportFound
                .replace("{name}", modal.name)
                .replace("{existing}", String(store.notes.length))}
            </>
          ) : modal?.kind === "reset" ? (
            c.modal.descReset
          ) : modal?.kind === "reload" ? (
            c.modal.descReload
          ) : (
            c.modal.descKeep
          )
        }
        confirmLabel={
          modal?.kind === "delete"
            ? c.modal.confirmDelete
            : modal?.kind === "import"
              ? importMode === "replace"
                ? c.modal.confirmReplace
                : c.modal.confirmImport
              : modal?.kind === "reset"
                ? c.modal.confirmReset
                : modal?.kind === "reload"
                  ? c.modal.confirmReload
                  : c.modal.confirmKeep
        }
      >
        {modal?.kind === "import" && (
          <>
            <fieldset className="notes-import-options">
              <legend>{c.modal.importLegend}</legend>
              {(
                c.modal.importModes as unknown as readonly [ImportMode, string, string][]
              ).map(([value, label, description]) => (
                <label key={value}>
                  <input
                    type="radio"
                    name="import-mode"
                    value={value}
                    checked={importMode === value}
                    onChange={() => setImportMode(value)}
                  />
                  <span>
                    <strong>{label}</strong>
                    <small>{description}</small>
                  </span>
                </label>
              ))}
            </fieldset>
            {importMode === "replace" && (
              <p className="notes-import-warning">
                {c.modal.replaceWarning.replace("{count}", String(store.notes.length))}
              </p>
            )}
          </>
        )}
        {actionError && (
          <p className="notes-action-message is-error" role="alert">
            {actionError}
          </p>
        )}
      </ConfirmDialog>
      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
