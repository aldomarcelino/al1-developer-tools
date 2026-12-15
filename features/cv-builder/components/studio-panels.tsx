"use client";

import { readStudioPhoto } from "../lib/studio-photo";
import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  GripVertical,
  Plus,
  Trash2,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomSelect } from "@/components/ui/custom-select";
import { RangeInput } from "@/components/ui/range-input";
import { TextAreaField } from "@/components/ui/text-field";
import {
  entry,
  kinds,
  names,
  richText,
  section,
  sectionTitle,
  type Design,
  type Kind,
  type Section,
  type Studio,
} from "../lib/studio";
import { getTemplate, templates } from "../lib/templates";
import { keywords, review } from "../lib/studio-review";
import type { NamespaceMap } from "@/lib/i18n/dictionaries/types";
import s from "./cv-workspace.module.css";

type StudioCopy = NamespaceMap["cvBuilder"];

export type Change = (update: (doc: Studio) => Studio) => void;
export type Panel = "templates" | "sections" | "design" | "review";
type Common = {
  doc: Studio;
  copy: StudioCopy;
  change: Change;
  select: (id: string) => void;
  selected?: string;
  jump: (id: string) => void;
  onRemove: (id: string) => void;
};

function move<T>(items: T[], from: number, to: number) {
  if (from < 0 || to < 0 || to >= items.length || from === to) return items;
  const next = [...items];
  next.splice(to, 0, next.splice(from, 1)[0]);
  return next;
}
export function updateSection(
  doc: Studio,
  id: string,
  update: (value: Section) => Section
): Studio {
  return {
    ...doc,
    sections: doc.sections.map((value) => (value.id === id ? update(value) : value)),
  };
}

