"use client";

import { trackToolUsed } from "@/lib/browser/analytics";

import styles from "../styles.module.css";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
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
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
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
const copyByLocale = {
  en: {
    toolTitle: "Notes",
    actionFailed: "This action could not be completed.",
    exportNotice: "JSON export downloaded. Keep your backup somewhere safe.",
    fileTooLarge: "Choose a JSON export smaller than 5 MB.",
    readFailed: "Could not read this file.",
    importApplied: "Import applied to the editor.",
    status: {
      loading: "Opening local notes…",
      pending: "Unsaved changes · saving shortly…",
      saved: "Saved in this browser",
      error: "Not saved · action needed",
      ready: "Ready · no notes saved yet",
    },
    newNote: "New note",
    importJson: "Import JSON",
    exportJson: "Export JSON",
    recovery: {
      loadOtherTab: "Load other tab’s version",
      keepThisTab: "Keep this tab’s version",
      retrySave: "Retry saving",
      retryOpen: "Retry opening notes",
      downloadRaw: "Download original data",
      resetLocal: "Reset local notes",
      exportUnsaved: "Export unsaved notes",
    },
    panelsAria: "Notes panels",
    tabNotes: "Notes",
    tabEditor: "Editor",
    yourNotesAria: "Your notes",
    yourNotes: "Your notes",
    pinnedFirst: "Pinned first",
    searchAria: "Search notes",
    searchPlaceholder: "Search title or content…",
    clearSearchAria: "Clear notes search",
    openingNotes: "Opening your notes…",
    resolveStorageIssue: "Resolve the storage issue above to continue.",
    noMatchingNotes: "No matching notes",
    cleanSlate: "A clean slate.",
    tryDifferentWord: "Try a different word or clear your search.",
    saveFirstThought: "Save your first thought. It doesn’t need to be polished.",
    clearSearch: "Clear search",
    createFirstNote: "Create your first note",
    untitledNote: "Untitled note",
    pinnedAria: "Pinned",
    noContentYet: "No content yet",
    lastUpdated: (time: string) => `Last updated ${time}`,
    noteActionsAria: "Note actions",
    unpinNote: "Unpin note",
    pinNote: "Pin note",
    duplicateNote: "Duplicate note",
    deleteNote: "Delete note",
    notesStayOnDevice: "Your notes stay on this device.",
    noteEditorAria: "Note editor",
    backToNotesAria: "Back to notes",
    allNotes: "All notes",
    noteTitleAria: "Note title",
    charactersLimit: (count: string) => `${count} / 100,000 characters`,
    createdAt: (time: string) => `Created ${time}`,
    emptyEyebrow: "A LITTLE SPACE TO THINK",
    emptyHeading: "Keep the useful bits.",
    emptyBody:
      "Meeting notes, a checklist, or your next idea. Pick a note, or start a fresh one.",
    createNote: "Create a note",
    privacyStrong: "Local means local.",
    privacyBody:
      " Notes are stored only in this browser, are not encrypted by this tool, and do not sync across devices. Clearing site data removes them. Export backups, and avoid passwords, API keys, or other sensitive credentials.",
    modal: {
      eyebrowImport: "Import notes",
      eyebrowSync: "Sync conflict",
      eyebrowNotes: "Notes",
      titleDelete: "Delete this note?",
      titleImport: "Import your notes",
      titleReset: "Reset local notes?",
      titleReload: "Load the other version?",
      titleKeep: "Keep this tab’s version?",
      descDelete: (title: string) =>
        `“${title}” will be permanently removed from this browser. Export a backup first if you need to keep it.`,
      descImportValid: (count: number) =>
        `${count} valid ${count === 1 ? "note" : "notes"}`,
      descImportFound: (name: string, existing: number) =>
        ` found in ${name}. You currently have ${existing}.`,
      descReset:
        "This permanently replaces unreadable stored data with an empty collection. Download the original data above before resetting.",
      descReload:
        "Unsaved changes in this tab will be discarded and the stored version will be loaded.",
      descKeep:
        "This overwrites the stored version with the notes currently open in this tab. Changes from the other tab will be replaced.",
      confirmDelete: "Delete note",
      confirmReplace: "Replace all notes",
      confirmImport: "Import notes",
      confirmReset: "Reset notes",
      confirmReload: "Discard & load",
      confirmKeep: "Overwrite with this tab",
      importLegend: "How should these notes be imported?",
      importModes: [
        [
          "copies",
          "Add as copies",
          "Keep every existing note. Imported notes receive new IDs.",
        ],
        [
          "merge",
          "Merge by ID",
          "Add new IDs. Matching IDs are overwritten with the imported version.",
        ],
        [
          "replace",
          "Replace all notes",
          "Remove your current collection and use only the imported notes.",
        ],
      ] as const,
      replaceWarning: (count: number) =>
        `This replaces all ${count} existing notes. Export a backup before continuing.`,
    },
  },
  id: {
    toolTitle: "Catatan",
    actionFailed: "Tindakan ini tidak dapat diselesaikan.",
    exportNotice: "Ekspor JSON berhasil diunduh. Simpan cadangan Anda di tempat yang aman.",
    fileTooLarge: "Pilih file ekspor JSON yang lebih kecil dari 5 MB.",
    readFailed: "Gagal membaca file ini.",
    importApplied: "Hasil impor diterapkan ke editor.",
    status: {
      loading: "Membuka catatan lokal…",
      pending: "Perubahan belum tersimpan · segera menyimpan…",
      saved: "Tersimpan di browser ini",
      error: "Belum tersimpan · perlu tindakan",
      ready: "Siap · belum ada catatan tersimpan",
    },
    newNote: "Catatan baru",
    importJson: "Impor JSON",
    exportJson: "Ekspor JSON",
    recovery: {
      loadOtherTab: "Muat versi tab lain",
      keepThisTab: "Pertahankan versi tab ini",
      retrySave: "Coba simpan lagi",
      retryOpen: "Coba buka catatan lagi",
      downloadRaw: "Unduh data asli",
      resetLocal: "Reset catatan lokal",
      exportUnsaved: "Ekspor catatan yang belum tersimpan",
    },
    panelsAria: "Panel catatan",
    tabNotes: "Catatan",
    tabEditor: "Editor",
    yourNotesAria: "Catatan Anda",
    yourNotes: "Catatan Anda",
    pinnedFirst: "Disematkan di atas",
    searchAria: "Cari catatan",
    searchPlaceholder: "Cari judul atau isi…",
    clearSearchAria: "Bersihkan pencarian catatan",
    openingNotes: "Membuka catatan Anda…",
    resolveStorageIssue: "Selesaikan masalah penyimpanan di atas untuk melanjutkan.",
    noMatchingNotes: "Tidak ada catatan yang cocok",
    cleanSlate: "Mulai dari lembar baru.",
    tryDifferentWord: "Coba kata kunci lain atau bersihkan pencarian.",
    saveFirstThought: "Simpan ide pertama Anda. Tidak perlu langsung rapi.",
    clearSearch: "Bersihkan pencarian",
    createFirstNote: "Buat catatan pertama",
    untitledNote: "Catatan tanpa judul",
    pinnedAria: "Disematkan",
    noContentYet: "Belum ada isi",
    lastUpdated: (time: string) => `Terakhir diperbarui ${time}`,
    noteActionsAria: "Aksi catatan",
    unpinNote: "Lepas sematan",
    pinNote: "Sematkan catatan",
    duplicateNote: "Duplikat catatan",
    deleteNote: "Hapus catatan",
    notesStayOnDevice: "Catatan Anda tetap tersimpan di perangkat ini.",
    noteEditorAria: "Editor catatan",
    backToNotesAria: "Kembali ke daftar catatan",
    allNotes: "Semua catatan",
    noteTitleAria: "Judul catatan",
    charactersLimit: (count: string) => `${count} / 100.000 karakter`,
    createdAt: (time: string) => `Dibuat ${time}`,
    emptyEyebrow: "RUANG TENANG UNTUK BERPIKIR",
    emptyHeading: "Simpan hal-hal penting.",
    emptyBody:
      "Catatan rapat, daftar periksa, atau ide berikutnya. Pilih catatan yang ada atau buat yang baru.",
    createNote: "Buat catatan",
    privacyStrong: "Lokal berarti tetap lokal.",
    privacyBody:
      " Catatan hanya disimpan di browser ini, tidak dienkripsi oleh alat ini, dan tidak disinkronkan antar perangkat. Menghapus data situs akan menghapusnya. Ekspor cadangan secara berkala, dan hindari menyimpan kata sandi, kunci API, atau kredensial sensitif lainnya.",
    modal: {
      eyebrowImport: "Impor catatan",
      eyebrowSync: "Konflik sinkronisasi",
      eyebrowNotes: "Catatan",
      titleDelete: "Hapus catatan ini?",
      titleImport: "Impor catatan Anda",
      titleReset: "Reset catatan lokal?",
      titleReload: "Muat versi yang lain?",
      titleKeep: "Pertahankan versi tab ini?",
      descDelete: (title: string) =>
        `“${title}” akan dihapus permanen dari browser ini. Ekspor cadangan terlebih dahulu jika masih diperlukan.`,
      descImportValid: (count: number) => `${count} catatan valid`,
      descImportFound: (name: string, existing: number) =>
        ` ditemukan di ${name}. Saat ini Anda memiliki ${existing} catatan.`,
      descReset:
        "Tindakan ini mengganti data tersimpan yang tidak terbaca dengan koleksi kosong secara permanen. Unduh data asli di atas sebelum mereset.",
      descReload:
        "Perubahan yang belum disimpan di tab ini akan dibuang dan versi tersimpan akan dimuat.",
      descKeep:
        "Tindakan ini menimpa versi tersimpan dengan catatan yang sedang terbuka di tab ini. Perubahan dari tab lain akan tergantikan.",
      confirmDelete: "Hapus catatan",
      confirmReplace: "Ganti semua catatan",
      confirmImport: "Impor catatan",
      confirmReset: "Reset catatan",
      confirmReload: "Buang & muat",
      confirmKeep: "Timpa dengan tab ini",
      importLegend: "Bagaimana cara mengimpor catatan ini?",
      importModes: [
        [
          "copies",
          "Tambahkan sebagai salinan",
          "Pertahankan semua catatan yang ada. Catatan yang diimpor mendapat ID baru.",
        ],
        [
          "merge",
          "Gabungkan berdasarkan ID",
          "Tambahkan ID baru. ID yang cocok akan ditimpa oleh versi yang diimpor.",
        ],
        [
          "replace",
          "Ganti semua catatan",
          "Hapus koleksi Anda saat ini dan gunakan hanya catatan yang diimpor.",
        ],
      ] as const,
      replaceWarning: (count: number) =>
        `Ini akan mengganti seluruh ${count} catatan yang ada. Ekspor cadangan sebelum melanjutkan.`,
    },
  },
} as const;

