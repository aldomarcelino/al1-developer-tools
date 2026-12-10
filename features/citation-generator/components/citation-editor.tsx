"use client";

import type { Ref } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { CslItem, CslItemType, CslName } from "../lib/types";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { TextField } from "@/components/ui/text-field";
import { detectCitationInput } from "../lib/input-detector";
import { Checkbox } from "@/components/ui/checkbox";
import { Accordion } from "@/components/ui/accordion";
import { ActionButton } from "@/components/ui/action-button";
import { useI18n } from "@/lib/i18n/context";
import styles from "../styles.module.css";

export const SOURCE_TYPE_OPTIONS: Array<{ value: CslItemType; label: string }> = [
  { value: "article-journal", label: "Journal Article" },
  { value: "book", label: "Book" },
  { value: "chapter", label: "Book Chapter" },
  { value: "webpage", label: "Website / Webpage" },
  { value: "paper-conference", label: "Conference Paper" },
  { value: "thesis", label: "Thesis / Skripsi / Dissertation" },
  { value: "report", label: "Report / Technical Doc" },
  { value: "legislation", label: "Government Regulation / Law (UU/PP)" },
  { value: "article-newspaper", label: "Newspaper Article" },
  { value: "article-magazine", label: "Magazine Article" },
  { value: "motion_picture", label: "YouTube / Online Video" },
  { value: "broadcast", label: "Podcast / Broadcast" },
  { value: "post-weblog", label: "Blog / Social Media Post" },
  { value: "dataset", label: "Dataset" },
  { value: "software", label: "Software / Code" },
  { value: "legal_case", label: "Legal Document / Case" },
  { value: "entry-encyclopedia", label: "Encyclopedia Entry" },
  { value: "speech", label: "Lecture Slides / Presentation" },
  { value: "document", label: "Other Academic Source" },
];

const SOURCE_TYPE_OPTIONS_ID: Array<{ value: CslItemType; label: string }> = [
  { value: "article-journal", label: "Artikel Jurnal" },
  { value: "book", label: "Buku" },
  { value: "chapter", label: "Bab Buku" },
  { value: "webpage", label: "Situs Web / Halaman Web" },
  { value: "paper-conference", label: "Makalah Konferensi" },
  { value: "thesis", label: "Skripsi / Tesis / Disertasi" },
  { value: "report", label: "Laporan / Dokumen Teknis" },
  { value: "legislation", label: "Peraturan Pemerintah / UU (UU/PP)" },
  { value: "article-newspaper", label: "Artikel Koran" },
  { value: "article-magazine", label: "Artikel Majalah" },
  { value: "motion_picture", label: "YouTube / Video Daring" },
  { value: "broadcast", label: "Podcast / Siaran" },
  { value: "post-weblog", label: "Blog / Unggahan Media Sosial" },
  { value: "dataset", label: "Dataset" },
  { value: "software", label: "Perangkat Lunak / Kode" },
  { value: "legal_case", label: "Dokumen / Kasus Hukum" },
  { value: "entry-encyclopedia", label: "Entri Ensiklopedia" },
  { value: "speech", label: "Slide Kuliah / Presentasi" },
  { value: "document", label: "Sumber Akademik Lainnya" },
];

