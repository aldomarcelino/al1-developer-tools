"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Copy,
  FileText,
  FileUp,
  LayoutTemplate,
  LockKeyhole,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { TextField } from "@/components/ui/text-field";
import { categories, createStudio, getTemplate, templates } from "../lib/templates";
import type { Language, Studio } from "../lib/studio";
import type { NamespaceMap } from "@/lib/i18n/dictionaries/types";
import { StudioPaper } from "./studio-paper";
import s from "./cv-workspace.module.css";

type StudioCopy = NamespaceMap["cvBuilder"];

type Template = (typeof templates)[number];
type Props = {
  locale: Language;
  copy: StudioCopy;
  documents: Studio[];
  sessionDraft?: Studio;
  resumeSession: () => void;
  create: (template: Template, sample?: boolean) => void;
  open: (doc: Studio) => void;
  rename: (doc: Studio) => void;
  duplicate: (doc: Studio) => void;
  remove: (doc?: Studio) => void;
  onImport: () => void;
};

function Thumbnail({ template, locale }: { template: Template; locale: Language }) {
  const ref = useRef<HTMLDivElement>(null);
  const [sample, setSample] = useState<Studio>();
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const observer = new IntersectionObserver(
      ([visible]) => {
        if (!visible.isIntersecting) return;
        setSample(createStudio(locale, template, "thumbnail"));
        observer.disconnect();
      },
      { rootMargin: "200px" }
    );
    observer.observe(root);
    return () => observer.disconnect();
  }, [locale, template]);
  return (
    <div className={s.thumbnail} ref={ref} aria-hidden="true">
      {sample && (
        <div className={s.thumbnailPaper}>
          <StudioPaper doc={sample} thumbnail />
        </div>
      )}
    </div>
  );
}