export function NotesWorkspace() {
  const { locale } = useI18n();
  const c = copyByLocale[locale];
  const store = useLocalNotes();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [panel, setPanel] = useState<"list" | "editor">("list");
  const [modal, setModal] = useState<Modal | null>(null);
  const [importMode, setImportMode] = useState<ImportMode>("copies");
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [reading, setReading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const titleInput = useRef<HTMLInputElement>(null);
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
      setNotice("");
      action();
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : c.actionFailed
      );
    }
  }
  function newNote() {
    act(() => {
      const note = createNote();
      store.change((notes) => addNote(notes, note));
      trackToolUsed("notes");
      setSelectedId(note.id);
      setQuery("");
      setPanel("editor");
      requestAnimationFrame(() => titleInput.current?.focus());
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
      return latest
        ? updateNote(notes, latest.id, {
            title: changes.title ?? latest.title,
            content: changes.content ?? latest.content,
            ...(changes.richText ? { richText: changes.richText } : {}),
          })
        : notes;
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
      setNotice(c.exportNotice);
    });
  }
  async function readImport(file?: File) {
    if (!file) return;
    setActionError("");
    setNotice("");
    setReading(true);
    try {
      if (file.size > NOTES_LIMITS.fileBytes)
        throw new Error(c.fileTooLarge);
      const data = parseNotesDocument(await file.text());
      setImportMode("copies");
      setModal({ kind: "import", notes: data.notes, name: file.name });
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : c.readFailed
      );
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
        setNotice(c.importApplied);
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
          <button className="button primary" onClick={newNote} disabled={!store.loaded}>
            <Plus size={16} />
            {c.newNote}
          </button>
          <button
            className="button"
            ref={importButton}
            onClick={() => fileInput.current?.click()}
            disabled={!store.loaded || reading}
          >
            {reading ? (
              <Loader2 className="notes-spin" size={15} />
            ) : (
              <Upload size={15} />
            )}
            {c.importJson}
          </button>
          <button
            className="button"
            onClick={exportNotes}
            disabled={!store.loaded || !store.notes.length}
          >
            <Download size={15} />
            {c.exportJson}
          </button>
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
        <p className="notes-action-message is-error" role="alert">
          {actionError}
        </p>
      )}
      {notice && (
        <p className="notes-action-message" role="status">
          {notice}
        </p>
      )}
      <div className="notes-mobile-switch" aria-label={c.panelsAria}>
        <button aria-pressed={panel === "list"} onClick={() => setPanel("list")}>
          {c.tabNotes} <span>{store.notes.length}</span>
        </button>
        <button
          aria-pressed={panel === "editor"}
          disabled={!selected}
          onClick={() => setPanel("editor")}
        >
          {c.tabEditor}
        </button>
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
            <input
              type="search"
              aria-label={c.searchAria}
              placeholder={c.searchPlaceholder}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              disabled={!store.loaded}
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
              visible.map((note) => (
                <div
                  key={note.id}
                  className={`notes-list-item ${selected?.id === note.id ? "is-selected" : ""}`}
                  role="group"
                  aria-label={note.title.trim() || c.untitledNote}
                >
                  <button
                    className="notes-select-note"
                    aria-current={selected?.id === note.id ? "true" : undefined}
                    onClick={() => {
                      setSelectedId(note.id);
                      setPanel("editor");
                      requestAnimationFrame(() =>
                        editorPane.current?.focus({ preventScroll: true })
                      );
                    }}
                  >
                    <span className="notes-list-title">
                      {note.pinned && <Pin size={12} aria-label={c.pinnedAria} />}
                      <strong>{note.title.trim() || c.untitledNote}</strong>
                    </span>
                    <span className="notes-list-preview">
                      {note.content.trim().replace(/\s+/g, " ") || c.noContentYet}
                    </span>
                  </button>
                  <div className="notes-list-item-footer">
                    <time dateTime={new Date(note.updatedAt).toISOString()}>
                      {c.lastUpdated(formatNoteTime(note.updatedAt))}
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
              ))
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
              </div>
              <div className="notes-editor-fields">
                <input
                  ref={titleInput}
                  className="notes-title-input"
                  aria-label={c.noteTitleAria}
                  placeholder={c.untitledNote}
                  value={selected.title}
                  maxLength={NOTES_LIMITS.title}
                  onChange={(e) => edit({ title: e.target.value })}
                />
                <time
                  className="notes-updated"
                  dateTime={new Date(selected.updatedAt).toISOString()}
                >
                  {c.lastUpdated(formatNoteTime(selected.updatedAt))}
                </time>
                <NotesRichEditor
                  key={selected.id}
                  note={selected}
                  onChange={(content, richText) => edit({ content, richText })}
                  onError={setActionError}
                />
              </div>
              <div className="notes-editor-footer">
                <span>
                  {c.charactersLimit(selected.content.length.toLocaleString())}
                </span>
                <span>{c.createdAt(formatNoteTime(selected.createdAt))}</span>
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
              <button
                className="button primary"
                onClick={newNote}
                disabled={!store.loaded}
              >
                <Plus size={16} />
                {c.createNote}
              </button>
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
            c.modal.descDelete(modal.note.title.trim() || c.untitledNote)
          ) : modal?.kind === "import" ? (
            <>
              <strong>{c.modal.descImportValid(modal.notes.length)}</strong>
              {c.modal.descImportFound(modal.name, store.notes.length)}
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
              {c.modal.importModes.map(([value, label, description]) => (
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
                {c.modal.replaceWarning(store.notes.length)}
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
    </div>
  );
}