const copyByLocale = {
  en: {
    venueUniversity: "University",
    venueOrg: "Issuing organization",
    venuePublisher: "Publisher",
    venueWebsite: "Website name",
    venueJournal: "Journal name",
    venueContainer: "Publication / container",
    sourceTitle: "Source title",
    sourceTitlePlaceholder: "Enter the title as it appears on the source…",
    sourceType: "Source type",
    publicationYear: "Publication year",
    yearPlaceholder: "e.g. 2024",
    authorsLegend: "Authors",
    noAuthorsHint: "If the source has no named author, leave this blank.",
    authorN: (n: number) => `Author ${n}`,
    removeAuthorAria: (n: number) => `Remove author ${n}`,
    singleNameLabel: "Single name or organization",
    nameAsPublished: "Name as published",
    givenName: "Given name",
    familyName: "Family name",
    addAuthor: "Add author",
    identifiersTitle: "Identifiers & additional details",
    volume: "Volume",
    issue: "Issue",
    page: "Pages",
    publisher: "Publisher",
    edition: "Edition",
    chapter: "Chapter or tag",
  },
  id: {
    venueUniversity: "Universitas",
    venueOrg: "Institusi penerbit",
    venuePublisher: "Penerbit",
    venueWebsite: "Nama situs web",
    venueJournal: "Nama jurnal",
    venueContainer: "Publikasi / wadah",
    sourceTitle: "Judul sumber",
    sourceTitlePlaceholder: "Masukkan judul sesuai yang tertera pada sumber…",
    sourceType: "Jenis sumber",
    publicationYear: "Tahun terbit",
    yearPlaceholder: "mis. 2024",
    authorsLegend: "Penulis",
    noAuthorsHint: "Jika sumber tidak memiliki penulis, biarkan kosong.",
    authorN: (n: number) => `Penulis ${n}`,
    removeAuthorAria: (n: number) => `Hapus penulis ${n}`,
    singleNameLabel: "Nama tunggal atau organisasi",
    nameAsPublished: "Nama sesuai publikasi",
    givenName: "Nama depan",
    familyName: "Nama belakang",
    addAuthor: "Tambah penulis",
    identifiersTitle: "Pengenal & detail tambahan",
    volume: "Volume",
    issue: "Edisi / Nomor",
    page: "Halaman",
    publisher: "Penerbit",
    edition: "Cetakan / Edisi",
    chapter: "Bab atau tag",
  },
} as const;

interface CitationEditorProps {
  item: CslItem;
  onChange: (next: CslItem) => void;
  titleRef: Ref<HTMLInputElement>;
  titleError?: string;
}

