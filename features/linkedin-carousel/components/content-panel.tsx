"use client";

import { TextAreaField } from "@/components/ui/text-field";
import { useRef, useState } from "react";
import { ActionButton } from "@/components/ui/action-button";
import {
  Bold,
  Italic,
  Underline,
  Code2,
  Highlighter,
  List,
  ListOrdered,
} from "lucide-react";
import { codeLanguages, layouts, type Project, type Slide } from "../lib/project";
import { readingStats } from "../lib/content";
import { outlineLabels, outlineSlides } from "../lib/templates";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { Check, Choice, Entry, Slider, options } from "./fields";
import styles from "../studio.module.css";

type Labels = Dictionary["linkedinCarousel"];

export function ContentPanel({
  slide,
  project,
  labels,
  locale,
  onField,
  onSplit,
  onMerge,
  canMerge,
  onOutline,
}: {
  slide: Slide;
  project: Project;
  labels: Labels;
  locale: "id" | "en";
  onField: <K extends keyof Slide>(key: K, value: Slide[K]) => void;
  onSplit: () => void;
  onMerge: () => void;
  canMerge: boolean;
  onOutline: (value: Slide[]) => void;
}) {
  const body = useRef<HTMLTextAreaElement>(null);
  const [outline, setOutline] = useState<keyof typeof outlineLabels>("educational");
  const stats = readingStats([slide]);
  const deck = readingStats(project.slides);
  const tools = [
    { icon: Bold, label: locale === "id" ? "Tebal" : "Bold", start: "**", end: "**" },
    { icon: Italic, label: locale === "id" ? "Miring" : "Italic", start: "*", end: "*" },
    {
      icon: Underline,
      label: locale === "id" ? "Garis bawah" : "Underline",
      start: "<u>",
      end: "</u>",
    },
    {
      icon: Code2,
      label: locale === "id" ? "Kode sebaris" : "Inline code",
      start: "`",
      end: "`",
    },
    {
      icon: Highlighter,
      label: locale === "id" ? "Sorot" : "Highlight",
      start: "==",
      end: "==",
    },
    {
      icon: List,
      label: locale === "id" ? "Daftar" : "Bulleted list",
      start: "\n- ",
      end: "",
    },
    {
      icon: ListOrdered,
      label: locale === "id" ? "Daftar bernomor" : "Numbered list",
      start: "\n1. ",
      end: "",
    },
  ];

  function format(start: string, end: string) {
    const target = body.current;
    if (!target) return;
    const from = target.selectionStart,
      to = target.selectionEnd;
    onField(
      "body",
      slide.body.slice(0, from) +
        start +
        slide.body.slice(from, to) +
        end +
        slide.body.slice(to)
    );
    requestAnimationFrame(() => {
      target.focus();
      target.setSelectionRange(from + start.length, to + start.length);
    });
  }

  return (
    <div className={styles.stack}>
      <Choice
        label={labels.layout}
        value={slide.layout}
        options={layouts.map((value) => ({ value, label: labels.layoutNames[value] }))}
        onChange={(value) => onField("layout", value)}
      />
      <Entry
        label={labels.headlineField}
        value={slide.title}
        onChange={(value) => onField("title", value)}
      />
      <Entry
        label={labels.subtitle}
        value={slide.subtitle}
        onChange={(value) => onField("subtitle", value)}
      />
      <div className={styles.stackTight}>
        <div className={styles.bodyEditor}>
          <div className={styles.bodyLabelRow}>
            <span className={styles.fieldTitle}>{labels.body}</span>
            <div className={styles.formatBar} role="group" aria-label={labels.formatting}>
              {tools.map(({ icon: Icon, label, start, end }) => (
                <ActionButton
                  key={label}
                  iconOnly
                  size="sm"
                  variant="ghost"
                  aria-label={label}
                  onClick={() => format(start, end)}
                >
                  <Icon size={14} aria-hidden="true" />
                </ActionButton>
              ))}
            </div>
          </div>
          <TextAreaField
            ref={body}
            aria-label={labels.body}
            rows={6}
            value={slide.body}
            maxLength={64000}
            onChange={(event) => onField("body", event.target.value)}
            standalone
          />
        </div>
        <p className={styles.hint}>
          {stats.words} {labels.words} · {stats.characters} {labels.characters} ·{" "}
          {labels.read} {stats.minutes} {labels.min} ({labels.readingNote})
        </p>
      </div>
      <Entry
        label={labels.emphasis}
        value={slide.emphasis}
        onChange={(value) => onField("emphasis", value)}
      />
      <Entry
        label={labels.cta}
        value={slide.cta}
        onChange={(value) => onField("cta", value)}
      />
      <details className={styles.disclosure} open={slide.layout === "code" || undefined}>
        <summary>{labels.code}</summary>
        <div className={styles.stack}>
          <Entry
            label={labels.code}
            value={slide.code}
            onChange={(value) => onField("code", value)}
            multiline
          />
          <Choice
            label={labels.codeLanguage}
            value={slide.language}
            options={options(codeLanguages)}
            onChange={(value) => onField("language", value)}
          />
          <Entry
            label={labels.filename}
            value={slide.filename}
            onChange={(value) => onField("filename", value)}
            maxLength={120}
          />
          <Entry
            label={labels.highlightLines}
            value={slide.highlighted}
            onChange={(value) => onField("highlighted", value)}
            maxLength={500}
          />
          <Slider
            label={labels.tabWidth}
            value={slide.tabWidth}
            min={2}
            max={8}
            onChange={(value) => onField("tabWidth", value)}
          />
          <Slider
            label={labels.codeSize}
            value={slide.codeSize}
            min={65}
            max={155}
            onChange={(value) => onField("codeSize", value)}
          />
          <Check
            label={labels.wrapCode}
            checked={slide.codeWrap}
            onChange={(value) => onField("codeWrap", value)}
          />
          <Check
            label={labels.lineNumbers}
            checked={slide.lineNumbers}
            onChange={(value) => onField("lineNumbers", value)}
          />
          <Check
            label={labels.darkCode}
            checked={slide.codeDark}
            onChange={(value) => onField("codeDark", value)}
          />
        </div>
      </details>
      <details className={styles.disclosure}>
        <summary>{labels.notes}</summary>
        <Entry
          label={labels.notes}
          value={slide.notes}
          onChange={(value) => onField("notes", value)}
          multiline
        />
      </details>
      <div className={styles.miniActions}>
        <ActionButton size="sm" onClick={onSplit}>
          {labels.split}
        </ActionButton>
        <ActionButton size="sm" disabled={!canMerge} onClick={onMerge}>
          {labels.merge}
        </ActionButton>
      </div>
      <details className={styles.disclosure}>
        <summary>{labels.outline}</summary>
        <div className={styles.stack}>
          <Choice
            label={labels.outline}
            value={outline}
            onChange={setOutline}
            options={
              (locale === "id"
                ? [
                    { value: "educational", label: "Edukasi" },
                    { value: "problem", label: "Masalah dan solusi" },
                    { value: "listicle", label: "Daftar tips" },
                    { value: "personal", label: "Cerita pribadi" },
                    { value: "technical", label: "Tutorial teknis" },
                    { value: "caseStudy", label: "Studi kasus" },
                  ]
                : [
                    { value: "educational", label: "Educational" },
                    { value: "problem", label: "Problem–solution" },
                    { value: "listicle", label: "Listicle" },
                    { value: "personal", label: "Personal story" },
                    { value: "technical", label: "Technical tutorial" },
                    { value: "caseStudy", label: "Case study" },
                  ]) as { value: keyof typeof outlineLabels; label: string }[]
            }
          />
          <ActionButton onClick={() => onOutline(outlineSlides(locale, outline))}>
            {labels.addOutline}
          </ActionButton>
        </div>
      </details>
      <p className={styles.hint}>
        {labels.slideList}: {deck.words} {labels.words} · {deck.minutes} {labels.min}
      </p>
    </div>
  );
}
