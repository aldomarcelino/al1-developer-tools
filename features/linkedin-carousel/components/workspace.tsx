"use client";

import { useToolFile, stageToolFile, type StagedToolFile } from "@/hooks/use-tool-file";
import { importImage } from "../lib/assets";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { InlineTitleInput } from "@/components/ui/inline-title-input";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Clipboard,
  Copy,
  Download,
  EyeOff,
  FileUp,
  FolderOpen,
  Grid2X2,
  LayoutTemplate,
  Layers3,
  Plus,
  Redo2,
  SlidersHorizontal,
  PanelsTopLeft,
  Layers,
  Trash2,
  Undo2,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { useI18n } from "@/lib/i18n/context";
import { downloadBlob } from "@/lib/browser/download";
import {
  captionText,
  cloneSlide,
  createId,
  makeSlide,
  maxBackupBytes,
  maxElements,
  maxSlides,
  moveSlide,
  validateProject,
  type Element,
  type Project,
  type Slide,
  type Theme,
} from "../lib/project";
import { loadBitmaps, renderSlide } from "../lib/render";
import { checkSlide, type QualityKey } from "../lib/quality";
import { startProject, templates, type Template } from "../lib/templates";
import { deleteKit, saveKit } from "../lib/storage";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { CanvasEditor, Surface, type CanvasFlags } from "./surface";
import { Choice, Check } from "./fields";
import { ContentPanel } from "./content-panel";
import { DesignPanel } from "./design-panel";
import { ExportPanel } from "./export-panel";
import { PastePanel, TemplateGallery } from "./create-panels";
import { useStudio } from "./use-studio";
import styles from "../studio.module.css";

type Labels = Dictionary["linkedinCarousel"];

type Mode = "content" | "design" | "preview";
type PreviewMode = "single" | "overview" | "feed";
type MobilePane = "navigator" | "stage" | "properties";
type PendingDelete = { kind: "one"; id: string } | { kind: "all" } | null;

const defaultSelection = new Set<string>();

function Landing({
  labels,
  onCreate,
  onTemplates,
  onPaste,
  onImport,
  onExample,
}: {
  labels: Labels;
  onCreate: () => void;
  onTemplates: () => void;
  onPaste: () => void;
  onImport: () => void;
  onExample: () => void;
}) {
  return (
    <header className={styles.hero}>
      <div className={styles.heroCopy}>
        <p className={styles.kicker}>
          <Layers3 size={18} aria-hidden="true" />
          {labels.title}
        </p>
        <h1 className="tool-page-title">{labels.headline}</h1>
        <p className={styles.heroDescription}>{labels.description}</p>
        <div className={styles.actions}>
          <ActionButton variant="primary" onClick={onCreate}>
            {labels.create}
            <ArrowRight size={17} aria-hidden="true" />
          </ActionButton>
          <ActionButton onClick={onTemplates}>
            <LayoutTemplate size={17} aria-hidden="true" />
            {labels.templates}
          </ActionButton>
        </div>
        <div className={styles.textActions}>
          <button type="button" onClick={onPaste}>
            <Clipboard size={16} aria-hidden="true" />
            {labels.paste}
          </button>
          <button type="button" onClick={onImport}>
            <FileUp size={16} aria-hidden="true" />
            {labels.import}
          </button>
          <button type="button" onClick={onExample}>
            <PanelsTopLeft size={16} aria-hidden="true" />
            {labels.example}
          </button>
        </div>
      </div>
      <div className={styles.heroArt} role="img" aria-label={labels.photoAlt}>
        <div className={styles.artOrbit} />
        <div className={`${styles.artPage} ${styles.artCode}`}>
          <span>CODE NOTES</span>
          <strong>
            Less
            <br />
            but better.
          </strong>
          <i />
          <i />
          <i />
        </div>
        <div className={`${styles.artPage} ${styles.artChart}`}>
          <span>DATA STORIES</span>
          <strong>
            Make it
            <br />
            clear.
          </strong>
          <div>
            <b />
            <b />
            <b />
          </div>
        </div>
        <div className={`${styles.artPage} ${styles.artCover}`}>
          <span>FIELD GUIDE</span>
          <strong>
            Ideas
            <br />
            in motion.
          </strong>
          <i />
          <ArrowRight size={31} aria-hidden="true" />
        </div>
        <div className={`${styles.artPage} ${styles.artCta}`}>
          <span>TAKEAWAY</span>
          <strong>
            One
            <br />
            good idea.
          </strong>
          <ArrowUpRight size={24} aria-hidden="true" />
        </div>
        <div className={styles.artSpark}>
          <Layers size={26} aria-hidden="true" />
        </div>
      </div>
    </header>
  );
}

