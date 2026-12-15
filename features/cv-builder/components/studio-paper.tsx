"use client";

import {
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { BRAND_COLORS } from "@/lib/brand-colors";
import {
  cleanRich,
  escapeHtml,
  hasEntry,
  paperSize,
  periodLabel,
  safeLink,
  sectionTitle,
  simple,
  type Entry,
  type Section,
  type Studio,
} from "../lib/studio";
import { paginate, splitPrintedBlock } from "../lib/pagination";
import { getTemplate } from "../lib/templates";

export const paperCss = `
.cv-page{box-sizing:border-box;width:var(--cv-width);min-height:var(--cv-height);padding:var(--cv-margin);background:var(--cv-white);color:var(--cv-ink);font:var(--cv-size)/var(--cv-leading) var(--cv-font);overflow-wrap:anywhere;position:relative;text-align:start}
.cv-page *{box-sizing:border-box}
.cv-page h1,.cv-page h2,.cv-page h3,.cv-page p{margin:0}
.cv-page h1{font-size:2.45em;line-height:1.08;letter-spacing:-.045em;font-weight:var(--cv-weight)}
.cv-page h2{font-size:var(--cv-heading);font-weight:var(--cv-weight);text-transform:var(--cv-case);color:var(--cv-accent);line-height:1.2;padding-bottom:4px;border-bottom:var(--cv-divider)}
.cv-page h3{font-size:1.04em;font-weight:700}
.cv-page a{color:inherit;text-decoration:underline}
.cv-page ul,.cv-page ol{margin:0;padding-inline-start:1.45em;list-style:revert}
.cv-page li{display:list-item}
.cv-page .cv-body :is(div,p,ul,ol){margin-bottom:var(--cv-paragraph)}
.cv-page .cv-body :is(ul,ol) :is(ul,ol){margin-bottom:0}
.cv-page .cv-block{margin-bottom:var(--cv-paragraph)}
.cv-page .cv-section-title{padding-top:var(--cv-spacing)}
.cv-page .cv-header{display:flow-root;padding-bottom:8px;text-align:var(--cv-align)}
.cv-page .cv-headline{font-size:1.15em;font-weight:600;margin-top:5px}
.cv-page .cv-contact{display:flex;flex-wrap:wrap;gap:2px 12px;margin-top:6px;color:var(--cv-muted);font-size:.91em;justify-content:var(--cv-justify)}
.cv-page .cv-contact[data-stacked]{flex-direction:column}
.cv-page .cv-meta{color:var(--cv-muted);font-size:.91em;display:flex;flex-wrap:wrap;gap:1px 8px}
.cv-page .cv-columns{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--cv-gap);align-items:start}
.cv-page[data-columns="2"] .cv-columns{grid-template-columns:minmax(0,1fr) minmax(0,.44fr)}
.cv-page[data-columns="2"] .cv-columns[data-side-first]{grid-template-columns:minmax(0,.44fr) minmax(0,1fr)}
.cv-page[data-columns="2"] .cv-columns[data-side-first] .cv-column-side{order:-1}
.cv-page .cv-column-side{padding-inline-start:12px;border-inline-start:1px solid var(--cv-rule)}
.cv-page .cv-columns[data-side-first] .cv-column-side{padding-inline:0 12px;border-inline:0 1px solid var(--cv-rule)}
.cv-page[data-header="line"] .cv-header{border-bottom:2px solid var(--cv-ink)}
.cv-page[data-header="center"] .cv-header{border-bottom:1px solid var(--cv-ink);padding-bottom:14px}
.cv-page[data-header="rule"] .cv-header{border-block:3px double var(--cv-ink);padding-block:12px}
.cv-page[data-header="split"] .cv-header{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,.55fr);gap:10px;text-align:start;border-bottom:1px solid var(--cv-rule)}
.cv-page[data-header="split"] .cv-contact{justify-content:flex-start}
.cv-page[data-header="band"] .cv-header{background:var(--cv-wash);padding:14px 16px}
.cv-page[data-header="frame"] .cv-header{border:2px solid var(--cv-ink);padding:16px}
.cv-page .cv-photo{width:76px;height:94px;object-fit:cover;object-position:var(--cv-photo,50% 50%);float:right;margin:0 0 10px 12px}
.cv-page[data-header="split"] .cv-photo{grid-row:span 2}
.cv-page[data-template="executive"] .cv-headline{font-size:1.34em}
.cv-page[data-template="minimal"] h1{font-size:1.9em}
.cv-page[data-template="developer"] .cv-meta{font-size:.97em}
.cv-page[data-template="academic"] h2{letter-spacing:.09em}
.cv-page [data-cv-editor]{display:block;min-width:1ch;min-height:1.25em;outline:1px solid transparent;outline-offset:3px;cursor:text}
.cv-page [data-cv-editor]:hover,.cv-page [data-cv-editor]:focus{outline-color:var(--cv-ink)}
.cv-page [data-cv-editor]:empty:before{content:attr(data-placeholder);color:var(--cv-muted);opacity:.7;pointer-events:none}
.cv-page [data-cv-selected]{outline:1px dashed var(--cv-rule);outline-offset:3px}
.cv-page [data-cv-editor][data-single]{white-space:pre-wrap}
`;

type Block = {
  id: string;
  section?: Section;
  entry?: Entry;
  variant: "header" | "heading" | "entry" | "rich";
  rich?: string;
  last?: boolean;
};
type Page = { main: Block[]; side: Block[] };
export type StudioEdit = {
  profile?: keyof Studio["profile"];
  section?: string;
  entry?: string;
  field?: keyof Entry | "heading";
  part?: number;
};
type Props = {
  doc: Studio;
  editable?: boolean;
  selected?: string;
  onSelect?: (id: string) => void;
  onEdit?: (field: StudioEdit, value: string) => void;
  onPages?: (count: number) => void;
  thumbnail?: boolean;
  measure?: boolean;
  onOverflow?: (overflow: boolean) => void;
  onFocusField?: (node: HTMLElement | null, rich: boolean, field: StudioEdit) => void;
};

export function paperStyles(doc: Studio): CSSProperties {
  const d = doc.design,
    p = paperSize(d.paper);
  return {
    "--cv-width": p.width + "px",
    "--cv-height": p.height + "px",
    "--cv-margin": d.margin + "px",
    "--cv-size": d.size + "px",
    "--cv-leading": d.leading,
    "--cv-font":
      d.font === "serif"
        ? "Georgia, 'Times New Roman', serif"
        : d.font === "mono"
          ? "'Courier New', monospace"
          : "Arial, sans-serif",
    "--cv-heading": d.heading + "px",
    "--cv-weight": d.weight,
    "--cv-case": d.headingStyle === "uppercase" ? "uppercase" : "none",
    "--cv-wash": `color-mix(in srgb, ${BRAND_COLORS.ink} 6%, ${BRAND_COLORS.surface})`,
    "--cv-rule": BRAND_COLORS.mutedDark,
    "--cv-white": BRAND_COLORS.surface,
    "--cv-ink": BRAND_COLORS.ink,
    "--cv-muted": BRAND_COLORS.muted,
    "--cv-accent": d.accent === "muted" ? BRAND_COLORS.muted : BRAND_COLORS.ink,
    "--cv-divider": d.divider ? `1px solid ${BRAND_COLORS.mutedDark}` : "0",
    "--cv-align": d.align,
    "--cv-justify": d.align === "center" ? "center" : "flex-start",
    "--cv-gap": "24px",
    "--cv-paragraph": d.paragraph + "px",
    "--cv-spacing": d.spacing + "px",
    "--cv-photo": `${doc.layout.photoPosition ?? 50}% ${doc.layout.photoPositionY ?? 50}%`,
  } as CSSProperties;
}

export function richParts(value: string) {
  if (!value || typeof DOMParser === "undefined") return [value];
  const doc = new DOMParser().parseFromString(value, "text/html");
  return Array.from(doc.body.childNodes, (node) =>
    node.nodeType === 1
      ? (node as Element).outerHTML
      : (node.textContent?.replace(/&/g, "&amp;").replace(/</g, "&lt;") ?? "")
  );
}

function blocksFor(doc: Studio, editable: boolean): Page {
  const template = getTemplate(doc.template);
  const columns: Page = { main: [], side: [] };
  for (const sec of doc.sections) {
    if (sec.hidden) continue;
    const items = sec.entries.filter((row) => editable || hasEntry(row));
    if (!items.length) continue;
    const side =
      template.columns === 2 &&
      (sec.column ?? (template.side.includes(sec.kind) ? "side" : "main")) === "side";
    const list = side ? columns.side : columns.main;
    list.push({ id: sec.id, section: sec, variant: "heading" });
    for (const row of items) {
      if (!simple.has(sec.kind))
        list.push({
          id: `${sec.id}/${row.id}`,
          section: sec,
          entry: row,
          variant: "entry",
        });
      if (row.body || editable) {
        const parts = richParts(row.body);
        parts.forEach((rich, index) =>
          list.push({
            id: `${sec.id}/${row.id}/${index}`,
            section: sec,
            entry: row,
            variant: "rich",
            rich,
            last: index === parts.length - 1,
          })
        );
      }
    }
  }
  return columns;
}

export function readEditorField(target: HTMLElement, rich: boolean, field: StudioEdit) {
  return rich
    ? cleanRich(target.innerHTML)
    : (target.textContent ?? "")
        .replace(/[\r\n]+/g, " ")
        .slice(
          0,
          field.field === "period" || field.field === "heading"
            ? 120
            : field.profile === "website"
              ? 2000
              : 400
        );
}

function Field({
  html,
  rich = false,
  placeholder,
  field,
  props,
}: {
  html: string;
  rich?: boolean;
  placeholder: string;
  field: StudioEdit;
  props: Props;
}) {
  const element = useRef<HTMLElement>(null);
  const composing = useRef(false);
  const before = useRef("");
  const id = useId();
  useLayoutEffect(() => {
    if (element.current && document.activeElement !== element.current) {
      if (rich && element.current.innerHTML !== html) element.current.innerHTML = html;
      else if (!rich && element.current.textContent !== html)
        element.current.textContent = html;
    }
  }, [html, rich]);
  const Element = rich ? "div" : "span";
  if (props.measure && props.editable)
    return (
      <Element
        className={rich ? "cv-body" : undefined}
        data-cv-editor=""
        data-placeholder={placeholder}
        dangerouslySetInnerHTML={{ __html: rich ? html : escapeHtml(html) }}
      />
    );
  if (!props.editable)
    return rich ? (
      <div className="cv-body" dangerouslySetInnerHTML={{ __html: html }} />
    ) : (
      html
    );
  const commit = (target: HTMLElement) => {
    const value = readEditorField(target, rich, field);
    if (value !== before.current) props.onEdit?.(field, value);
    before.current = value;
  };
  return (
    <Element
      ref={(node) => {
        element.current = node;
      }}
      id={id}
      className={rich ? "cv-body" : undefined}
      contentEditable={rich ? true : "plaintext-only"}
      suppressContentEditableWarning
      role="textbox"
      aria-label={placeholder}
      aria-multiline={rich}
      spellCheck
      data-cv-editor=""
      data-placeholder={placeholder}
      data-single={rich ? undefined : ""}
      onFocus={(e) => {
        before.current = html;
        if (field.section) props.onSelect?.(field.section);
        props.onFocusField?.(e.currentTarget, rich, field);
      }}
      onBlur={(e) => {
        if (!composing.current) commit(e.currentTarget);
        props.onFocusField?.(null, false, field);
      }}
      onCompositionStart={(event) => {
        composing.current = true;
        event.currentTarget.dataset.cvComposing = "true";
      }}
      onCompositionEnd={(e) => {
        composing.current = false;
        delete e.currentTarget.dataset.cvComposing;
        if (document.activeElement !== e.currentTarget) commit(e.currentTarget);
      }}
      onKeyDown={(e) => {
        if (composing.current || e.nativeEvent.isComposing) return;
        if (!rich && e.key === "Enter") {
          e.preventDefault();
          e.currentTarget.blur();
        }
      }}
      onPaste={(e) => {
        e.preventDefault();
        const html = rich ? cleanRich(e.clipboardData.getData("text/html")) : "";
        if (html) document.execCommand("insertHTML", false, html);
        else
          document.execCommand(
            "insertText",
            false,
            rich
              ? e.clipboardData.getData("text/plain")
              : e.clipboardData.getData("text/plain").replace(/[\r\n]+/g, " ")
          );
      }}
    />
  );
}
const words = {
  en: {
    name: "Full name",
    headline: "Professional headline",
    email: "Email",
    phone: "Phone",
    location: "Location",
    website: "Website",
    heading: "Section heading",
    title: "Entry title",
    organization: "Organization",
    period: "Dates",
    body: "Write here",
  },
  id: {
    name: "Nama lengkap",
    headline: "Judul profesional",
    email: "Email",
    phone: "Telepon",
    location: "Lokasi",
    website: "Situs web",
    heading: "Judul bagian",
    title: "Judul entri",
    organization: "Organisasi",
    period: "Periode",
    body: "Tulis di sini",
  },
};

function Header({ props }: { props: Props }) {
  const { doc, editable } = props;
  const copy = words[doc.language];
  const template = getTemplate(doc.template);
  return (
    <header className="cv-header">
      <div>
        {template.photo && doc.profile.photo && (
          // A browser-local data URL keeps the printable image independent of Next.js.
          // eslint-disable-next-line @next/next/no-img-element
          <img className="cv-photo" alt="" src={doc.profile.photo} />
        )}
        <h1>
          <Field
            html={doc.profile.name}
            placeholder={copy.name}
            field={{ profile: "name" }}
            props={props}
          />
        </h1>
        {(editable || doc.profile.headline) && (
          <div className="cv-headline">
            <Field
              html={doc.profile.headline}
              placeholder={copy.headline}
              field={{ profile: "headline" }}
              props={props}
            />
          </div>
        )}
      </div>
      <div
        className="cv-contact"
        data-stacked={doc.design.contacts === "stacked" ? true : undefined}
      >
        {(["email", "phone", "location", "website"] as const).map((key) => {
          const value = doc.profile[key];
          if (!editable && !value) return null;
          const websiteLabel =
            key === "website" ? doc.profile.websiteLabel?.trim() : undefined;
          const href =
            key === "email" && value.includes("@")
              ? `mailto:${value}`
              : key === "website" && /^https?:\/\//i.test(value)
                ? safeLink(value)
                : "";
          return (
            <div key={key}>
              {!editable && href ? (
                <a href={href}>{websiteLabel || value}</a>
              ) : (
                <Field
                  html={websiteLabel || value}
                  placeholder={copy[key]}
                  field={{ profile: websiteLabel ? "websiteLabel" : key }}
                  props={props}
                />
              )}
            </div>
          );
        })}
      </div>
    </header>
  );
}

function BlockView({ block, props }: { block: Block; props: Props }) {
  const { section, entry, variant } = block;
  if (!section) return null;
  const copy = words[props.doc.language];
  const selected = props.editable && section.id === props.selected;
  let child: ReactNode;
  if (variant === "heading")
    child = (
      <h2>
        <Field
          html={sectionTitle(section, props.doc.language)}
          placeholder={copy.heading}
          props={props}
          field={{ section: section.id, field: "heading" }}
        />
      </h2>
    );
  else if (variant === "entry" && entry)
    child = (
      <>
        {(entry.title || props.editable) && (
          <h3>
            <Field
              html={entry.title}
              placeholder={copy.title}
              props={props}
              field={{ section: section.id, entry: entry.id, field: "title" }}
            />
          </h3>
        )}
        <div className="cv-meta">
          {(entry.organization || props.editable) && (
            <Field
              html={entry.organization}
              placeholder={copy.organization}
              props={props}
              field={{ section: section.id, entry: entry.id, field: "organization" }}
            />
          )}
          {(entry.period || props.editable) && (
            <Field
              html={
                props.editable
                  ? entry.period
                  : periodLabel(entry.period, props.doc.design, props.doc.language)
              }
              placeholder={copy.period}
              props={props}
              field={{ section: section.id, entry: entry.id, field: "period" }}
            />
          )}
        </div>
      </>
    );
  else if (entry)
    child = (
      <Field
        html={block.rich ?? ""}
        rich
        placeholder={copy.body}
        props={props}
        field={{
          section: section.id,
          entry: entry.id,
          field: "body",
          part: Number(block.id.split("/").at(-1)),
        }}
      />
    );
  return (
    <div
      className={`cv-block ${variant === "heading" ? "cv-section-title" : ""}`}
      style={
        section.presentation && {
          fontSize: section.presentation.size,
          lineHeight: section.presentation.leading,
          textAlign: section.presentation.align,
        }
      }
      data-cv-section={section.id}
      data-cv-selected={selected || undefined}
      onClick={() => props.editable && props.onSelect?.(section.id)}
    >
      {child}
    </div>
  );
}

function Paper({ page, props, first }: { page: Page; props: Props; first: boolean }) {
  const template = getTemplate(props.doc.template);
  return (
    <article
      className="cv-page"
      style={paperStyles(props.doc)}
      data-header={template.header}
      data-columns={template.columns}
      data-template={template.id}
      lang={props.doc.language}
    >
      {first && (
        <div data-cv-header="">
          <Header props={props} />
        </div>
      )}
      <div
        className="cv-columns"
        data-side-first={props.doc.layout.sideFirst || undefined}
      >
        <div className="cv-column">
          {page.main.map((block) => (
            <BlockView key={block.id} block={block} props={props} />
          ))}
        </div>
        {template.columns === 2 && (
          <div className="cv-column cv-column-side">
            {page.side.map((block) => (
              <BlockView key={block.id} block={block} props={props} />
            ))}
          </div>
        )}
      </div>
    </article>
  );
}

export function StudioPaper(props: Props) {
  const measurement = useRef<HTMLDivElement>(null);
  const [breaks, setBreaks] = useState<{ main: number[]; side: number[] }>({
    main: [],
    side: [],
  });
  const { doc, editable, onOverflow } = props;
  const [split, setSplit] = useState<{ doc: Studio; blocks: Record<string, string[]> }>();
  const raw = useMemo(() => blocksFor(doc, Boolean(editable)), [doc, editable]);
  const splits = split?.doc === doc && !editable ? split.blocks : undefined;
  const columns = useMemo(() => {
    if (!splits) return raw;
    const expand = (items: Block[]) =>
      items.flatMap(
        (block) =>
          splits[block.id]?.map((rich, index) => ({
            ...block,
            id: `${block.id}-print-${index}`,
            rich,
          })) ?? [block]
      );
    return { main: expand(raw.main), side: expand(raw.side) };
  }, [raw, splits]);
  const { height } = paperSize(props.doc.design.paper);
  useLayoutEffect(() => {
    const root = measurement.current;
    if (!root) return;
    const measure = () => {
      const header =
        root.querySelector("[data-cv-header]")?.getBoundingClientRect().height ?? 0;
      const capacity = height - props.doc.design.margin * 2;
      if (!editable && !splits) {
        const fragments: Record<string, string[]> = {};
        for (const [selector, list] of [
          [".cv-column:first-child", columns.main],
          [".cv-column-side", columns.side],
        ] as const) {
          const elements = root.querySelectorAll<HTMLElement>(`${selector} > .cv-block`);
          list.forEach((block, index) => {
            const element = elements[index];
            if (
              block.variant !== "rich" ||
              !element ||
              element.getBoundingClientRect().height + doc.design.paragraph <= capacity
            )
              return;
            const chunks = splitPrintedBlock(element, capacity, doc.design.paragraph);
            if (chunks.length) fragments[block.id] = chunks;
          });
        }
        if (Object.keys(fragments).length) {
          setSplit({ doc, blocks: fragments });
          return;
        }
      }
      const breakdown = (selector: string, list: Block[]) => {
        const sizes = Array.from(
          root.querySelectorAll(`${selector} > .cv-block`),
          (el) => el.getBoundingClientRect().height + props.doc.design.paragraph
        );
        return paginate(
          list,
          sizes,
          capacity,
          header,
          (block) => block.variant === "heading" || block.variant === "entry"
        ).map((page) => page.length);
      };
      const next = {
        main: breakdown(".cv-column:first-child", columns.main),
        side: breakdown(".cv-column-side", columns.side),
      };
      onOverflow?.(
        [...root.querySelectorAll(".cv-block")].some(
          (item) => item.getBoundingClientRect().height > capacity
        )
      );
      setBreaks((previous) =>
        JSON.stringify(previous) === JSON.stringify(next) ? previous : next
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    root
      .querySelectorAll(".cv-column, [data-cv-header]")
      .forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [
    columns.main,
    columns.side,
    height,
    props.doc.design.margin,
    props.doc.design.paragraph,
    onOverflow,
    doc,
    editable,
    splits,
  ]);
  const count = Math.max(1, breaks.main.length, breaks.side.length);
  const onPages = props.onPages;
  useLayoutEffect(() => onPages?.(count), [count, onPages]);
  if (props.thumbnail)
    return <Paper page={columns} props={{ ...props, editable: false }} first />;
  function pageBlocks(list: Block[], lengths: number[], index: number) {
    const start = lengths.slice(0, index).reduce((total, length) => total + length, 0);
    return lengths.length
      ? list.slice(start, start + (lengths[index] ?? 0))
      : index === 0
        ? list
        : [];
  }
  const pages = Array.from({ length: count }, (_, index) => ({
    main: pageBlocks(columns.main, breaks.main, index),
    side: pageBlocks(columns.side, breaks.side, index),
  }));
  return (
    <>
      <div ref={measurement} aria-hidden="true" inert className="cv-measure">
        <Paper page={columns} props={{ doc, editable, measure: true }} first />
      </div>
      {pages.map((page, index) => (
        <div key={index} data-cv-page={index + 1}>
          <Paper page={page} props={props} first={index === 0} />
        </div>
      ))}
    </>
  );
}
