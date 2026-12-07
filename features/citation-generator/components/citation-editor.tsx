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
  const authors = item.author ?? [];
  const year = item.issued?.["date-parts"]?.[0]?.[0];
  const publisher =
    item.type === "book" || item.type === "report" || item.type === "thesis";
  const venue = publisher ? "publisher" : "container-title";
  const venueLabel =
    item.type === "thesis"
      ? "University"
      : item.type === "report"
        ? "Issuing organization"
        : publisher
          ? "Publisher"
          : item.type === "webpage"
            ? "Website name"
            : item.type === "article-journal"
              ? "Journal name"
              : "Publication / container";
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
        label="Source title"
        placeholder="Enter the title as it appears on the source…"
        required
        value={item.title}
        error={titleError}
        onChange={(event) => onChange({ ...item, title: event.target.value })}
      />
      <div className={styles.grid2}>
        <div className={styles.selectField}>
          <span>Source type</span>
          <SearchableSelect
            ariaLabel="Source type"
            value={item.type}
            onChange={(type) => onChange({ ...item, type })}
            options={SOURCE_TYPE_OPTIONS}
          />
        </div>
        <TextField
          name="citation-year"
          label="Publication year"
          placeholder="e.g. 2024"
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
        <legend>Authors</legend>
        {!authors.length && (
          <p className={styles.muted}>
            If the source has no named author, leave this blank.
          </p>
        )}
        {authors.map((author, index) => {
          const isLiteral = author.literal !== undefined;
          return (
            <div key={index} className={styles.authorRow}>
              <div className={styles.toolbarRow}>
                <strong>Author {index + 1}</strong>
                <ActionButton
                  iconOnly
                  size="sm"
                  dangerHover
                  aria-label={`Remove author ${index + 1}`}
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
                Single name or organization
              </label>
              {isLiteral ? (
                <TextField
                  name={`citation-author-${index}-name`}
                  label="Name as published"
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
                    label="Given name"
                    value={author.given ?? ""}
                    onChange={(event) =>
                      updateAuthor(index, { ...author, given: event.target.value })
                    }
                  />
                  <TextField
                    name={`citation-author-${index}-family`}
                    label="Family name"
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
          <Plus size={15} aria-hidden="true" /> Add author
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
      <Accordion title="Identifiers & additional details" variant="inline">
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
                ["volume", "Volume"],
                ["issue", "Issue"],
                ["page", "Pages"],
                ...(!publisher ? ([["publisher", "Publisher"]] as const) : []),
                ["edition", "Edition"],
                ["_chapter", "Chapter or tag"],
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
