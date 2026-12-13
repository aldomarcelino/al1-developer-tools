"use client";

import { TextField } from "@/components/ui/text-field";
import { trackToolUsed } from "@/lib/browser/analytics";

import styles from "../styles.module.css";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  FileDown,
  FileText,
  Info,
  Loader2,
  Pin,
  PinOff,
  Plus,
  Search,
  ShieldCheck,
  StickyNote,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { NotesIconButton } from "./notes-icon-button";
import { NotesRichEditor } from "./notes-rich-editor";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { InlineTitleInput } from "@/components/ui/inline-title-input";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { downloadBlob } from "@/lib/browser/download";
import { useI18n } from "@/lib/i18n/context";
import { useLocalNotes } from "@/features/notes/hooks/use-local-notes";
import {
  addNote,
  createNote,
  deleteNote,
  duplicateNote,
  formatNoteTime,
  importNotes,
  NOTES_LIMITS,
  parseNotesDocument,
  pinNote,
  searchNotes,
  serializeNotes,
  updateNote,
  type ImportMode,
  type Note,
} from "@/features/notes/lib/notes";

type Modal =
  | { kind: "delete"; note: Note }
  | { kind: "import"; notes: Note[]; name: string }
  | { kind: "reset" | "reload" | "keep" };