export function StudioGallery(props: Props) {
  const {
    locale,
    copy,
    documents,
    sessionDraft,
    resumeSession,
    create,
    open,
    rename,
    duplicate,
    remove,
    onImport,
  } = props;
  const recent = sessionDraft ?? documents[0];
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"all" | (typeof categories)[number]>("all");
  const [preview, setPreview] = useState<Studio>();
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" });
  const shown = templates.filter(
    (item) =>
      (category === "all" ||
        (category === "ats"
          ? item.ats
          : category === "creative"
            ? item.category === "creative" || item.columns === 2
            : item.category === category)) &&
      `${item.name} ${copy.category[item.category]}`
        .toLocaleLowerCase(locale)
        .includes(query.trim().toLocaleLowerCase(locale))
  );
  return (
    <div className={`page-width ${s.gallery}`}>
      <header className={s.hero}>
        <div>
          <div className={s.heroIcon}>
            <LayoutTemplate size={27} aria-hidden="true" />
          </div>
          <h1>{copy.title}</h1>
          <p>{copy.intro}</p>
        </div>
        <div className={s.heroActions}>
          <div className={s.row}>
            <ActionButton variant="primary" onClick={() => create(templates[0])}>
              <Plus size={17} />
              {copy.blank}
            </ActionButton>
            <ActionButton onClick={onImport}>
              <FileUp size={17} />
              {copy.import}
            </ActionButton>
          </div>
          <span>
            <LockKeyhole size={14} />
            {copy.local}
          </span>
        </div>
      </header>
      {recent && (
        <section className={s.library} aria-labelledby="cv-continue-title">
          <div className={s.rowBetween}>
            <h2 id="cv-continue-title">{copy.continueEditing}</h2>
          </div>
          <div className={s.resumeCard}>
            <FileText size={24} aria-hidden="true" />
            <div>
              <h3>
                {recent.title.trim() || recent.profile.name.trim() || copy.untitled}
              </h3>
              <p>
                {getTemplate(recent.template).name} ·{" "}
                {sessionDraft ? copy.unsaved : copy.saved} · {copy.modified}{" "}
                {date.format(recent.updated)}
              </p>
            </div>
            <ActionButton onClick={() => (sessionDraft ? resumeSession() : open(recent))}>
              <ArrowRight size={16} />
              {copy.continueEditing}
            </ActionButton>
          </div>
        </section>
      )}
      {documents.length > 0 && (
        <section className={s.library} aria-labelledby="cv-library-title">
          <div className={s.rowBetween}>
            <h2 id="cv-library-title">{copy.my}</h2>
            <ActionButton variant="ghost" size="sm" dangerHover onClick={() => remove()}>
              {copy.clear}
            </ActionButton>
          </div>
          <div className={s.libraryGrid}>
            {documents.map((doc) => (
              <article className={s.savedCard} key={doc.id}>
                <FileText size={20} aria-hidden="true" />
                <div>
                  <h3>{doc.title}</h3>
                  <p>
                    {getTemplate(doc.template).name} · {copy.modified}{" "}
                    {date.format(doc.updated)}
                  </p>
                </div>
                <div className={s.row}>
                  <ActionButton size="sm" onClick={() => open(doc)}>
                    {copy.open}
                    <ArrowRight size={14} />
                  </ActionButton>
                  <ActionButton
                    size="sm"
                    variant="ghost"
                    iconOnly
                    aria-label={copy.rename}
                    onClick={() => rename(doc)}
                  >
                    <Pencil size={15} />
                  </ActionButton>
                  <ActionButton
                    size="sm"
                    variant="ghost"
                    iconOnly
                    aria-label={copy.duplicate}
                    onClick={() => duplicate(doc)}
                  >
                    <Copy size={15} />
                  </ActionButton>
                  <ActionButton
                    size="sm"
                    variant="ghost"
                    iconOnly
                    aria-label={copy.remove}
                    dangerHover
                    onClick={() => remove(doc)}
                  >
                    <Trash2 size={15} />
                  </ActionButton>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
      <section aria-labelledby="cv-gallery-title" className={s.templateSection}>
        <div className={s.rowBetween}>
          <h2 id="cv-gallery-title">{copy.gallery}</h2>
          <div className={s.search}>
            <TextField
              type="search"
              aria-label={copy.search}
              placeholder={copy.search}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              standalone
            />
          </div>
        </div>
        <div className={s.filters} aria-label={copy.gallery}>
          {(["all", ...categories] as const).map((value) => (
            <ActionButton
              key={value}
              size="sm"
              variant="ghost"
              aria-pressed={category === value}
              onClick={() => setCategory(value)}
            >
              {value === "all" ? copy.all : copy.category[value]}
            </ActionButton>
          ))}
        </div>
        {shown.length === 0 && <p role="status">{copy.empty}</p>}
        <div className={s.templateGrid}>
          {shown.map((template) => (
            <article key={template.id} className={s.templateCard}>
              <button
                type="button"
                aria-label={`${copy.preview} ${template.name}`}
                className={s.thumbnailButton}
                onClick={() => setPreview(createStudio(locale, template, "preview"))}
              >
                <Thumbnail template={template} locale={locale} />
              </button>
              <div className={s.cardBody}>
                <h3>{template.name}</h3>
                <p>
                  {template.columns === 2
                    ? copy.columns
                    : copy.category[template.category]}
                </p>
                <ActionButton size="sm" onClick={() => create(template)}>
                  {copy.use}
                  <ArrowRight size={14} />
                </ActionButton>
              </div>
            </article>
          ))}
        </div>
      </section>
      <ModalDialog
        open={Boolean(preview)}
        onClose={() => setPreview(undefined)}
        title={preview ? getTemplate(preview.template).name : copy.preview}
        maxWidth={960}
        footer={
          preview && (
            <>
              <ActionButton
                onClick={() => {
                  create(getTemplate(preview.template), true);
                  setPreview(undefined);
                }}
              >
                {copy.sample}
              </ActionButton>
              <ActionButton
                variant="primary"
                onClick={() => {
                  create(getTemplate(preview.template));
                  setPreview(undefined);
                }}
              >
                {copy.use}
              </ActionButton>
            </>
          )
        }
      >
        {preview && (
          <>
            <p className={s.hint}>{copy.samplePreviewHint}</p>
            <div className={s.galleryPreview} data-preview="true">
              <StudioPaper doc={preview} />
            </div>
          </>
        )}
      </ModalDialog>
    </div>
  );
}