export function CarouselWorkspace() {
  const { locale, t } = useI18n();
  const labels = t.linkedinCarousel;
  const studio = useStudio();
  const { project } = studio;
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();
  const [mode, setMode] = useState<Mode>("content");
  const [preview, setPreview] = useState<PreviewMode>("single");
  const [mobilePane, setMobilePane] = useState<MobilePane>("stage");
  const [active, setActive] = useState("");
  const [chosen, setChosen] = useState(defaultSelection);
  const [picked, setPicked] = useState<string | null>(null);
  const [modal, setModal] = useState<"templates" | "paste" | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete>(null);
  const [zoom, setZoom] = useState(100);
  const [snap, setSnap] = useState(true);
  const [safe, setSafe] = useState(false);
  const [flags, setFlags] = useState<CanvasFlags | null>(null);
  const [scan, setScan] = useState<{
    project: Project;
    items: { position: number; issues: QualityKey[] }[];
  }>();
  const [scanning, setScanning] = useState(false);
  const studioDialogRef = useRef<HTMLDialogElement>(null);
  const importFile = useRef<HTMLInputElement>(null);
  const copied = useRef<Slide | null>(null);
  const drag = useRef<string | null>(null);
  const finger = useRef<number | null>(null);

  const index = project
    ? Math.max(
        0,
        project.slides.findIndex(({ id }) => id === active)
      )
    : 0;
  const slide = project?.slides[index];
  const isEditing = Boolean(project && slide);
  const selected = slide?.elements.find(({ id }) => id === picked);
  const shown = project?.slides.filter((item) => !item.hidden) ?? [];
  const previewPos = slide ? shown.findIndex((item) => item.id === slide.id) : -1;
  const previewSlide = previewPos >= 0 ? slide : shown[0];
  const previewIndex = Math.max(0, previewPos);
  const displayPosition =
    mode === "preview" ? (previewSlide ? previewIndex + 1 : 0) : index + 1;
  const displayTotal = mode === "preview" ? shown.length : (project?.slides.length ?? 0);

  useEffect(() => {
    const dialog = studioDialogRef.current;
    if (!dialog || !isEditing) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (!dialog.open) dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
      document.body.style.overflow = prevOverflow;
    };
  }, [isEditing]);

  useEffect(() => {
    if (studio.status === "error") {
      showSnackbar(labels.storageError, "error");
    }
  }, [studio.status, labels.storageError, showSnackbar]);

  function open(value: Project | null, next: Mode = "content") {
    studio.show(value);
    setActive(value?.slides[0]?.id ?? "");
    setPicked(null);
    setChosen(defaultSelection);
    setMode(next);
    setMobilePane("stage");
    setModal(null);
    dismissSnackbar();
    setZoom(100);
    setFlags(null);
    setScan(undefined);
  }

  function commit(transform: (current: Project) => Project, key?: string) {
    if (!studio.commit(transform, key)) showSnackbar(labels.assetCapacity, "error");
  }
  function patchProject(patch: Partial<Project>, key?: string) {
    commit((current) => ({ ...current, ...patch }), key);
  }
  function chooseSlide(id: string) {
    setActive(id);
    setPicked(null);
    setFlags(null);
  }
  function patchSlide(patch: Partial<Slide>, key?: string, id = slide?.id) {
    if (!id) return;
    commit(
      (current) => ({
        ...current,
        slides: current.slides.map((item) =>
          item.id === id ? { ...item, ...patch } : item
        ),
      }),
      key ? `${id}.${key}` : undefined
    );
  }
  function field<K extends keyof Slide>(key: K, value: Slide[K]) {
    patchSlide({ [key]: value } as Pick<Slide, K>, String(key));
  }
  function insert(items: Slide[], after = index) {
    if (!project || project.slides.length + items.length > maxSlides) {
      showSnackbar(labels.capacity, "error");
      return;
    }
    commit((current) => ({
      ...current,
      slides: [
        ...current.slides.slice(0, after + 1),
        ...items,
        ...current.slides.slice(after + 1),
      ],
    }));
    chooseSlide(items[0].id);
  }
  function reorder(id: string, to: number) {
    commit((current) => {
      const ordered = moveSlide(
        current.slides,
        current.slides.findIndex((item) => item.id === id),
        to
      );
      return ordered === current.slides ? current : { ...current, slides: ordered };
    });
  }
  function removeSlide() {
    if (!project || !slide || project.slides.length < 2) return;
    const remaining = project.slides.filter((item) => item.id !== slide.id);
    patchProject({ slides: remaining });
    chooseSlide(remaining[Math.min(index, remaining.length - 1)].id);
  }
  function splitSlide() {
    if (!slide) return;
    const chunks = slide.body.trim().split(/\n\s*\n/);
    const parts =
      chunks.length > 1 ? chunks : slide.body.trim().split("\n").filter(Boolean);
    if (parts.length < 2) {
      showSnackbar(labels.nothingToSplit, "info");
      return;
    }
    if (project!.slides.length + 1 > maxSlides) {
      showSnackbar(labels.capacity, "error");
      return;
    }
    const middle = Math.ceil(parts.length / 2);
    const separator = chunks.length > 1 ? "\n\n" : "\n";
    const next = makeSlide("text", {
      body: parts.slice(middle).join(separator),
      align: slide.align,
      override: { ...slide.override },
    });
    const slides = [...project!.slides];
    slides.splice(
      index,
      1,
      { ...slide, body: parts.slice(0, middle).join(separator) },
      next
    );
    patchProject({ slides });
    chooseSlide(next.id);
  }
  function merge() {
    const other = project?.slides[index + 1];
    if (!slide || !other || !project) return;
    const assets = [
      slide.image,
      slide.secondImage,
      other.image,
      other.secondImage,
    ].filter((asset) => asset !== null);
    if (
      assets.length > 2 ||
      slide.elements.length + other.elements.length > maxElements
    ) {
      showSnackbar(
        locale === "id"
          ? "Kurangi elemen atau gambar sebelum menggabungkan kedua slide."
          : "Remove some elements or images before merging these slides.",
        "info"
      );
      return;
    }
    const join = (a: string, b: string) => [a, b].filter(Boolean).join("\n\n");
    const combined: Slide = {
      ...slide,
      body: [
        slide.body,
        other.title,
        other.subtitle,
        other.emphasis,
        other.body,
        other.cta,
      ]
        .filter(Boolean)
        .join("\n\n"),
      code: join(slide.code, other.code),
      notes: join(slide.notes, other.notes),
      image: assets[0] ?? null,
      secondImage: assets[1] ?? null,
      elements: [
        ...slide.elements,
        ...other.elements.map((element) => ({ ...element, id: createId() })),
      ],
    };
    patchProject({
      slides: project.slides.flatMap((value) =>
        value.id === slide.id ? [combined] : value.id === other.id ? [] : [value]
      ),
    });
  }
  function elementUpdate(next: Element) {
    if (!slide) return;
    patchSlide(
      {
        elements: slide.elements.map((element) =>
          element.id === next.id ? next : element
        ),
      },
      `element.${next.id}`
    );
  }
  function elementPartial(patch: Partial<Element>) {
    if (patch.id) {
      setPicked(patch.id);
      return;
    }
    if (!selected) return;
    elementUpdate({ ...selected, ...patch } as Element);
  }
  function addElement(type: Element["type"]) {
    if (!slide) return;
    if (slide.elements.length >= maxElements) {
      showSnackbar(labels.capacity, "error");
      return;
    }
    const placement = {
      id: createId(),
      x: 66,
      y: 65,
      width: 23,
      height: 18,
      rotation: 0,
      opacity: 100,
      locked: false,
      color: project!.theme.accent,
    };
    const element: Element =
      type === "shape"
        ? { ...placement, type, shape: "circle" }
        : type === "label"
          ? { ...placement, type, value: labels.addText, font: project!.theme.font }
          : type === "icon"
            ? { ...placement, type, icon: "spark" }
            : { ...placement, type, chart: "bar", value: "4, 6, 9" };
    patchSlide({ elements: [...slide.elements, element] });
    setPicked(element.id);
  }
  function duplicateElement() {
    if (!slide || !selected || selected.locked) return;
    if (slide.elements.length >= maxElements) {
      showSnackbar(labels.capacity, "error");
      return;
    }
    const element = {
      ...selected,
      id: createId(),
      x: Math.min(100 - selected.width, selected.x + 3),
      y: Math.min(100 - selected.height, selected.y + 3),
    };
    patchSlide({ elements: [...slide.elements, element] });
    setPicked(element.id);
  }
  function deleteElement() {
    if (!slide || !selected || selected.locked) return;
    patchSlide({ elements: slide.elements.filter(({ id }) => id !== selected.id) });
    setPicked(null);
  }
  function layer(direction: number) {
    if (!slide || !selected || selected.locked) return;
    const from = slide.elements.findIndex(({ id }) => id === selected.id);
    const to = from + direction;
    if (to < 0 || to >= slide.elements.length) return;
    const elements = slide.elements.slice();
    [elements[from], elements[to]] = [elements[to], elements[from]];
    patchSlide({ elements });
  }
  function override(patch: Partial<Theme>, bulk: boolean, reset = false) {
    if (!slide) return;
    const target = bulk && chosen.size > 1 ? chosen : new Set([slide.id]);
    commit(
      (current) => ({
        ...current,
        slides: current.slides.map((item) =>
          target.has(item.id)
            ? { ...item, override: reset ? {} : { ...item.override, ...patch } }
            : item
        ),
      }),
      `override.${[...target].join(".")}.${Object.keys(patch)[0]}`
    );
  }

  async function importProject(file: File) {
    try {
      if (file.size > maxBackupBytes) throw new Error();
      const value = validateProject(JSON.parse(await file.text()));
      open({ ...value, id: createId(), updated: Date.now() });
    } catch {
      showSnackbar(labels.fileError, "error");
    }
  }
  const [stagedFile, setStagedFile] = useState<StagedToolFile>();
  useToolFile("linkedin-carousel-maker", (file, mode) => {
    if (mode === "backup") void importProject(file);
    else if (mode === "image") {
      void importImage(file)
        .then((image) => {
          const draft = startProject(locale);
          draft.slides[0] = { ...draft.slides[0], image };
          open(draft, "design");
        })
        .catch(() => showSnackbar(labels.fileError, "error"));
    } else {
      setStagedFile(stageToolFile(file));
      setModal("paste");
    }
  });

  async function downloadBackup(value: Project) {
    const { filename } = await import("../lib/export");
    const blob = new Blob([JSON.stringify(value)], { type: "application/json" });
    if (blob.size > maxBackupBytes) {
      showSnackbar(labels.assetCapacity, "error");
      return;
    }
    downloadBlob(blob, `${filename(value.name)}.ramupod-carousel.json`);
  }
  async function scanQuality() {
    if (!project || scanning) return;
    setScanning(true);
    const canvas = document.createElement("canvas");
    const items: { position: number; issues: QualityKey[] }[] = [];
    try {
      const visible = project.slides.filter((item) => !item.hidden);
      for (const [i, item] of visible.entries()) {
        let issues: QualityKey[];
        try {
          const measured = renderSlide(
            canvas,
            project,
            item,
            i + 1,
            visible.length,
            0.36,
            await loadBitmaps(project, item)
          );
          issues = checkSlide(project, item, measured);
        } catch {
          issues = ["renderError"];
        }
        if (issues.length)
          items.push({ position: project.slides.indexOf(item) + 1, issues });
      }
      setScan({ project, items });
    } finally {
      canvas.width = 0;
      canvas.height = 0;
      setScanning(false);
    }
  }
  function step(direction: number) {
    const next =
      mode === "preview"
        ? shown[previewIndex + direction]
        : project?.slides[index + direction];
    if (next) chooseSlide(next.id);
  }
  function swipeStart(event: PointerEvent) {
    if (event.pointerType === "touch") finger.current = event.clientX;
  }
  function swipeEnd(event: PointerEvent) {
    const start = finger.current;
    finger.current = null;
    if (start !== null && Math.abs(event.clientX - start) > 45)
      step(event.clientX < start ? 1 : -1);
  }
  function shortcut(event: KeyboardEvent<HTMLElement>) {
    const target = event.target as HTMLElement;
    if (target.closest("input, textarea, select, [contenteditable]")) return;
    if (event.metaKey || event.ctrlKey) {
      const key = event.key.toLowerCase();
      if (key === "z" || key === "y") {
        event.preventDefault();
        if (event.shiftKey || key === "y") studio.redo();
        else studio.undo();
      }
      if (key === "d" && selected && !selected.locked) {
        event.preventDefault();
        duplicateElement();
      }
      return;
    }
    if (mode === "design" && selected && !selected.locked) {
      if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        deleteElement();
        return;
      }
      if (event.key.startsWith("Arrow")) {
        event.preventDefault();
        const advance = event.shiftKey ? 5 : 1;
        const x =
          selected.x +
          (event.key === "ArrowLeft"
            ? -advance
            : event.key === "ArrowRight"
              ? advance
              : 0);
        const y =
          selected.y +
          (event.key === "ArrowUp" ? -advance : event.key === "ArrowDown" ? advance : 0);
        elementUpdate({
          ...selected,
          x: Math.max(0, Math.min(100 - selected.width, x)),
          y: Math.max(0, Math.min(100 - selected.height, y)),
        });
      }
    } else if (
      mode === "preview" &&
      (event.key === "ArrowLeft" || event.key === "ArrowRight")
    ) {
      event.preventDefault();
      step(event.key === "ArrowRight" ? 1 : -1);
    }
  }

  const currentIssues =
    project && slide ? checkSlide(project, slide, flags ?? undefined) : [];
  const onPickTemplate = (template: Template) => {
    if (project) {
      patchProject({ theme: { ...template.theme }, template: template.id });
      setModal(null);
    } else open(startProject(locale, template, true));
  };

  const modals = (
    <>
      {modal === "templates" && (
        <TemplateGallery
          locale={locale}
          labels={labels}
          editing={Boolean(project)}
          onPick={onPickTemplate}
          onClose={() => setModal(null)}
        />
      )}
      {modal === "paste" && (
        <PastePanel
          stagedFile={stagedFile}
          labels={labels}
          onClose={() => setModal(null)}
          onApply={(items) => {
            const slides = items.map((item) => makeSlide(item.layout, item));
            if (project) {
              if (project.slides.length + slides.length > maxSlides) {
                showSnackbar(labels.capacity, "error");
                setModal(null);
                return;
              }
              insert(slides);
              setModal(null);
              setMode("content");
            } else open({ ...startProject(locale), slides });
          }}
        />
      )}
    </>
  );

  const inspectorTitle =
    mode === "design"
      ? labels.design
      : mode === "preview"
        ? labels.exportOptions
        : labels.content;

  return (
    <section className={`page-width workspace-page ${styles.scope}`} onKeyDown={shortcut}>
      <input
        type="file"
        hidden
        ref={importFile}
        accept="application/json,.json"
        aria-label={labels.import}
        onChange={(event) => {
          const value = event.target.files?.[0];
          event.target.value = "";
          if (value) void importProject(value);
        }}
      />

      {!isEditing && (
        <>
          <Landing
            labels={labels}
            onCreate={() => open(startProject(locale))}
            onTemplates={() => setModal("templates")}
            onPaste={() => setModal("paste")}
            onImport={() => importFile.current?.click()}
            onExample={() => open(startProject(locale, templates[0], true))}
          />
          <section className={styles.projects} aria-labelledby="carousel-projects">
            <div className={styles.cardRow}>
              <h2 id="carousel-projects">{labels.recent}</h2>
              {studio.projects.length > 0 && (
                <ActionButton
                  size="sm"
                  variant="ghost"
                  dangerHover
                  onClick={() => setPendingDelete({ kind: "all" })}
                >
                  {labels.deleteAll}
                </ActionButton>
              )}
            </div>
            <p className={styles.hint}>{labels.localHint}</p>
            {!studio.projects.length && (
              <p className={styles.empty}>
                <FolderOpen size={20} aria-hidden="true" />
                {labels.missingProject}
              </p>
            )}
            <div className={styles.projectGrid}>
              {studio.projects.map((value) => {
                const first = value.slides[0];
                if (!first) return null;
                return (
                  <article className={styles.projectCard} key={value.id}>
                    <button
                      type="button"
                      className={styles.projectOpen}
                      onClick={() => open(value)}
                    >
                      <div className={styles.projectThumb}>
                        <Surface
                          project={value}
                          slide={first}
                          position={1}
                          total={value.slides.length}
                          preview={260}
                          label=""
                          defer
                        />
                      </div>
                      <strong>{value.name}</strong>
                      <small>
                        {value.slides.length} {labels.slide.toLowerCase()}
                      </small>
                    </button>
                    <div className={styles.miniActions}>
                      <ActionButton
                        iconOnly
                        size="sm"
                        aria-label={labels.backup}
                        onClick={() => void downloadBackup(value)}
                      >
                        <Download size={16} aria-hidden="true" />
                      </ActionButton>
                      <ActionButton
                        iconOnly
                        size="sm"
                        aria-label={labels.duplicateProject}
                        onClick={() =>
                          open({
                            ...value,
                            id: createId(),
                            name: `${value.name} (copy)`,
                            updated: Date.now(),
                          })
                        }
                      >
                        <Copy size={16} aria-hidden="true" />
                      </ActionButton>
                      <ActionButton
                        iconOnly
                        size="sm"
                        variant="danger"
                        aria-label={labels.deleteProject}
                        onClick={() => setPendingDelete({ kind: "one", id: value.id })}
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </ActionButton>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
          {modals}
          <ConfirmDialog
            open={Boolean(pendingDelete)}
            onClose={() => setPendingDelete(null)}
            title={
              pendingDelete?.kind === "all" ? labels.deleteAll : labels.deleteProject
            }
            description={
              pendingDelete?.kind === "all" ? labels.confirmAll : labels.confirmDelete
            }
            confirmLabel={
              pendingDelete?.kind === "all" ? labels.deleteAll : labels.deleteProject
            }
            onConfirm={() => {
              if (!pendingDelete) return;
              if (pendingDelete.kind === "all") {
                void studio
                  .clear()
                  .catch(() => showSnackbar(labels.storageError, "error"));
              } else {
                void studio
                  .remove(pendingDelete.id)
                  .catch(() => showSnackbar(labels.storageError, "error"));
              }
              setPendingDelete(null);
            }}
          />
          <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
        </>
      )}

      <dialog
        ref={studioDialogRef}
        className={styles.studio}
        aria-label={labels.title}
        onKeyDown={shortcut}
        onCancel={(event) => {
          if (event.target !== event.currentTarget) return;
          event.preventDefault();
          if (modal) setModal(null);
          else if (picked) setPicked(null);
          else if (mobilePane !== "stage") setMobilePane("stage");
        }}
      >
        {project && slide && (
          <>
            <header className={styles.studioTopbar}>
              <div className={styles.topbarLeft}>
                <ActionButton
                  iconOnly
                  size="sm"
                  variant="ghost"
                  aria-label={labels.home}
                  onClick={() => open(null)}
                >
                  <ArrowLeft size={18} aria-hidden="true" />
                </ActionButton>
                <InlineTitleInput
                  aria-label={labels.projectName}
                  value={project.name}
                  maxLength={120}
                  onChange={(event) => patchProject({ name: event.target.value }, "name")}
                  size="md"
                  className={styles.projectNameInput}
                />
                <span className={styles.dimensions}>
                  {project.width} × {project.height}
                </span>
              </div>

              <div className={styles.topbarCenter}>
                <SegmentedTabs<Mode>
                  size="sm"
                  value={mode}
                  onChange={(next) => {
                    setMode(next);
                    setMobilePane("stage");
                  }}
                  ariaLabel={labels.title}
                  idPrefix="carousel-mode"
                  options={[
                    { value: "content", label: labels.content },
                    { value: "design", label: labels.design },
                    { value: "preview", label: labels.preview },
                  ]}
                />
              </div>

              <div className={styles.topbarRight}>
                <ActionButton
                  iconOnly
                  size="sm"
                  variant="ghost"
                  aria-label={labels.undo}
                  disabled={!studio.canUndo}
                  onClick={studio.undo}
                >
                  <Undo2 size={16} aria-hidden="true" />
                </ActionButton>
                <ActionButton
                  iconOnly
                  size="sm"
                  variant="ghost"
                  aria-label={labels.redo}
                  disabled={!studio.canRedo}
                  onClick={studio.redo}
                >
                  <Redo2 size={16} aria-hidden="true" />
                </ActionButton>
                <ActionButton
                  size="sm"
                  variant="ghost"
                  onClick={() => setModal("templates")}
                >
                  <LayoutTemplate size={15} aria-hidden="true" />
                  <span className={styles.hideCompact}>{labels.templates}</span>
                </ActionButton>
                <ActionButton size="sm" variant="ghost" onClick={() => setModal("paste")}>
                  <Clipboard size={15} aria-hidden="true" />
                  <span className={styles.hideCompact}>{labels.paste}</span>
                </ActionButton>
                <ActionButton
                  iconOnly
                  size="sm"
                  variant="ghost"
                  aria-label={labels.backup}
                  onClick={() => void downloadBackup(project)}
                >
                  <Download size={16} aria-hidden="true" />
                </ActionButton>
                {mode !== "preview" && (
                  <ActionButton
                    size="sm"
                    variant="primary"
                    onClick={() => setMode("preview")}
                  >
                    {labels.export}
                    <ArrowUpRight size={15} aria-hidden="true" />
                  </ActionButton>
                )}
              </div>
            </header>

            <div
              className={styles.workspace}
              data-pane={mobilePane}
              id={`carousel-mode-panel-${mode}`}
              role="tabpanel"
              aria-labelledby={`carousel-mode-tab-${mode}`}
            >
              <aside className={styles.navigator} aria-label={labels.slideList}>
                <div className={styles.navigatorHead}>
                  <div className={styles.navigatorTitle}>
                    <h2>{labels.slideList}</h2>
                    <span className={styles.countBadge}>{project.slides.length}</span>
                  </div>
                  <ActionButton
                    iconOnly
                    size="sm"
                    variant="primary"
                    aria-label={labels.addSlide}
                    disabled={project.slides.length >= maxSlides}
                    onClick={() => insert([makeSlide("text")])}
                  >
                    <Plus size={16} aria-hidden="true" />
                  </ActionButton>
                </div>

                <ol className={styles.thumbnails}>
                  {project.slides.map((item, i) => (
                    <li
                      key={item.id}
                      data-current={item.id === slide.id}
                      draggable
                      onDragStart={(event) => {
                        drag.current = item.id;
                        event.dataTransfer.effectAllowed = "move";
                        event.dataTransfer.setData("text/plain", item.id);
                      }}
                      onDragEnd={() => {
                        drag.current = null;
                      }}
                      onDragOver={(event) => {
                        if (drag.current) event.preventDefault();
                      }}
                      onDrop={(event) => {
                        event.preventDefault();
                        if (drag.current) reorder(drag.current, i);
                        drag.current = null;
                      }}
                    >
                      <button
                        type="button"
                        aria-current={item.id === slide.id ? "step" : undefined}
                        onClick={() => {
                          chooseSlide(item.id);
                          setMobilePane("stage");
                        }}
                      >
                        <div className={styles.thumbFrame}>
                          <Surface
                            project={project}
                            slide={item}
                            position={i + 1}
                            total={project.slides.length}
                            preview={180}
                            label=""
                            defer
                          />
                        </div>
                        <span className={styles.thumbMeta}>
                          {i + 1} · {item.title || labels.layoutNames[item.layout]}
                          {item.hidden && <EyeOff size={12} aria-label={labels.hidden} />}
                        </span>
                      </button>
                      <label
                        className={styles.selectSlide}
                        data-checked={chosen.has(item.id) || undefined}
                        title={labels.selected}
                      >
                        <Checkbox
                          aria-label={`${labels.selected} · ${labels.slide} ${i + 1}`}
                          checked={chosen.has(item.id)}
                          onChange={(event) => {
                            const next = new Set(chosen);
                            if (event.target.checked) next.add(item.id);
                            else next.delete(item.id);
                            setChosen(next);
                          }}
                        />
                      </label>
                    </li>
                  ))}
                </ol>

                <div className={styles.navigatorFoot}>
                  <div className={styles.navigatorTools}>
                    <ActionButton
                      iconOnly
                      size="sm"
                      variant="ghost"
                      aria-label={labels.moveUp}
                      disabled={index === 0}
                      onClick={() => reorder(slide.id, index - 1)}
                    >
                      <ArrowUp size={15} aria-hidden="true" />
                    </ActionButton>
                    <ActionButton
                      iconOnly
                      size="sm"
                      variant="ghost"
                      aria-label={labels.moveDown}
                      disabled={index === project.slides.length - 1}
                      onClick={() => reorder(slide.id, index + 1)}
                    >
                      <ArrowDown size={15} aria-hidden="true" />
                    </ActionButton>
                    <ActionButton
                      iconOnly
                      size="sm"
                      variant="ghost"
                      aria-label={labels.duplicate}
                      disabled={project.slides.length >= maxSlides}
                      onClick={() => insert([cloneSlide(slide)])}
                    >
                      <Copy size={15} aria-hidden="true" />
                    </ActionButton>
                    <ActionButton
                      iconOnly
                      size="sm"
                      variant="ghost"
                      dangerHover
                      aria-label={labels.remove}
                      disabled={project.slides.length < 2}
                      onClick={removeSlide}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </ActionButton>
                  </div>
                  <div className={styles.copyPasteRow}>
                    <ActionButton
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        copied.current = slide;
                        showSnackbar(labels.copied, "success");
                      }}
                    >
                      {labels.copySlide}
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        if (copied.current) insert([cloneSlide(copied.current)]);
                      }}
                    >
                      {labels.pasteSlide}
                    </ActionButton>
                  </div>
                  <Check
                    label={labels.hide}
                    checked={slide.hidden}
                    onChange={(value) => field("hidden", value)}
                  />
                </div>
              </aside>

              <div className={styles.stage}>
                <div className={styles.stageTools}>
                  <div className={styles.stagePager}>
                    <ActionButton
                      iconOnly
                      size="sm"
                      variant="ghost"
                      aria-label={labels.previous}
                      disabled={mode === "preview" ? previewIndex === 0 : index === 0}
                      onClick={() => step(-1)}
                    >
                      <ChevronLeft size={16} aria-hidden="true" />
                    </ActionButton>
                    <span className={styles.slideCounter}>
                      {labels.slide} {displayPosition} / {displayTotal}
                    </span>
                    <ActionButton
                      iconOnly
                      size="sm"
                      variant="ghost"
                      aria-label={labels.next}
                      disabled={
                        mode === "preview"
                          ? previewIndex >= shown.length - 1
                          : index >= project.slides.length - 1
                      }
                      onClick={() => step(1)}
                    >
                      <ChevronRight size={16} aria-hidden="true" />
                    </ActionButton>
                  </div>

                  {mode === "design" && (
                    <div className={styles.stageControls}>
                      <Choice
                        layout="side"
                        variant="compact"
                        label={labels.zoom}
                        value={String(zoom)}
                        options={[
                          { value: "100", label: labels.fit },
                          { value: "75", label: "75%" },
                          { value: "125", label: "125%" },
                          { value: "175", label: "175%" },
                        ]}
                        onChange={(value) => setZoom(Number(value))}
                      />
                      <Check label={labels.safe} checked={safe} onChange={setSafe} />
                      <Check label={labels.grid} checked={snap} onChange={setSnap} />
                    </div>
                  )}

                  {mode === "preview" && (
                    <SegmentedTabs<PreviewMode>
                      size="xs"
                      ariaLabel={labels.preview}
                      value={preview}
                      onChange={setPreview}
                      options={[
                        { value: "single", label: labels.single },
                        { value: "overview", label: labels.overview },
                        { value: "feed", label: labels.feed },
                      ]}
                    />
                  )}
                </div>

                <div className={styles.stageBody}>
                  {mode === "design" ? (
                    <CanvasEditor
                      key={slide.id}
                      project={project}
                      slide={slide}
                      position={index + 1}
                      total={project.slides.length}
                      labels={labels}
                      selected={picked}
                      onSelect={setPicked}
                      onUpdate={elementUpdate}
                      onQuality={setFlags}
                      zoom={zoom}
                      snap={snap}
                      safe={safe}
                    />
                  ) : mode === "preview" && preview === "overview" ? (
                    <div className={styles.overview}>
                      {shown.map((item, i) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            chooseSlide(item.id);
                            setPreview("single");
                          }}
                          aria-label={`${labels.slide} ${i + 1}`}
                        >
                          <Surface
                            project={project}
                            slide={item}
                            position={i + 1}
                            total={shown.length}
                            preview={450}
                            label={item.title || `${labels.slide} ${i + 1}`}
                            defer
                          />
                          <strong>
                            {i + 1} · {item.title || labels.layoutNames[item.layout]}
                          </strong>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <>
                      {mode === "preview" && preview === "feed" && (
                        <div className={styles.feedTop}>
                          <p className={styles.hint}>{labels.feedHint}</p>
                          <strong>
                            {project.brand.author || project.brand.name || labels.author}
                          </strong>
                          <p>{captionText(project)}</p>
                          <b>{project.documentTitle || project.title || project.name}</b>
                        </div>
                      )}
                      {mode === "preview" && !previewSlide ? (
                        <p className={styles.empty}>{labels.exportEmpty}</p>
                      ) : (
                        <div
                          className={styles.canvasViewport}
                          onPointerDown={swipeStart}
                          onPointerUp={swipeEnd}
                        >
                          <div
                            className={styles.canvasStage}
                            style={{
                              maxWidth: `${Math.min(720, (580 * project.width) / project.height)}px`,
                            }}
                          >
                            <Surface
                              key={mode === "preview" ? previewSlide!.id : slide.id}
                              project={project}
                              slide={mode === "preview" ? previewSlide! : slide}
                              position={mode === "preview" ? previewIndex + 1 : index + 1}
                              total={
                                mode === "preview" ? shown.length : project.slides.length
                              }
                              label={
                                (mode === "preview"
                                  ? previewSlide?.title
                                  : slide.title) || `${labels.slide} ${displayPosition}`
                              }
                              onQuality={setFlags}
                            />
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>

                {(currentIssues.length > 0 || mode === "preview") && (
                  <div className={styles.stageFooter}>
                    {currentIssues.length > 0 && (
                      <div className={styles.quality}>
                        <div className={styles.qualityHead}>
                          <strong>{labels.quality}</strong>
                          {currentIssues.includes("overflow") && (
                            <ActionButton
                              size="sm"
                              onClick={() =>
                                override(
                                  {
                                    scale: Math.max(
                                      65,
                                      (slide.override.scale ?? project.theme.scale) - 8
                                    ),
                                  },
                                  false
                                )
                              }
                            >
                              {labels.smaller}
                            </ActionButton>
                          )}
                        </div>
                        <div className={styles.qualityItems}>
                          {currentIssues.map((issue) => (
                            <p key={issue} data-error={issue === "overflow" || undefined}>
                              {labels[issue]}
                            </p>
                          ))}
                        </div>
                      </div>
                    )}
                    {mode === "preview" && (
                      <div className={styles.quality}>
                        <ActionButton
                          size="sm"
                          loading={scanning}
                          onClick={() => void scanQuality()}
                        >
                          <Grid2X2 size={15} aria-hidden="true" />
                          {labels.scan}
                        </ActionButton>
                        {scan?.project === project &&
                          (scan.items.length ? (
                            <ul>
                              {scan.items.map(({ position, issues }) => (
                                <li key={position}>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      chooseSlide(project.slides[position - 1].id)
                                    }
                                  >
                                    {labels.slide} {position}
                                  </button>{" "}
                                  · {issues.map((issue) => labels[issue]).join(" ")}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p>{labels.noIssues}</p>
                          ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <aside className={styles.properties} aria-label={inspectorTitle}>
                <div className={styles.inspectorHead}>
                  <h2>{inspectorTitle}</h2>
                  <span className={styles.inspectorSlideChip}>
                    {labels.slide} {index + 1}
                  </span>
                </div>
                <div className={styles.inspectorBody}>
                  {mode === "content" ? (
                    <ContentPanel
                      slide={slide}
                      project={project}
                      labels={labels}
                      locale={locale}
                      onField={field}
                      onSplit={splitSlide}
                      onMerge={merge}
                      canMerge={index < project.slides.length - 1}
                      onOutline={(items) => insert(items, project.slides.length - 1)}
                    />
                  ) : mode === "design" ? (
                    <DesignPanel
                      project={project}
                      slide={slide}
                      labels={labels}
                      selected={selected}
                      multiple={chosen.size}
                      kits={studio.kits}
                      onProject={patchProject}
                      onField={field}
                      onOverride={override}
                      onElement={elementPartial}
                      onAdd={addElement}
                      onDuplicate={duplicateElement}
                      onDelete={deleteElement}
                      onLayer={layer}
                      onError={(msg) => showSnackbar(msg, "error")}
                      onTemplate={() => setModal("templates")}
                      onReset={() =>
                        patchProject({
                          theme: {
                            ...(
                              templates.find(({ id }) => id === project.template) ??
                              templates[0]
                            ).theme,
                          },
                        })
                      }
                      onSaveKit={(name) => {
                        const kit = {
                          id: createId(),
                          name,
                          brand: project.brand,
                          theme: project.theme,
                        };
                        void saveKit(kit)
                          .then(() => studio.setKits((items) => [...items, kit]))
                          .catch(() => showSnackbar(labels.storageError, "error"));
                      }}
                      onDeleteKit={(id) => {
                        void deleteKit(id)
                          .then(() =>
                            studio.setKits((items) =>
                              items.filter((kit) => kit.id !== id)
                            )
                          )
                          .catch(() => showSnackbar(labels.storageError, "error"));
                      }}
                    />
                  ) : (
                    <ExportPanel
                      project={project}
                      active={slide.id}
                      selected={chosen}
                      labels={labels}
                      onProject={patchProject}
                      onNotice={(msg) => showSnackbar(msg, "info")}
                    />
                  )}
                </div>
              </aside>
            </div>

            <nav className={styles.mobileBar} aria-label={labels.title}>
              <ActionButton
                size="sm"
                variant="ghost"
                aria-pressed={mobilePane === "navigator"}
                onClick={() =>
                  setMobilePane((p) => (p === "navigator" ? "stage" : "navigator"))
                }
              >
                <Layers3 size={15} aria-hidden="true" />
                {labels.slideList} ({project.slides.length})
              </ActionButton>
              <ActionButton
                size="sm"
                variant="ghost"
                aria-pressed={mobilePane === "stage"}
                onClick={() => setMobilePane("stage")}
              >
                {labels.slide} {displayPosition}/{displayTotal}
              </ActionButton>
              <ActionButton
                size="sm"
                variant="ghost"
                aria-pressed={mobilePane === "properties"}
                onClick={() =>
                  setMobilePane((p) => (p === "properties" ? "stage" : "properties"))
                }
              >
                <SlidersHorizontal size={15} aria-hidden="true" />
                {inspectorTitle}
              </ActionButton>
            </nav>

            <Snackbar
              snackbar={snackbar}
              onDismiss={dismissSnackbar}
              inline
              className={styles.studioNotice}
            />
            {modals}
          </>
        )}
      </dialog>
    </section>
  );
}