function Sections({ doc, copy, change, select, selected, jump, onRemove }: Common) {
  const [kind, setKind] = useState<Kind>("custom");
  const [dragged, setDragged] = useState<string>();
  const reorder = (id: string, index: number) =>
    change((prev) => ({
      ...prev,
      sections: move(
        prev.sections,
        prev.sections.findIndex((item) => item.id === id),
        index
      ),
    }));
  return (
    <div className={s.panelStack}>
      <div className={s.addRow}>
        <CustomSelect
          ariaLabel={copy.addSection}
          value={kind}
          onChange={(value) => setKind(value as Kind)}
          options={kinds.map((value) => ({ value, label: names[doc.language][value] }))}
        />
        <ActionButton
          iconOnly
          aria-label={copy.addSection}
          onClick={() => {
            const next = section(kind);
            change((prev) => ({ ...prev, sections: [...prev.sections, next] }));
            select(next.id);
          }}
          disabled={doc.sections.length >= 60}
        >
          <Plus size={16} />
        </ActionButton>
      </div>
      <ol className={s.sectionList}>
        {doc.sections.map((item, index) => (
          <li
            key={item.id}
            data-current={selected === item.id || undefined}
            onDragOver={(e) => {
              if (dragged) e.preventDefault();
            }}
            onDrop={(e) => {
              e.preventDefault();
              if (dragged) reorder(dragged, index);
              setDragged(undefined);
            }}
          >
            <div className={s.sectionRow}>
              <span
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData("text/plain", item.id);
                  e.dataTransfer.effectAllowed = "move";
                  setDragged(item.id);
                }}
                onDragEnd={() => setDragged(undefined)}
                className={s.dragHandle}
                aria-hidden="true"
              >
                <GripVertical size={16} />
              </span>
              <button type="button" onClick={() => jump(item.id)}>
                {sectionTitle(item, doc.language)}
              </button>
              <ActionButton
                size="sm"
                variant="ghost"
                iconOnly
                aria-label={item.hidden ? copy.show : copy.hide}
                onClick={() =>
                  change((prev) =>
                    updateSection(prev, item.id, (current) => ({
                      ...current,
                      hidden: !current.hidden,
                    }))
                  )
                }
              >
                {item.hidden ? <EyeOff size={15} /> : <Eye size={15} />}
              </ActionButton>
            </div>
            <div className={s.sectionActions}>
              <ActionButton
                size="sm"
                variant="ghost"
                iconOnly
                aria-label={copy.up}
                disabled={index === 0}
                onClick={() => reorder(item.id, index - 1)}
              >
                <ArrowUp size={14} />
              </ActionButton>
              <ActionButton
                size="sm"
                variant="ghost"
                iconOnly
                aria-label={copy.down}
                disabled={index === doc.sections.length - 1}
                onClick={() => reorder(item.id, index + 1)}
              >
                <ArrowDown size={14} />
              </ActionButton>
              <ActionButton
                size="sm"
                variant="ghost"
                iconOnly
                dangerHover
                aria-label={copy.remove}
                onClick={() => onRemove(item.id)}
              >
                <Trash2 size={14} />
              </ActionButton>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

const numberFields = [
  ["size", "size", 10, 20, 0.5],
  ["heading", "heading", 12, 28, 1],
  ["weight", "weight", 400, 800, 100],
  ["leading", "line", 1.1, 1.9, 0.05],
  ["paragraph", "para", 0, 20, 1],
  ["spacing", "spacing", 4, 36, 1],
  ["margin", "margin", 30, 90, 1],
] as const;
const options = (values: string[]) => values.map((value) => ({ value, label: value }));

function DesignPanel({ doc, copy, change }: Common) {
  const set = (key: keyof Design, value: Design[keyof Design]) =>
    change((prev) => ({ ...prev, design: { ...prev.design, [key]: value } }));
  const pick = (
    key: keyof Design,
    label: string,
    values: { value: string; label: string }[]
  ) => (
    <CustomSelect
      label={label}
      layout="stacked"
      value={String(doc.design[key])}
      options={values}
      onChange={(value) => set(key, value as Design[keyof Design])}
    />
  );
  const image = async (file: File | undefined) => {
    if (!file) return;
    try {
      const photo = await readStudioPhoto(file);
      change((prev) => ({ ...prev, profile: { ...prev.profile, photo } }));
      setPhotoError(false);
    } catch {
      setPhotoError(true);
    }
  };
  const [photoError, setPhotoError] = useState(false);
  return (
    <div className={s.panelStack}>
      <div className={s.row}>
        {[
          {
            name: copy.designPresets.compact,
            size: 12,
            leading: 1.25,
            spacing: 9,
          },
          {
            name: copy.designPresets.balanced,
            size: 14,
            leading: 1.45,
            spacing: 14,
          },
          {
            name: copy.designPresets.comfortable,
            size: 15,
            leading: 1.65,
            spacing: 20,
          },
        ].map(({ name, ...preset }) => (
          <ActionButton
            key={name}
            size="sm"
            onClick={() =>
              change((prev) => ({ ...prev, design: { ...prev.design, ...preset } }))
            }
          >
            {name}
          </ActionButton>
        ))}
      </div>
      {pick("font", copy.font, [
        { value: "sans", label: "Arial" },
        { value: "serif", label: "Georgia" },
        { value: "mono", label: "Courier New" },
      ])}
      {numberFields.map(([key, label, min, max, step]) => (
        <label key={key} className={s.slider}>
          <span>
            {copy[label]} <output>{doc.design[key]}</output>
          </span>
          <RangeInput
            min={min}
            max={max}
            step={step}
            value={doc.design[key]}
            onChange={(e) => set(key, Number(e.target.value))}
          />
        </label>
      ))}
      {pick("paper", copy.paper, [
        { value: "a4", label: copy.designOptions.paperA4 },
        { value: "letter", label: copy.designOptions.paperLetter },
      ])}
      {pick("align", copy.align, [
        { value: "start", label: copy.alignLeft },
        { value: "center", label: copy.alignCenter },
      ])}
      {pick("contacts", copy.contact, [
        { value: "inline", label: copy.designOptions.contactsInline },
        { value: "stacked", label: copy.designOptions.contactsStacked },
      ])}
      {pick("headingStyle", copy.case, [
        { value: "plain", label: copy.designOptions.headingStandard },
        { value: "uppercase", label: copy.designOptions.headingUppercase },
      ])}
      {pick("accent", copy.accent, [
        { value: "ink", label: copy.designOptions.accentInk },
        { value: "muted", label: copy.designOptions.accentMuted },
      ])}
      {pick("date", copy.date, [
        { value: "as-entered", label: copy.designOptions.dateAsEntered },
        {
          value: "localized",
          label: copy.designOptions.dateLocalized,
        },
      ])}
      <label className={s.check}>
        <Checkbox
          checked={doc.design.divider}
          onChange={(e) => set("divider", e.target.checked)}
        />
        {copy.divider}
      </label>
      <CustomSelect
        label={copy.language}
        layout="stacked"
        value={doc.language}
        options={[
          { value: "en", label: copy.designOptions.languageEn },
          { value: "id", label: copy.designOptions.languageId },
        ]}
        onChange={(value) =>
          change((prev) => ({ ...prev, language: value === "id" ? "id" : "en" }))
        }
      />
      {getTemplate(doc.template).columns === 2 && (
        <label className={s.check}>
          <Checkbox
            checked={doc.layout.sideFirst}
            onChange={(e) =>
              change((prev) => ({
                ...prev,
                layout: { ...prev.layout, sideFirst: e.target.checked },
              }))
            }
          />
          {copy.sideFirst}
        </label>
      )}
      {doc.profile.photo && !getTemplate(doc.template).photo && (
        <p className={s.hint}>{copy.photoHidden}</p>
      )}
      {getTemplate(doc.template).photo && (
        <div className={s.panelStack}>
          <label>
            {copy.photo}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => void image(e.target.files?.[0])}
            />
          </label>
          <p className={s.hint}>{photoError ? copy.photoFailed : copy.photoHint}</p>
          {doc.profile.photo && (
            <>
              <label className={s.slider}>
                {copy.crop}
                <RangeInput
                  min={0}
                  max={100}
                  value={doc.layout.photoPosition ?? 50}
                  onChange={(e) =>
                    change((prev) => ({
                      ...prev,
                      layout: { ...prev.layout, photoPosition: Number(e.target.value) },
                    }))
                  }
                />
              </label>
              <label className={s.slider}>
                {copy.cropVertical}
                <RangeInput
                  min={0}
                  max={100}
                  value={doc.layout.photoPositionY ?? 50}
                  onChange={(e) =>
                    change((prev) => ({
                      ...prev,
                      layout: { ...prev.layout, photoPositionY: Number(e.target.value) },
                    }))
                  }
                />
              </label>
              <ActionButton
                size="sm"
                onClick={() =>
                  change((prev) => ({
                    ...prev,
                    profile: { ...prev.profile, photo: undefined },
                  }))
                }
              >
                {copy.remove}
              </ActionButton>
            </>
          )}
        </div>
      )}
      <ActionButton
        size="sm"
        onClick={() =>
          change((prev) => ({ ...prev, design: getTemplate(prev.template).design }))
        }
      >
        {copy.reset}
      </ActionButton>
    </div>
  );
}

function ReviewPanel({ doc, copy, change, jump, pages }: Common & { pages: number }) {
  const [job, setJob] = useState("");
  const issues = review(doc, pages, copy.reviewIssues);
  const matches = keywords(doc, job);
  return (
    <div className={s.panelStack}>
      <CustomSelect
        label={copy.target}
        layout="stacked"
        value={String(doc.layout.targetPages)}
        options={options(["1", "2", "3", "4", "5", "6"])}
        onChange={(value) =>
          change((prev) => ({
            ...prev,
            layout: { ...prev.layout, targetPages: Number(value) },
          }))
        }
      />
      {issues.length ? (
        <ul className={s.reviewList}>
          {issues.map((issue, index) => (
            <li key={index}>
              {issue.text}
              {(issue.section || issue.profile) && (
                <ActionButton
                  size="sm"
                  variant="ghost"
                  onClick={() => jump(issue.section ?? "profile")}
                >
                  {copy.jump}
                </ActionButton>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p>{copy.noIssues}</p>
      )}
      <TextAreaField
        label={copy.job}
        value={job}
        maxLength={20000}
        rows={5}
        onChange={(e) => setJob(e.target.value)}
        hint={copy.keywordHint}
      />
      {job.trim() && (
        <dl className={s.keywords}>
          <dt>{copy.found}</dt>
          <dd>{matches.found.join(", ") || "–"}</dd>
          <dt>{copy.missing}</dt>
          <dd>{matches.missing.join(", ") || "–"}</dd>
        </dl>
      )}
    </div>
  );
}

export function Sidebar(
  props: Common & { panel: Panel; pages: number; chooseTemplate: (id: string) => void }
) {
  const { doc, copy, change } = props;
  if (props.panel === "sections") return <Sections {...props} />;
  if (props.panel === "design") return <DesignPanel {...props} />;
  if (props.panel === "review") return <ReviewPanel {...props} />;
  return (
    <div className={s.panelStack}>
      {templates.map((template) => (
        <ActionButton
          key={template.id}
          variant="ghost"
          aria-pressed={doc.template === template.id}
          onClick={() => props.chooseTemplate(template.id)}
        >
          {template.name}
        </ActionButton>
      ))}
      <ActionButton
        onClick={() =>
          change((prev) => {
            const { order } = getTemplate(prev.template);
            const rank = (kind: Kind) =>
              order.includes(kind) ? order.indexOf(kind) : order.length;
            return {
              ...prev,
              sections: [...prev.sections].sort((a, b) => rank(a.kind) - rank(b.kind)),
            };
          })
        }
      >
        {copy.applyOrder}
      </ActionButton>
    </div>
  );
}

export function Inspector({ doc, copy, change, selected, onRemove, select }: Common) {
  const sec = doc.sections.find(({ id }) => id === selected);
  if (!sec)
    return (
      <div className={s.panelStack}>
        <p className={s.hint}>{copy.entryManagerHint}</p>
        {doc.sections.map((item) => (
          <ActionButton key={item.id} onClick={() => select(item.id)}>
            {sectionTitle(item, doc.language)} · {item.entries.length}
          </ActionButton>
        ))}
      </div>
    );
  const update = (fn: (current: Section) => Section) =>
    change((prev) => updateSection(prev, sec.id, fn));
  return (
    <div className={s.panelStack}>
      <div className={s.rowBetween}>
        <strong>{sectionTitle(sec, doc.language)}</strong>
        <span>{copy.entryCount.replace("{count}", String(sec.entries.length))}</span>
      </div>
      <p className={s.hint}>{copy.editOnPage}</p>
      <ActionButton
        size="sm"
        onClick={() =>
          update((current) => ({ ...current, entries: [...current.entries, entry()] }))
        }
        disabled={sec.entries.length >= 60}
      >
        <Plus size={15} />
        {copy.addEntry}
      </ActionButton>
      {sec.entries.length > 0 && (
        <ol className={s.entryList} role="list">
          {sec.entries.map((row, index) => {
            const title =
              row.title.trim() || richText(row.body).replace(/\s+/g, " ").trim();
            const metadata = [row.organization.trim(), row.period.trim()]
              .filter(Boolean)
              .join(" · ");
            return (
              <li className={s.entryCard} key={row.id}>
                <div className={s.entryCardHead}>
                  <span className={s.entryIndex} aria-hidden="true">
                    {index + 1}
                  </span>
                  <div className={s.entryCardCopy}>
                    <h3 data-placeholder={!title || undefined}>
                      {title || copy.untitled}
                    </h3>
                    {metadata && <p>{metadata}</p>}
                  </div>
                </div>
                <div className={s.entryCardActions}>
                  <ActionButton
                    size="sm"
                    variant="ghost"
                    iconOnly
                    aria-label={copy.up}
                    disabled={index === 0}
                    onClick={() =>
                      update((current) => ({
                        ...current,
                        entries: move(current.entries, index, index - 1),
                      }))
                    }
                  >
                    <ArrowUp size={14} />
                  </ActionButton>
                  <ActionButton
                    size="sm"
                    variant="ghost"
                    iconOnly
                    aria-label={copy.down}
                    disabled={index === sec.entries.length - 1}
                    onClick={() =>
                      update((current) => ({
                        ...current,
                        entries: move(current.entries, index, index + 1),
                      }))
                    }
                  >
                    <ArrowDown size={14} />
                  </ActionButton>
                  <ActionButton
                    size="sm"
                    variant="ghost"
                    iconOnly
                    aria-label={copy.duplicate}
                    disabled={sec.entries.length >= 60}
                    onClick={() =>
                      update((current) => ({
                        ...current,
                        entries: [
                          ...current.entries.slice(0, index + 1),
                          { ...row, id: crypto.randomUUID() },
                          ...current.entries.slice(index + 1),
                        ],
                      }))
                    }
                  >
                    <Copy size={14} />
                  </ActionButton>
                  <ActionButton
                    size="sm"
                    variant="ghost"
                    iconOnly
                    aria-label={copy.remove}
                    dangerHover
                    onClick={() =>
                      update((current) => ({
                        ...current,
                        entries: current.entries.filter((item) => item.id !== row.id),
                      }))
                    }
                  >
                    <Trash2 size={14} />
                  </ActionButton>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <ActionButton variant="danger" size="sm" onClick={() => onRemove(sec.id)}>
        <Trash2 size={14} />
        {copy.remove}
      </ActionButton>
    </div>
  );
}
