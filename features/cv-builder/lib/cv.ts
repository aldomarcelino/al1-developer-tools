export const cvSections = ["summary", "experience", "education", "skills"] as const;
export type CvSection = (typeof cvSections)[number];
export type CvDraft = Record<"name" | "contact" | CvSection, string>;

export function cvLines(value: string) {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export async function createCvDocx(draft: CvDraft, headings: Record<CvSection, string>) {
  const { Document, HeadingLevel, Packer, Paragraph } = await import("docx");
  const name = draft.name.trim();
  const contact = draft.contact.trim();
  const children = [
    new Paragraph({ text: name, heading: HeadingLevel.TITLE }),
    ...(contact ? [new Paragraph({ text: contact })] : []),
  ];
  for (const section of cvSections) {
    const lines = cvLines(draft[section]);
    if (!lines.length) continue;
    children.push(
      new Paragraph({
        text: headings[section],
        heading: HeadingLevel.HEADING_1,
        keepNext: true,
      })
    );
    for (const line of lines) {
      children.push(new Paragraph({ text: line, spacing: { after: 80 } }));
    }
  }
  const document = new Document({
    title: name,
    styles: { default: { document: { run: { font: "Arial", size: 22 } } } },
    sections: [
      {
        properties: { page: { size: { width: 11906, height: 16838 } } },
        children,
      },
    ],
  });
  return Packer.toBlob(document);
}