export function CitationEditor({
  item,
  onChange,
  titleRef,
  titleError,
}: CitationEditorProps) {
  const { locale } = useI18n();
  const c = copyByLocale[locale];
  const sourceTypeOptions = locale === "id" ? SOURCE_TYPE_OPTIONS_ID : SOURCE_TYPE_OPTIONS;
  const authors = item.author ?? [];
  const year = item.issued?.["date-parts"]?.[0]?.[0];
  const publisher =
    item.type === "book" || item.type === "report" || item.type === "thesis";
  const venue = publisher ? "publisher" : "container-title";
  const venueLabel =
    item.type === "thesis"
      ? c.venueUniversity
      : item.type === "report"
        ? c.venueOrg
        : publisher
          ? c.venuePublisher
          : item.type === "webpage"
            ? c.venueWebsite
            : item.type === "article-journal"
              ? c.venueJournal
              : c.venueContainer;
  function updateAuthor(index: number, author: CslName) {
    onChange({
      ...item,
      author: authors.map((entry, i) => (i === index ? author : entry)),
    });
  }

  return (
    <div className={styles.editorFields}>
      <TextField
        ref={titleRef}
        name="citation-title"
        label={c.sourceTitle}
        placeholder={c.sourceTitlePlaceholder}
        required
        value={item.title}
        error={titleError}
        onChange={(event) => onChange({ ...item, title: event.target.value })}
      />
      <div className={styles.grid2}>
        <div className={styles.selectField}>
          <span>{c.sourceType}</span>
          <SearchableSelect
            ariaLabel={c.sourceType}
            value={item.type}
            onChange={(type) => onChange({ ...item, type })}
            options={sourceTypeOptions}
          />
        </div>
        <TextField
          name="citation-year"
          label={c.publicationYear}
          placeholder={c.yearPlaceholder}
          inputMode="numeric"
          maxLength={4}
          value={year ? String(year) : ""}
          onChange={(event) => {
            const digits = event.target.value.replace(/\D/g, "").slice(0, 4);
            onChange({
              ...item,
              issued:
                Number(digits) > 0 ? { "date-parts": [[Number(digits)]] } : undefined,
            });
          }}
        />
      </div>
      <fieldset className={styles.authors}>
        <legend>{c.authorsLegend}</legend>
        {!authors.length && (
          <p className={styles.muted}>{c.noAuthorsHint}</p>
        )}
        {authors.map((author, index) => {
          const isLiteral = author.literal !== undefined;
          return (
            <div key={index} className={styles.authorRow}>
              <div className={styles.toolbarRow}>
                <strong>{c.authorN(index + 1)}</strong>
                <ActionButton
                  iconOnly
                  size="sm"
                  dangerHover
                  aria-label={c.removeAuthorAria(index + 1)}
                  onClick={() =>
                    onChange({ ...item, author: authors.filter((_, i) => i !== index) })
                  }
                >
                  <Trash2 size={15} aria-hidden="true" />
                </ActionButton>
              </div>
              <label className={styles.checkboxLabel}>
                <Checkbox
                  checked={isLiteral}
                  onChange={(event) => {
                    if (event.target.checked) {
                      updateAuthor(index, {
                        literal: [author.given, author.family].filter(Boolean).join(" "),
                      });
                    } else {
                      const parts = (author.literal ?? "").trim().split(/\s+/);
                      const family = parts.pop() ?? "";
                      updateAuthor(index, { given: parts.join(" "), family });
                    }
                  }}
                />
                {c.singleNameLabel}
              </label>
              {isLiteral ? (
                <TextField
                  name={`citation-author-${index}-name`}
                  label={c.nameAsPublished}
                  value={author.literal ?? ""}
                  placeholder="e.g. Soekarno"
                  onChange={(event) =>
                    updateAuthor(index, { literal: event.target.value })
                  }
                />
              ) : (
                <div className={styles.grid2}>
                  <TextField
                    name={`citation-author-${index}-given`}
                    label={c.givenName}
                    value={author.given ?? ""}
                    onChange={(event) =>
                      updateAuthor(index, { ...author, given: event.target.value })
                    }
                  />
                  <TextField
                    name={`citation-author-${index}-family`}
                    label={c.familyName}
                    value={author.family ?? ""}
                    onChange={(event) =>
                      updateAuthor(index, { ...author, family: event.target.value })
                    }
                  />
                </div>
              )}
            </div>
          );
        })}
        <ActionButton
          size="sm"
          onClick={() =>
            onChange({ ...item, author: [...authors, { given: "", family: "" }] })
          }
        >
          <Plus size={15} aria-hidden="true" /> {c.addAuthor}
        </ActionButton>
      </fieldset>
      <TextField
        name="citation-venue"
        label={venueLabel}
        value={item[venue] ?? ""}
        onChange={(event) =>
          onChange({ ...item, [venue]: event.target.value || undefined })
        }
      />
      <Accordion title={c.identifiersTitle} variant="inline">
        <div className={styles.editorFields}>
          <div className={styles.grid2}>
            <TextField
              name="citation-doi"
              label="DOI"
              placeholder="10.1038/…"
              spellCheck={false}
              value={item.DOI ?? ""}
              onChange={(event) =>
                onChange({ ...item, DOI: event.target.value || undefined })
              }
              onBlur={(event) => {
                const detected = detectCitationInput(event.currentTarget.value);
                if (detected.kind === "doi" && detected.normalized !== item.DOI)
                  onChange({ ...item, DOI: detected.normalized });
              }}
            />
            <TextField
              name="citation-url"
              label="URL"
              type="url"
              placeholder="https://…"
              spellCheck={false}
              value={item.URL ?? ""}
              onChange={(event) =>
                onChange({ ...item, URL: event.target.value || undefined })
              }
            />
          </div>
          <div className={styles.grid3}>
            {(
              [
                ["volume", c.volume],
                ["issue", c.issue],
                ["page", c.page],
                ...(!publisher ? ([["publisher", c.publisher]] as const) : []),
                ["edition", c.edition],
                ["_chapter", c.chapter],
              ] as const
            ).map(([key, label]) => (
              <TextField
                key={key}
                name={`citation-${key}`}
                label={label}
                value={item[key] ?? ""}
                onChange={(event) =>
                  onChange({ ...item, [key]: event.target.value || undefined })
                }
              />
            ))}
          </div>
        </div>
      </Accordion>
    </div>
  );
}