function downloadText(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function extractNoteTitle(content: string, explicitTitle: string): string {
  const custom = explicitTitle.trim();
  if (custom) return custom.slice(0, NOTES_LIMITS.title);
  const firstLine = content
    .split("\n")
    .map((line) => line.trim())
    .find(Boolean);
  return firstLine ? firstLine.slice(0, NOTES_LIMITS.title) : "";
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

export function NotesWorkspace() {
  const { t } = useI18n();
  const c = t.notesApp.workspace;
  const store = useLocalNotes();
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [autoFocusNoteId, setAutoFocusNoteId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [panel, setPanel] = useState<"list" | "editor">("list");
  const [modal, setModal] = useState<Modal | null>(null);
  const [importMode, setImportMode] = useState<ImportMode>("copies");
  const [actionError, setActionError] = useState("");
  const [reading, setReading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const editorPane = useRef<HTMLElement>(null);
  const listPane = useRef<HTMLElement>(null);
  const dialogReturnFocus = useRef<HTMLElement | null>(null);
  const importButton = useRef<HTMLButtonElement>(null);
  const sorted = useMemo(() => searchNotes(store.notes, ""), [store.notes]);
  const visible = useMemo(() => searchNotes(store.notes, query), [store.notes, query]);
  const selected =
    store.notes.find((note) => note.id === selectedId) || sorted[0] || null;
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
  function newNote() {
    act(() => {
      const note = createNote();
      store.change((notes) => addNote(notes, note));
      trackToolUsed("notes");
      setSelectedId(note.id);
      setAutoFocusNoteId(note.id);
      setQuery("");
      setPanel("editor");
    });
  }
  function showList() {
    setPanel("list");
    requestAnimationFrame(() => listPane.current?.focus({ preventScroll: true }));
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
    });
  }
  function exportNotes() {
    act(() => {
      downloadText(
        serializeNotes(store.notes),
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
    const md = `# ${title}\n\n${selected.content}\n`;
    downloadBlob(new Blob([md], { type: "text/markdown;charset=utf-8" }), `${slug}.md`);
    showSnackbar(c.exportedMarkdown, "success");
  }
  async function readImport(file?: File) {
    if (!file) return;
    setActionError("");
    setReading(true);
    try {
      if (file.size > NOTES_LIMITS.fileBytes)
        throw new Error(c.fileTooLarge);
      const data = parseNotesDocument(await file.text());
      setImportMode("copies");
      setModal({ kind: "import", notes: data.notes, name: file.name });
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
        store.change((notes) => importNotes(notes, modal.notes, importMode));
        setSelectedId(null);
        setQuery("");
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
          <ActionButton
            variant="secondary"
            size="sm"
            onClick={exportNotes}
            disabled={!store.loaded || !store.notes.length}
          >
            <Download size={14} />
            {c.exportJson}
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
              {store.loaded && store.notes.length > 0 && (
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
      <div className="notes-mobile-switch" aria-label={c.panelsAria}>
        <SegmentedTabs
          size="sm"
          value={panel}
          ariaLabel={c.panelsAria}
          onChange={(next) => {
            if (next === "editor" && !selected) return;
            setPanel(next);
          }}
          options={[
            { value: "list", label: c.tabNotes, badge: store.notes.length },
            { value: "editor", label: c.tabEditor },
          ]}
        />
      </div>
      <div
        className={`notes-workspace notes-show-${panel}`}
        aria-busy={store.status === "loading"}
      >
        <section
          className="notes-list-pane"
          aria-label={c.yourNotesAria}
          ref={listPane}
          tabIndex={-1}
        >
          <div className="notes-list-heading">
            <strong>
              {c.yourNotes} <span>{store.notes.length}</span>
            </strong>
            <span>{c.pinnedFirst}</span>
          </div>
          <div className="notes-search">
            <Search size={16} />
            <TextField
              type="search"
              aria-label={c.searchAria}
              placeholder={c.searchPlaceholder}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              disabled={!store.loaded}
              standalone
            />
            {query && (
              <button
                className="icon-button"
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
                  {store.status === "loading"
                    ? c.openingNotes
                    : c.resolveStorageIssue}
                </p>
              </div>
            ) : !visible.length ? (
              <div className="notes-empty-list">
                {query ? <Search size={26} /> : <StickyNote size={28} />}
                <strong>{query ? c.noMatchingNotes : c.cleanSlate}</strong>
                <p>
                  {query ? c.tryDifferentWord : c.saveFirstThought}
                </p>
                {query ? (
                  <button className="notes-text-button" onClick={() => setQuery("")}>
                    {c.clearSearch}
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
                return (
                <div
                  key={note.id}
                  className={`notes-list-item ${selected?.id === note.id ? "is-selected" : ""}`}
                  role="group"
                  aria-label={displayTitle}
                >
                  <button
                    className="notes-select-note"
                    aria-current={selected?.id === note.id ? "true" : undefined}
                    onClick={() => {
                      setSelectedId(note.id);
                      setAutoFocusNoteId(null);
                      setPanel("editor");
                      requestAnimationFrame(() =>
                        editorPane.current?.focus({ preventScroll: true })
                      );
                    }}
                  >
                    <span className="notes-list-title">
                      {note.pinned && <Pin size={12} aria-label={c.pinnedAria} />}
                      <strong>{displayTitle}</strong>
                    </span>
                    <span className="notes-list-preview">{displayPreview}</span>
                  </button>
                  <div className="notes-list-item-footer">
                    <time
                      dateTime={new Date(note.updatedAt).toISOString()}
                      title={c.lastUpdated.replace("{time}", formatNoteTime(note.updatedAt))}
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
          <div className="notes-list-footer">
            <ShieldCheck size={13} />
            {c.notesStayOnDevice}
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
                <InlineTitleInput
                  size="md"
                  className="notes-header-title-input"
                  aria-label={c.noteTitleAria}
                  placeholder={
                    extractNoteTitle(selected.content, "") || c.untitledNote
                  }
                  value={selected.title}
                  maxLength={NOTES_LIMITS.title}
                  onChange={(e) => edit({ title: e.target.value })}
                />
                <div className="notes-editor-quick-actions" aria-label={c.noteActionsAria}>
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
                  <ActionButton
                    variant="ghost"
                    size="sm"
                    iconOnly
                    onClick={exportSelectedMarkdown}
                    title={c.exportMarkdown}
                    aria-label={c.exportMarkdown}
                  >
                    <FileDown size={14} />
                  </ActionButton>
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
              <ActionButton
                variant="primary"
                onClick={newNote}
                disabled={!store.loaded}
              >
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
                {(modal.notes.length === 1
                  ? c.modal.descImportValidSingular
                  : c.modal.descImportValidPlural
                ).replace("{count}", String(modal.notes.length))}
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
                c.modal.importModes as unknown as readonly [
                  ImportMode,
                  string,
                  string,
                ][]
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
