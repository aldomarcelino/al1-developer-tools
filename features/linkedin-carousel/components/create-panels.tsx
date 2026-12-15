"use client";

import { useStagedToolFile, type StagedToolFile } from "@/hooks/use-tool-file";
import { TextField, TextAreaField } from "@/components/ui/text-field";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { FileUp, Layers3, Star, X } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { maxSlides, type Project, type Slide } from "../lib/project";
import { parseContent, splitModes, type SplitMode } from "../lib/content";
import { startProject, templates, type Template } from "../lib/templates";
import { Choice, Field } from "./fields";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { Surface } from "./surface";
import styles from "../studio.module.css";

type Labels = Dictionary["linkedinCarousel"];

export function Dialog({
  children,
  title,
  onClose,
  labels,
}: {
  children: ReactNode;
  title: string;
  onClose: () => void;
  labels: Labels;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-labelledby="carousel-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className={styles.dialogTop}>
        <h2 id="carousel-dialog-title">{title}</h2>
        <ActionButton iconOnly aria-label={labels.cancel} onClick={onClose}>
          <X size={19} aria-hidden="true" />
        </ActionButton>
      </div>
      {children}
    </dialog>
  );
}
export function TemplateGallery({
  locale,
  labels,
  onPick,
  onClose,
  editing,
}: {
  locale: Project["language"];
  labels: Labels;
  onPick: (template: Template) => void;
  onClose: () => void;
  editing: boolean;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [favorite, setFavorite] = useState<string[]>(() => readLocalList("favorite"));
  const [recent] = useState<string[]>(() => readLocalList("recent"));
  const expanded = useMemo(
    () =>
      templates.map((template) => ({
        template,
        project: startProject(locale, template, true),
      })),
    [locale]
  );
  const categories =
    locale === "id"
      ? {
          creative: "Kreatif",
          professional: "Profesional",
          technical: "Teknis",
          education: "Edukasi",
        }
      : {
          creative: "Creative",
          professional: "Professional",
          technical: "Technical",
          education: "Education",
        };
  const shown = expanded.filter(
    ({ template }) =>
      (!query.trim() ||
        template.name.toLowerCase().includes(query.trim().toLowerCase())) &&
      (category === "all" ||
        category === template.category ||
        (category === "favorite" && favorite.includes(template.id)) ||
        (category === "recent" && recent.includes(template.id)))
  );
  function choose(template: Template) {
    saveLocalList(
      "recent",
      [template.id, ...recent.filter((id) => id !== template.id)].slice(0, 10)
    );
    onPick(template);
  }
  return (
    <Dialog title={labels.templates} labels={labels} onClose={onClose}>
      <div className={styles.pair}>
        <Field label={labels.searchTemplates}>
          <TextField
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            standalone
          />
        </Field>
        <Choice
          label={locale === "id" ? "Kategori" : "Category"}
          value={category}
          options={[
            { value: "all", label: labels.all },
            ...Object.entries(categories).map(([value, label]) => ({ value, label })),
            { value: "favorite", label: labels.favorites },
            { value: "recent", label: labels.recentTemplates },
          ]}
          onChange={setCategory}
        />
      </div>
      <div className={styles.gallery}>
        {shown.map(({ template, project }) => (
          <article key={template.id} className={styles.templateCard}>
            <div className={styles.templateThumbs} aria-hidden="true">
              {project.slides.slice(0, 3).map((slide, index) => (
                <Surface
                  key={slide.id}
                  project={project}
                  slide={slide}
                  position={index + 1}
                  total={project.slides.length}
                  preview={200}
                  label=""
                  defer
                />
              ))}
            </div>
            <div className={styles.cardRow}>
              <div>
                <h3>{template.name}</h3>
                <p className={styles.hint}>
                  {categories[template.category as keyof typeof categories]} ·{" "}
                  {template.layouts.length} {labels.slide.toLowerCase()}
                </p>
              </div>
              <ActionButton
                iconOnly
                size="sm"
                aria-label={`${labels.favorite} · ${template.name}`}
                aria-pressed={favorite.includes(template.id)}
                active={favorite.includes(template.id)}
                onClick={() => {
                  const next = favorite.includes(template.id)
                    ? favorite.filter((id) => id !== template.id)
                    : [...favorite, template.id];
                  setFavorite(next);
                  saveLocalList("favorite", next);
                }}
              >
                <Star size={16} aria-hidden="true" />
              </ActionButton>
            </div>
            <ActionButton variant="primary" onClick={() => choose(template)}>
              {editing ? labels.applyTemplate : labels.newTemplate}
            </ActionButton>
          </article>
        ))}
        {!shown.length && <p role="status">{labels.noTemplates}</p>}
      </div>
    </Dialog>
  );
}
function readLocalList(key: string): string[] {
  try {
    const data: unknown = JSON.parse(
      localStorage.getItem(`ramupod-carousel-${key}`) ?? "[]"
    );
    return Array.isArray(data)
      ? data.filter((value): value is string => typeof value === "string")
      : [];
  } catch {
    return [];
  }
}
function saveLocalList(key: string, value: string[]) {
  try {
    localStorage.setItem(`ramupod-carousel-${key}`, JSON.stringify(value));
  } catch {
    /* optional preferences */
  }
}
export function PastePanel({
  stagedFile,
  labels,
  onApply,
  onClose,
}: {
  stagedFile?: StagedToolFile;
  labels: Labels;
  onApply: (items: Omit<Slide, "id">[]) => void;
  onClose: () => void;
}) {
  const [source, setSource] = useState("");
  const [mode, setMode] = useState<SplitMode>("smart");
  const [error, setError] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const slides = useMemo(() => parseContent(source, mode), [source, mode]);
  async function load(file: File) {
    try {
      if (file.size > 120000) throw new Error();
      setSource(
        new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer())
      );
      setError(false);
    } catch {
      setError(true);
    }
  }
  useStagedToolFile(stagedFile, (file) => void load(file));

  return (
    <Dialog title={labels.fromPaste} labels={labels} onClose={onClose}>
      <div className={styles.pasteGrid}>
        <div className={styles.stack}>
          <Field label={labels.pasteInput}>
            <TextAreaField
              rows={14}
              value={source}
              maxLength={120000}
              onChange={(event) => {
                setSource(event.target.value);
                setError(false);
              }}
              standalone
            />
          </Field>
          <Choice
            label={labels.splitMode}
            value={mode}
            options={splitModes.map((value) => ({ value, label: labels[value] }))}
            onChange={setMode}
          />
          <p className={styles.hint}>{labels.pasteHint}</p>
          <input
            ref={input}
            type="file"
            accept=".md,.markdown,.txt,text/plain,text/markdown"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void load(file);
            }}
          />
          <ActionButton onClick={() => input.current?.click()}>
            <FileUp size={16} aria-hidden="true" />
            {labels.openMarkdown}
          </ActionButton>
          {error && (
            <p role="alert" className={styles.error}>
              {labels.fileError}
            </p>
          )}
        </div>
        <div className={styles.stack}>
          <h3>
            {labels.previewDraft} · {slides.length}
          </h3>
          <ol className={styles.splitPreview}>
            {slides.map((slide, index) => (
              <li key={index}>
                <strong>
                  {slide.title ||
                    `${labels.slide} ${index + 1} · ${labels.layoutNames[slide.layout]}`}
                </strong>
                {(slide.body || slide.code) && <p>{slide.body || slide.code}</p>}
              </li>
            ))}
          </ol>
          {slides.length > maxSlides && (
            <p role="alert" className={styles.error}>
              {labels.capacity}
            </p>
          )}
          <ActionButton
            variant="primary"
            disabled={!slides.length || slides.length > maxSlides}
            onClick={() => onApply(slides)}
          >
            <Layers3 size={17} aria-hidden="true" />
            {labels.createSlides}
          </ActionButton>
        </div>
      </div>
    </Dialog>
  );
}
