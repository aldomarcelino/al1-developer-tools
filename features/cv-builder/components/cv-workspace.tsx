"use client";

import { useToolFile } from "@/hooks/use-tool-file";
import { readStudioPhoto } from "../lib/studio-photo";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Bold,
  ChevronDown,
  ChevronUp,
  Columns2,
  Download,
  Eye,
  EyeOff,
  FileDown,
  FileText,
  Italic,
  Link,
  List,
  ListOrdered,
  Minus,
  Plus,
  Redo2,
  Save,
  SlidersHorizontal,
  Underline,
  Undo2,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CustomSelect } from "@/components/ui/custom-select";
import { InlineTitleInput } from "@/components/ui/inline-title-input";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { Snackbar } from "@/components/ui/snackbar";
import { TextField } from "@/components/ui/text-field";
import { useSnackbar } from "@/hooks/use-snackbar";
import { useI18n } from "@/lib/i18n/context";
import { downloadBlob } from "@/lib/browser/download";
import { CV_DRAFT_KEY, CV_STUDIO_KEY } from "@/lib/browser/tool-storage-keys";
import { trackToolUsed } from "@/lib/browser/analytics";
import {
  entry,
  paperSize,
  parseStudio,
  safeLink,
  sectionTitle,
  type Studio,
} from "../lib/studio";
import { createStudio, getTemplate } from "../lib/templates";
import { loadLibrary, saveDocument, saveLibrary } from "../lib/studio-storage";
import { documentText } from "../lib/studio-review";
import { printCv } from "../lib/print-cv";
import { StudioGallery } from "./studio-gallery";
import {
  Sidebar,
  Inspector,
  updateSection,
  type Change,
  type Panel,
} from "./studio-panels";
import {
  paperCss,
  richParts,
  readEditorField,
  StudioPaper,
  type StudioEdit,
} from "./studio-paper";
import s from "./cv-workspace.module.css";

type Hist = { past: Studio[]; current: Studio; future: Studio[] };
const state = (current: Studio): Hist => ({ past: [], current, future: [] });
type Dialog = "export" | "more" | "link" | null;
type Pending = {
  kind: "leave" | "remove" | "clear" | "section" | "unpersist";
  id?: string;
};

function applyField(prev: Studio, field: StudioEdit, value: string): Studio {
  if (field.profile)
    return { ...prev, profile: { ...prev.profile, [field.profile]: value } };
  if (!field.section) return prev;
  return updateSection(prev, field.section, (sec) => {
    if (field.field === "heading") return { ...sec, title: value };
    return {
      ...sec,
      entries: sec.entries.map((item) => {
        if (item.id !== field.entry) return item;
        if (field.field === "body") {
          if (field.part === undefined) return { ...item, body: value };
          const parts = richParts(item.body);
          parts[field.part] = value;
          return { ...item, body: parts.join("") };
        }
        return { ...item, [field.field!]: value };
      }),
    };
  });
}

