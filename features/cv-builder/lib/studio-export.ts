import { BRAND_COLORS } from "@/lib/brand-colors";
import { hasEntry, periodLabel, safeLink, sectionTitle, type Studio } from "./studio";

export async function wordExport(doc: Studio) {
  const {
    Document,
    Paragraph,
    TextRun,
    ExternalHyperlink,
    HeadingLevel,
    Packer,
    AlignmentType,
  } = await import("docx");
  type Run = InstanceType<typeof TextRun> | InstanceType<typeof ExternalHyperlink>;
  type Marks = { bold?: boolean; italics?: boolean; underline?: {} };
  const runs = (node: Node, marks: Marks = {}): Run[] => {
    if (node.nodeType === 3)
      return [new TextRun({ text: node.textContent ?? "", ...marks })];
    if (!(node instanceof HTMLElement)) return [];
    const tag = node.tagName.toLowerCase();
    if (tag === "br") return [new TextRun({ break: 1 })];
    const next = {
      ...marks,
      ...(["strong", "b"].includes(tag) && { bold: true }),
      ...(["i", "em"].includes(tag) && { italics: true }),
      ...(tag === "u" && { underline: {} }),
    };
    if (tag === "a") {
      const href = safeLink(node.getAttribute("href") ?? "");
      if (href)
        return [
          new ExternalHyperlink({
            link: href,
            children: [
              new TextRun({ text: node.textContent ?? "", style: "Hyperlink", ...next }),
            ],
          }),
        ];
    }
    return Array.from(node.childNodes).flatMap((child) => runs(child, next));
  };
  const paragraph = (node: Node) =>
    new Paragraph({
      children: runs(node),
      spacing: { after: doc.design.paragraph * 15 },
    });
  const content = [
    new Paragraph({
      text: doc.profile.name,
      heading: HeadingLevel.TITLE,
      alignment:
        doc.design.align === "center" ? AlignmentType.CENTER : AlignmentType.LEFT,
    }),
    ...(doc.profile.headline ? [new Paragraph({ text: doc.profile.headline })] : []),
  ];
  const { email, phone, location, website, websiteLabel } = doc.profile;
  const contacts = [
    { value: email, href: email.includes("@") ? safeLink(`mailto:${email}`) : "" },
    { value: phone, href: "" },
    { value: location, href: "" },
    { value: website ? websiteLabel || website : "", href: safeLink(website) },
  ].filter(({ value }) => value);
  if (contacts.length) {
    content.push(
      new Paragraph({
        children: contacts.flatMap(({ value, href }, index): Run[] => {
          const run = href
            ? new ExternalHyperlink({
                link: href,
                children: [new TextRun({ text: value, style: "Hyperlink" })],
              })
            : new TextRun(value);
          return index ? [new TextRun(" · "), run] : [run];
        }),
      })
    );
  }
  for (const section of doc.sections) {
    const rows = section.entries.filter(hasEntry);
    if (section.hidden || !rows.length) continue;
    content.push(
      new Paragraph({
        text: sectionTitle(section, doc.language),
        heading: HeadingLevel.HEADING_1,
        keepNext: true,
        spacing: { before: doc.design.spacing * 15, after: 80 },
      })
    );
    for (const row of rows) {
      if (row.title)
        content.push(
          new Paragraph({
            text: row.title,
            heading: HeadingLevel.HEADING_2,
            keepNext: Boolean(row.organization || row.period || row.body),
          })
        );
      const meta = [row.organization, periodLabel(row.period, doc.design, doc.language)]
        .filter(Boolean)
        .join(" · ");
      if (meta) content.push(new Paragraph({ text: meta, keepNext: Boolean(row.body) }));
      const parser = new DOMParser().parseFromString(row.body, "text/html");
      for (const block of parser.body.childNodes) {
        if (block instanceof HTMLElement && ["UL", "OL"].includes(block.tagName)) {
          for (const child of block.children)
            content.push(
              new Paragraph({
                children: runs(child),
                ...(block.tagName === "UL"
                  ? { bullet: { level: 0 } }
                  : { numbering: { reference: "cv-numbering", level: 0 } }),
              })
            );
        } else content.push(paragraph(block));
      }
    }
  }
  const font =
    doc.design.font === "serif"
      ? "Georgia"
      : doc.design.font === "mono"
        ? "Courier New"
        : "Arial";
  const color = BRAND_COLORS.ink.slice(1).toUpperCase();
  const margin = doc.design.margin * 15;
  return Packer.toBlob(
    new Document({
      title: doc.title,
      numbering: {
        config: [
          {
            reference: "cv-numbering",
            levels: [
              { level: 0, format: "decimal", text: "%1.", alignment: AlignmentType.LEFT },
            ],
          },
        ],
      },
      styles: {
        default: {
          document: {
            run: { font, color, size: Math.round(doc.design.size * 1.5) },
            paragraph: { spacing: { line: Math.round(doc.design.leading * 240) } },
          },
          title: {
            run: { font, color, bold: true, size: Math.round(doc.design.size * 3.5) },
          },
          heading1: {
            run: {
              font,
              color,
              bold: doc.design.weight >= 600,
              size: Math.round(doc.design.heading * 1.5),
            },
          },
          heading2: {
            run: { font, color, bold: true, size: Math.round(doc.design.size * 1.5) },
          },
        },
      },
      sections: [
        {
          properties: {
            page: {
              size:
                doc.design.paper === "a4"
                  ? { width: 11906, height: 16838 }
                  : { width: 12240, height: 15840 },
              margin: { top: margin, bottom: margin, left: margin, right: margin },
            },
          },
          children: content,
        },
      ],
    })
  );
}