export function CvWorkspace() {
  const { locale, t } = useI18n();
  const copy = t.cvBuilder;
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();
  const [history, setHistory] = useState<Hist>();
  const [session, setSession] = useState<Hist>();
  const [library, setLibrary] = useState<Studio[]>([]);
  const [saved, setSaved] = useState(false);
  const [saveState, setSaveState] = useState<"saved" | "saving" | "error">("saved");
  const [panel, setPanel] = useState<Panel>("sections");
  const [left, setLeft] = useState(true),
    [right, setRight] = useState(true),
    [preview, setPreview] = useState(false);
  const [sheet, setSheet] = useState<"left" | "right" | null>(null);
  const [selected, setSelected] = useState<string>();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [pending, setPending] = useState<Pending>();
  const [rename, setRename] = useState<Studio>();
  const [link, setLink] = useState("");
  const [linkLabel, setLinkLabel] = useState("");
  const [overflow, setOverflow] = useState(false);
  const [pages, setPages] = useState(1),
    [page, setPage] = useState(1);
  const [zoom, setZoom] = useState<"width" | "page" | number>("width");
  const [viewport, setViewport] = useState({ width: 720, height: 860 });
  const [format, setFormat] = useState<{ left: number; top: number; website: boolean }>();
  const [exporting, setExporting] = useState(false);
  const doc = history?.current;
  const selectedSection = doc?.sections.find((item) => item.id === selected);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null),
    pagesRef = useRef<HTMLDivElement>(null);
  const exportRef = useRef<HTMLDivElement>(null),
    picker = useRef<HTMLInputElement>(null);
  const linkTarget = useRef<{ node: HTMLElement; range: Range; website: boolean } | null>(
    null
  );
  const afterLinkClose = useRef<(() => void) | null>(null);
  const isEditing = Boolean(doc);
  const documentId = doc?.id;
  const activeField = useRef<{
    node: HTMLElement;
    rich: boolean;
    field: StudioEdit;
  } | null>(null);
  const savedVersion = useRef<Studio | undefined>(undefined);

  useEffect(() => {
    const update = () => {
      try {
        setLibrary(loadLibrary(locale));
      } catch {
        setLibrary([]);
      }
    };
    update();
    const external = (event: StorageEvent) => {
      if (event.key !== CV_STUDIO_KEY && event.key !== CV_DRAFT_KEY && event.key !== null)
        return;
      update();
      try {
        if (documentId && !loadLibrary(locale).some((item) => item.id === documentId))
          setSaved(false);
      } catch {
        setSaved(false);
      }
    };
    window.addEventListener("storage", external);
    return () => window.removeEventListener("storage", external);
  }, [documentId, locale]);

  useEffect(() => {
    const node = dialogRef.current;
    if (!node || !isEditing) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (!node.open) node.showModal();
    return () => {
      if (node.open) node.close();
      document.body.style.overflow = overflow;
    };
  }, [isEditing]);

  useEffect(() => {
    const root = stage.current;
    if (!root || !isEditing) return;
    const observer = new ResizeObserver(([event]) =>
      setViewport({ width: event.contentRect.width, height: event.contentRect.height })
    );
    observer.observe(root);
    return () => observer.disconnect();
  }, [isEditing]);

  useEffect(() => {
    if (!doc || !saved) return;
    const root = dialogRef.current;
    const write = () => {
      const active = activeField.current;
      const snapshot =
        active && active.node.isConnected && !active.node.dataset.cvComposing
          ? {
              ...applyField(
                doc,
                active.field,
                readEditorField(active.node, active.rich, active.field)
              ),
              updated: Date.now(),
            }
          : doc;
      try {
        saveDocument(snapshot, locale);
        savedVersion.current = snapshot;
        setSaveState("saved");
      } catch {
        setSaveState("error");
      }
    };
    let delay = 0;
    const schedule = () => {
      setSaveState("saving");
      clearTimeout(delay);
      delay = window.setTimeout(write, 380);
    };
    if (savedVersion.current !== doc) schedule();
    root?.addEventListener("input", schedule);
    root?.addEventListener("compositionend", schedule);
    window.addEventListener("pagehide", write);
    return () => {
      clearTimeout(delay);
      root?.removeEventListener("input", schedule);
      root?.removeEventListener("compositionend", schedule);
      window.removeEventListener("pagehide", write);
    };
  }, [doc, locale, saved]);

  const change: Change = useCallback((update) => {
    setHistory((current) => {
      if (!current) return current;
      const next = { ...update(current.current), updated: Date.now() };
      return {
        past: [...current.past.slice(-79), current.current],
        current: next,
        future: [],
      };
    });
  }, []);

  const undo = useCallback(
    () =>
      setHistory((h) =>
        h?.past.length
          ? {
              past: h.past.slice(0, -1),
              current: h.past.at(-1)!,
              future: [h.current, ...h.future],
            }
          : h
      ),
    []
  );
  const redo = useCallback(
    () =>
      setHistory((h) =>
        h?.future.length
          ? {
              past: [...h.past, h.current],
              current: h.future[0],
              future: h.future.slice(1),
            }
          : h
      ),
    []
  );

  useEffect(() => {
    const node = dialogRef.current;
    if (!node || !isEditing) return;
    const key = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        target.closest(
          "input,textarea,[contenteditable=true],[contenteditable=plaintext-only]"
        )
      )
        return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
      }
    };
    const selection = () => {
      const value = window.getSelection();
      const active = activeField.current;
      const field = active?.node;
      const website =
        active?.field.profile === "website" || active?.field.profile === "websiteLabel";
      if (
        !field ||
        (!active?.rich && !website) ||
        !value?.rangeCount ||
        !field.contains(value.anchorNode) ||
        !field.contains(value.focusNode)
      ) {
        setFormat(undefined);
        return;
      }
      const next = value.getRangeAt(0);
      const caret = next.getBoundingClientRect();
      const bounds = caret.height ? caret : field.getBoundingClientRect();
      setFormat({
        left: Math.max(8, Math.min(window.innerWidth - 250, bounds.left)),
        top: bounds.top > 60 ? bounds.top - 42 : bounds.bottom + 5,
        website,
      });
    };
    node.addEventListener("keydown", key);
    document.addEventListener("selectionchange", selection);
    return () => {
      node.removeEventListener("keydown", key);
      document.removeEventListener("selectionchange", selection);
    };
  }, [isEditing, redo, undo]);

  function open(next: Studio, persist = false, resume?: Hist) {
    savedVersion.current = persist ? next : undefined;
    setHistory(resume ?? state(next));
    if (resume) setSession(undefined);
    setSaved(persist);
    setSaveState("saved");
    setPanel("sections");
    setSelected(undefined);
    setPreview(false);
    setSheet(null);
    setZoom("width");
    setPage(1);
  }

  function refresh() {
    setLibrary(loadLibrary(locale));
  }
  function updateLibrary(next: Studio[]) {
    try {
      saveLibrary(next);
      setLibrary(next);
    } catch {
      showSnackbar(copy.saveFailed, "error");
    }
  }
  function persistDraft(draft: Studio) {
    try {
      saveDocument(draft, locale);
      savedVersion.current = draft;
      setSaved(true);
      setSaveState("saved");
      setSession((previous) =>
        previous?.current.id === draft.id ? undefined : previous
      );
      refresh();
      return true;
    } catch {
      setSaveState("error");
      showSnackbar(copy.saveFailed, "error");
      return false;
    }
  }
  function toggleSave(confirmed = false) {
    if (!doc) return;
    try {
      if (saved) {
        if (!confirmed) {
          setDialog(null);
          setPending({ kind: "unpersist" });
          return;
        }
        const list = loadLibrary(locale).filter((item) => item.id !== doc.id);
        saveLibrary(list);
        setLibrary(list);
        setSaved(false);
      } else {
        persistDraft(doc);
      }
    } catch {
      showSnackbar(copy.saveFailed, "error");
    }
  }
  function leave(saveBeforeLeaving = false) {
    if (!history) return;
    if (saved || saveBeforeLeaving) {
      if (!persistDraft(history.current)) return false;
    } else {
      setSession(history);
    }
    setHistory(undefined);
    setDialog(null);
    setSheet(null);
    setPending(undefined);
    return true;
  }
  function requestLeave() {
    if (saved) leave();
    else setPending({ kind: "leave" });
  }
  function confirm() {
    if (!pending) return;
    if (pending.kind === "unpersist") toggleSave(true);
    if (pending.kind === "section")
      change((prev) => ({
        ...prev,
        sections: prev.sections.filter((item) => item.id !== pending.id),
      }));
    if (pending.kind === "remove")
      updateLibrary(library.filter((item) => item.id !== pending.id));
    if (pending.kind === "clear") {
      try {
        localStorage.removeItem(CV_DRAFT_KEY);
        updateLibrary([]);
      } catch {
        showSnackbar(copy.saveFailed, "error");
      }
    }
    setPending(undefined);
  }
  async function importFile(file: File) {
    try {
      if (file.size > 5_000_000) throw Error("Backup too large");
      const imported = parseStudio(await file.text(), locale);
      open({ ...imported, id: crypto.randomUUID(), updated: Date.now() });
    } catch {
      showSnackbar(copy.invalid, "error");
    }
  }
  function edit(field: StudioEdit, value: string) {
    change((prev) => applyField(prev, field, value));
  }
  const jump = useCallback((id: string) => {
    setSelected(id === "profile" ? undefined : id);
    setSheet(null);
    requestAnimationFrame(() => {
      const nodes = pagesRef.current?.querySelectorAll<HTMLElement>(
        id === "profile" ? "[data-cv-header]" : "[data-cv-section]"
      );
      const node = Array.from(nodes ?? []).find(
        (el) => id === "profile" || el.dataset.cvSection === id
      );
      if (node) {
        node.scrollIntoView({ behavior: "instant", block: "center" });
        node
          .querySelector<HTMLElement>("[contenteditable]")
          ?.focus({ preventScroll: true });
      }
    });
  }, []);
  const focusField = useCallback(
    (node: HTMLElement | null, rich: boolean, field: StudioEdit) => {
      activeField.current = node ? { node, rich, field } : null;
      if (!node) setFormat(undefined);
    },
    []
  );

  const [incomingPhoto, setIncomingPhoto] = useState<File>();
  useToolFile("cv-builder", (file, mode) => {
    if (mode === "backup") void importFile(file);
    else setIncomingPhoto(file);
  });

  async function applyIncomingPhoto(file: File) {
    try {
      const photo = await readStudioPhoto(file);
      change((prev) => ({ ...prev, profile: { ...prev.profile, photo } }));
      setIncomingPhoto(undefined);
      if (doc && !getTemplate(doc.template).photo) showSnackbar(copy.photoHidden, "info");
    } catch {
      showSnackbar(copy.photoFailed, "error");
    }
  }

  function openLink() {
    const active = activeField.current;
    const selection = window.getSelection();
    if (!active || !selection?.rangeCount) return;
    const selectedRange = selection.getRangeAt(0);
    if (!active.node.contains(selectedRange.commonAncestorContainer)) return;
    const website =
      active.field.profile === "website" || active.field.profile === "websiteLabel";
    const start = selectedRange.startContainer;
    const anchor = (start instanceof Element ? start : start.parentElement)?.closest("a");
    const currentLink = active.node.contains(anchor ?? null) ? anchor : null;
    const targetRange = selectedRange.cloneRange();
    if (currentLink && targetRange.collapsed) targetRange.selectNode(currentLink);
    linkTarget.current = { node: active.node, range: targetRange, website };
    setLink(
      website ? (doc?.profile.website ?? "") : (currentLink?.getAttribute("href") ?? "")
    );
    setLinkLabel(website ? (doc?.profile.websiteLabel ?? "") : targetRange.toString());
    setDialog("link");
  }

  function confirmLink() {
    const href = safeLink(link);
    const target = linkTarget.current;
    if (!href || !target) return;
    const label = linkLabel.trim();
    afterLinkClose.current = () => {
      if (target.website) {
        target.node.blur();
        change((previous) => ({
          ...previous,
          profile: {
            ...previous.profile,
            website: href,
            websiteLabel: label || undefined,
          },
        }));
      } else if (
        target.node.isConnected &&
        target.node.contains(target.range.commonAncestorContainer)
      ) {
        target.node.focus();
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(target.range);
        if (!target.range.collapsed && label === target.range.toString()) {
          document.execCommand("createLink", false, href);
        } else {
          const anchor = document.createElement("a");
          anchor.href = href;
          anchor.textContent = label || href;
          document.execCommand("insertHTML", false, anchor.outerHTML);
        }
        target.node.blur();
      }
    };
    setDialog(null);
  }

  async function exportFile(kind: "word" | "text" | "backup" | "print") {
    if (!doc || exporting) return;
    setExporting(true);
    const filename =
      doc.title
        .replace(/[^\p{L}\p{N} ._-]/gu, "-")
        .slice(0, 85)
        .trim() || "CV";
    try {
      if (kind === "word") {
        const { wordExport } = await import("../lib/studio-export");
        downloadBlob(await wordExport(doc), filename + ".docx");
      }
      if (kind === "text")
        downloadBlob(
          new Blob([documentText(doc)], { type: "text/plain;charset=utf-8" }),
          filename + ".txt"
        );
      if (kind === "backup")
        downloadBlob(
          new Blob([JSON.stringify(doc, null, 2)], { type: "application/json" }),
          filename + ".json"
        );
      if (kind === "print" && exportRef.current)
        printCv(exportRef.current, filename, doc.design.paper, paperCss);
      trackToolUsed("cv-builder");
    } catch {
      showSnackbar(copy.exportFailed, "error");
    } finally {
      setExporting(false);
    }
  }
  const common = doc
    ? {
        doc,
        copy,
        change,
        select: setSelected,
        selected,
        jump,
        onRemove: (id: string) => setPending({ kind: "section", id }),
      }
    : undefined;
  const size = paperSize(doc?.design.paper ?? "a4");
  const fitWidth = Math.min(1.2, Math.max(0.25, (viewport.width - 30) / size.width));
  const scale =
    zoom === "width"
      ? fitWidth
      : zoom === "page"
        ? Math.min(fitWidth, Math.max(0.25, (viewport.height - 48) / size.height))
        : zoom;
  const panelTabs = ["templates", "sections", "design", "review"] as const;
  const pane = (side: "left" | "right") => {
    if (side === "left") {
      setLeft(true);
      setSheet((current) => (current === "left" ? null : "left"));
    } else {
      setRight(true);
      setSheet((current) => (current === "right" ? null : "right"));
    }
  };

  return (
    <>
      <style>{paperCss}</style>
      {incomingPhoto && !doc && (
        <p className="page-width" role="status">
          {incomingPhoto.name} · {t.common.chooseFileDestination}
        </p>
      )}
      <StudioGallery
        locale={locale}
        copy={copy}
        documents={library}
        sessionDraft={session?.current}
        resumeSession={() => {
          if (session) open(session.current, false, session);
        }}
        create={(template, sample) =>
          open(createStudio(locale, template, sample ? "editor" : undefined))
        }
        open={(item) => open(item, true)}
        rename={setRename}
        duplicate={(item) =>
          updateLibrary([
            {
              ...item,
              id: crypto.randomUUID(),
              title: `${item.title} (${copy.duplicate})`,
              updated: Date.now(),
            },
            ...library,
          ])
        }
        remove={(item) =>
          setPending(item ? { kind: "remove", id: item.id } : { kind: "clear" })
        }
        onImport={() => picker.current?.click()}
      />
      <input
        type="file"
        ref={picker}
        hidden
        accept=".json,application/json"
        onChange={(e) => {
          const file = e.currentTarget.files?.[0];
          e.currentTarget.value = "";
          if (file) void importFile(file);
        }}
      />
      <dialog
        ref={dialogRef}
        className={s.studio}
        aria-label={copy.title}
        onCancel={(e) => {
          if (e.target !== e.currentTarget) return;
          e.preventDefault();
          if (preview) setPreview(false);
          else if (sheet) setSheet(null);
        }}
      >
        {doc && (
          <>
            <header className={s.toolbar}>
              {incomingPhoto && (
                <div className={s.identity}>
                  <ActionButton
                    size="sm"
                    onClick={() => void applyIncomingPhoto(incomingPhoto)}
                  >
                    {copy.photo} · {incomingPhoto.name}
                  </ActionButton>
                  <ActionButton
                    size="sm"
                    variant="ghost"
                    onClick={() => setIncomingPhoto(undefined)}
                  >
                    {t.common.cancel}
                  </ActionButton>
                </div>
              )}
              <div className={s.identity}>
                <ActionButton
                  variant="ghost"
                  size="sm"
                  iconOnly
                  aria-label={copy.back}
                  onClick={requestLeave}
                >
                  <ArrowLeft size={18} />
                </ActionButton>
                <InlineTitleInput
                  aria-label={copy.rename}
                  maxLength={100}
                  value={doc.title}
                  onChange={(e) => change((prev) => ({ ...prev, title: e.target.value }))}
                />
                <span className={s.status} role="status">
                  {!saved
                    ? copy.unsaved
                    : saveState === "saving"
                      ? copy.saving
                      : saveState === "error"
                        ? copy.saveFailed
                        : copy.saved}
                </span>
              </div>
              <div className={s.row}>
                <ActionButton
                  size="sm"
                  variant="ghost"
                  iconOnly
                  aria-label={copy.undo}
                  disabled={!history?.past.length}
                  onClick={undo}
                >
                  <Undo2 size={17} />
                </ActionButton>
                <ActionButton
                  size="sm"
                  variant="ghost"
                  iconOnly
                  aria-label={copy.redo}
                  disabled={!history?.future.length}
                  onClick={redo}
                >
                  <Redo2 size={17} />
                </ActionButton>
                <ActionButton
                  size="sm"
                  variant="ghost"
                  iconOnly
                  aria-label={copy.preview}
                  aria-pressed={preview}
                  onClick={() => {
                    setPreview((value) => !value);
                    setSheet(null);
                  }}
                >
                  {preview ? <EyeOff size={17} /> : <Eye size={17} />}
                </ActionButton>
                {(!saved || saveState === "error") && (
                  <ActionButton size="sm" onClick={() => persistDraft(doc)}>
                    <Save size={16} /> {copy.save}
                  </ActionButton>
                )}
                <ActionButton size="sm" variant="ghost" onClick={() => setDialog("more")}>
                  {copy.actions}
                </ActionButton>
                <ActionButton
                  size="sm"
                  variant="primary"
                  onClick={() => setDialog("export")}
                >
                  <Download size={16} />
                  {copy.export}
                </ActionButton>
              </div>
            </header>

            <div
              className={s.studioBody}
              data-left={(!preview && left) || undefined}
              data-right={(!preview && right) || undefined}
              data-sheet={sheet ?? undefined}
            >
              {!preview && (
                <aside className={s.leftPanel} aria-label={copy.sections}>
                  <div className={s.panelHeading}>
                    <strong>{copy[panel]}</strong>
                    <ActionButton
                      size="sm"
                      variant="ghost"
                      iconOnly
                      aria-label={copy.collapse}
                      onClick={() => {
                        setLeft(false);
                        setSheet(null);
                      }}
                    >
                      <Columns2 size={16} />
                    </ActionButton>
                  </div>
                  <nav className={s.panelNav} aria-label={copy.title}>
                    {panelTabs.map((item) => (
                      <ActionButton
                        key={item}
                        size="sm"
                        variant="ghost"
                        aria-pressed={panel === item}
                        onClick={() => setPanel(item)}
                      >
                        {copy[item]}
                      </ActionButton>
                    ))}
                  </nav>
                  <div className={s.panelBody}>
                    <Sidebar
                      {...common!}
                      panel={panel}
                      pages={pages}
                      chooseTemplate={(id) =>
                        change((prev) => ({
                          ...prev,
                          template: id,
                          design: { ...getTemplate(id).design, paper: prev.design.paper },
                        }))
                      }
                    />
                  </div>
                </aside>
              )}

              <div className={s.canvasArea}>
                <div className={s.canvasTools}>
                  {!preview && (
                    <ActionButton
                      className={s.showLeft}
                      size="sm"
                      iconOnly
                      aria-label={copy.sections}
                      onClick={() => pane("left")}
                    >
                      <Columns2 size={16} />
                    </ActionButton>
                  )}
                  <div className={s.row}>
                    <ActionButton
                      size="sm"
                      variant="ghost"
                      iconOnly
                      aria-label={copy.zoomOut}
                      onClick={() => setZoom(Math.max(0.25, scale - 0.1))}
                    >
                      <Minus size={15} />
                    </ActionButton>
                    <CustomSelect
                      variant="compact"
                      ariaLabel={copy.zoom}
                      value={typeof zoom === "number" ? "actual" : zoom}
                      options={[
                        { value: "width", label: copy.width },
                        { value: "page", label: copy.fit },
                        { value: "actual", label: copy.actual },
                      ]}
                      onChange={(value) =>
                        setZoom(
                          value === "page" ? "page" : value === "actual" ? 1 : "width"
                        )
                      }
                    />
                    <span>{Math.round(scale * 100)}%</span>
                    <ActionButton
                      size="sm"
                      variant="ghost"
                      iconOnly
                      aria-label={copy.zoomIn}
                      onClick={() => setZoom(Math.min(2, scale + 0.1))}
                    >
                      <Plus size={15} />
                    </ActionButton>
                  </div>
                  <div className={s.row}>
                    <ActionButton
                      size="sm"
                      variant="ghost"
                      iconOnly
                      aria-label={`${copy.page} −`}
                      disabled={page <= 1}
                      onClick={() => {
                        const next = page - 1;
                        setPage(next);
                        pagesRef.current
                          ?.querySelector(`[data-cv-page="${next}"]`)
                          ?.scrollIntoView({ block: "start" });
                      }}
                    >
                      <ChevronUp size={15} />
                    </ActionButton>
                    <span>
                      {page} / {pages}
                    </span>
                    <ActionButton
                      size="sm"
                      variant="ghost"
                      iconOnly
                      aria-label={`${copy.page} +`}
                      disabled={page >= pages}
                      onClick={() => {
                        const next = page + 1;
                        setPage(next);
                        pagesRef.current
                          ?.querySelector(`[data-cv-page="${next}"]`)
                          ?.scrollIntoView({ block: "start" });
                      }}
                    >
                      <ChevronDown size={15} />
                    </ActionButton>
                  </div>
                  {!preview && (
                    <ActionButton
                      className={s.showRight}
                      size="sm"
                      iconOnly
                      aria-label={copy.properties}
                      onClick={() => pane("right")}
                    >
                      <SlidersHorizontal size={16} />
                    </ActionButton>
                  )}
                </div>
                {overflow && (
                  <p className={s.canvasContext} role="status">
                    {copy.oversize}
                  </p>
                )}
                {!preview && selectedSection && (
                  <div className={s.canvasContext}>
                    <span>{sectionTitle(selectedSection, doc.language)}</span>
                    <ActionButton size="sm" variant="ghost" onClick={() => pane("right")}>
                      {copy.properties}
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        change((prev) =>
                          updateSection(prev, selectedSection.id, (sec) => ({
                            ...sec,
                            hidden: !sec.hidden,
                          }))
                        )
                      }
                    >
                      {selectedSection.hidden ? <Eye size={14} /> : <EyeOff size={14} />}
                      {selectedSection.hidden ? copy.show : copy.hide}
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      variant="ghost"
                      disabled={
                        selectedSection.hidden || selectedSection.entries.length >= 60
                      }
                      onClick={() =>
                        change((prev) =>
                          updateSection(prev, selectedSection.id, (sec) => ({
                            ...sec,
                            entries: [...sec.entries, entry()],
                          }))
                        )
                      }
                    >
                      <Plus size={14} />
                      {copy.addEntry}
                    </ActionButton>
                  </div>
                )}
                <div
                  className={s.stage}
                  ref={stage}
                  onScroll={() => {
                    const root = stage.current;
                    const visible = Array.from(
                      pagesRef.current?.querySelectorAll("[data-cv-page]") ?? []
                    ).findIndex(
                      (item) =>
                        item.getBoundingClientRect().bottom >
                        (root?.getBoundingClientRect().top ?? 0) + 20
                    );
                    if (visible >= 0) setPage(visible + 1);
                  }}
                >
                  <div
                    ref={pagesRef}
                    className={s.pages}
                    style={{ "--zoom": scale } as React.CSSProperties}
                  >
                    <StudioPaper
                      doc={doc}
                      editable={!preview}
                      selected={selected}
                      onSelect={setSelected}
                      onEdit={edit}
                      onPages={setPages}
                      onOverflow={setOverflow}
                      onFocusField={focusField}
                    />
                  </div>
                </div>
              </div>

              {!preview && (
                <aside className={s.rightPanel} aria-label={copy.properties}>
                  <div className={s.panelHeading}>
                    <strong>{copy.properties}</strong>
                    <ActionButton
                      size="sm"
                      variant="ghost"
                      iconOnly
                      aria-label={copy.collapse}
                      onClick={() => {
                        setRight(false);
                        setSheet(null);
                      }}
                    >
                      <Columns2 size={16} />
                    </ActionButton>
                  </div>
                  <div className={s.panelBody}>
                    <Inspector {...common!} />
                  </div>
                </aside>
              )}
            </div>
            {!preview && (
              <nav className={s.mobileNav} aria-label={copy.title}>
                {panelTabs.map((value) => (
                  <ActionButton
                    key={value}
                    size="sm"
                    variant="ghost"
                    aria-pressed={sheet === "left" && panel === value}
                    onClick={() => {
                      setPanel(value);
                      setSheet((current) =>
                        current === "left" && panel === value ? null : "left"
                      );
                    }}
                  >
                    {copy[value]}
                  </ActionButton>
                ))}
                <ActionButton
                  size="sm"
                  variant="ghost"
                  aria-pressed={sheet === "right"}
                  onClick={() => pane("right")}
                >
                  {copy.properties}
                </ActionButton>
              </nav>
            )}
            {!!format && !preview && (
              <div
                className={s.format}
                style={format}
                role="toolbar"
                aria-label={copy.edit}
              >
                {!format.website &&
                  [
                    [Bold, "bold", copy.bold],
                    [Italic, "italic", copy.italic],
                    [Underline, "underline", copy.underline],
                    [List, "insertUnorderedList", copy.bullets],
                    [ListOrdered, "insertOrderedList", copy.numbers],
                  ].map(([Icon, cmd, label]) => {
                    const Glyph = Icon as typeof Bold;
                    return (
                      <ActionButton
                        key={String(cmd)}
                        size="sm"
                        variant="ghost"
                        iconOnly
                        aria-label={String(label)}
                        onPointerDown={(e) => e.preventDefault()}
                        onClick={() => document.execCommand(String(cmd))}
                      >
                        <Glyph size={15} />
                      </ActionButton>
                    );
                  })}
                <ActionButton
                  size="sm"
                  variant="ghost"
                  iconOnly
                  aria-label={copy.link}
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={openLink}
                >
                  <Link size={15} />
                </ActionButton>
              </div>
            )}
            <Snackbar
              snackbar={snackbar}
              onDismiss={dismissSnackbar}
              inline
              className={s.editorNotice}
            />
            <ModalDialog
              open={dialog === "export"}
              onClose={() => setDialog(null)}
              title={copy.export}
              maxWidth={540}
            >
              <p className={s.hint}>{copy.exportHint}</p>
              <div className={s.panelStack}>
                <ActionButton
                  disabled={exporting || !doc.profile.name.trim()}
                  variant="primary"
                  onClick={() => void exportFile("print")}
                >
                  <Download size={16} />
                  {copy.print}
                </ActionButton>
                <ActionButton
                  disabled={exporting || !doc.profile.name.trim()}
                  onClick={() => void exportFile("word")}
                >
                  <FileText size={16} />
                  {copy.docx}
                </ActionButton>
                <ActionButton onClick={() => void exportFile("text")}>
                  {copy.text}
                </ActionButton>
                <ActionButton onClick={() => void exportFile("backup")}>
                  <FileDown size={16} />
                  {copy.backup}
                </ActionButton>
              </div>
              <div ref={exportRef} className="cv-export" aria-hidden="true" inert>
                <StudioPaper doc={doc} />
              </div>
            </ModalDialog>
            <ModalDialog
              open={dialog === "more"}
              onClose={() => setDialog(null)}
              title={copy.actions}
              maxWidth={440}
            >
              <ActionButton onClick={() => toggleSave()}>
                <Save size={16} />
                {saved ? copy.stopSaving : copy.save}
              </ActionButton>
              <ActionButton onClick={() => void exportFile("backup")}>
                <FileDown size={16} />
                {copy.backup}
              </ActionButton>
            </ModalDialog>
            <ModalDialog
              open={dialog === "link"}
              onClose={() => {
                setDialog(null);
                const apply = afterLinkClose.current;
                afterLinkClose.current = null;
                linkTarget.current = null;
                apply?.();
              }}
              title={copy.addLink}
              maxWidth={400}
              footer={
                <ActionButton
                  variant="primary"
                  disabled={!safeLink(link)}
                  onClick={confirmLink}
                >
                  {copy.add}
                </ActionButton>
              }
            >
              <TextField
                label={copy.linkLabel}
                value={linkLabel}
                maxLength={400}
                onChange={(e) => setLinkLabel(e.target.value)}
              />
              <TextField
                label={copy.linkUrl}
                type="url"
                value={link}
                placeholder="https://example.com"
                onChange={(e) => setLink(e.target.value)}
              />
            </ModalDialog>
            <ModalDialog
              open={pending?.kind === "leave"}
              onClose={() => setPending(undefined)}
              title={copy.leaveQuestion}
              maxWidth={540}
              footer={
                <>
                  <ActionButton variant="ghost" onClick={() => setPending(undefined)}>
                    {copy.cancel}
                  </ActionButton>
                  <ActionButton onClick={() => leave()}>
                    <ArrowLeft size={16} />
                    {copy.back}
                  </ActionButton>
                  <ActionButton
                    variant="primary"
                    onClick={() => {
                      if (!leave(true)) setPending(undefined);
                    }}
                  >
                    <Save size={16} />
                    {copy.saveAndReturn}
                  </ActionButton>
                </>
              }
            >
              <p className={s.hint}>{copy.leaveHint}</p>
            </ModalDialog>
            {pending && pending.kind !== "leave" && (
              <ConfirmDialog
                open
                onClose={() => setPending(undefined)}
                title={copy.deleteQuestion}
                confirmLabel={
                  pending.kind === "unpersist" ? copy.stopSaving : copy.remove
                }
                onConfirm={confirm}
              />
            )}
          </>
        )}
      </dialog>
      {!doc && pending && (
        <ConfirmDialog
          open
          onClose={() => setPending(undefined)}
          title={copy.deleteQuestion}
          confirmLabel={copy.remove}
          onConfirm={confirm}
        />
      )}
      <ModalDialog
        open={Boolean(rename)}
        onClose={() => setRename(undefined)}
        title={copy.rename}
        maxWidth={440}
        footer={
          rename && (
            <ActionButton
              variant="primary"
              disabled={!rename.title.trim()}
              onClick={() => {
                updateLibrary(
                  library.map((item) =>
                    item.id === rename.id ? { ...rename, updated: Date.now() } : item
                  )
                );
                setRename(undefined);
              }}
            >
              {copy.rename}
            </ActionButton>
          )
        }
      >
        {rename && (
          <TextField
            label={copy.rename}
            value={rename.title}
            maxLength={100}
            onChange={(e) => setRename({ ...rename, title: e.target.value })}
          />
        )}
      </ModalDialog>
      {!doc && <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />}
    </>
  );
}
