export interface ExportTextEntry {
  name: string;
  text: string;
}

export function sanitizeExportFilename(
  originalName: string,
  ext: "txt" | "docx"
): string {
  const withoutExt = originalName.replace(/\.[a-z0-9]+$/i, "").trim();
  const safe = withoutExt.replace(/[<>:"/\\|?*\x00-\x1f]/g, "_").slice(0, 80);
  return `${safe || "extracted-text"}.${ext}`;
}

export function buildCombinedText(entries: readonly ExportTextEntry[]): string {
  const nonEmpty = entries.filter((entry) => entry.text.trim().length > 0);
  if (nonEmpty.length === 0) return "";
  if (nonEmpty.length === 1) return nonEmpty[0].text;
  return nonEmpty
    .map((entry) => `--- ${entry.name} ---\n\n${entry.text.trim()}`)
    .join("\n\n\n");
}

export function createTxtBlob(text: string): Blob {
  return new Blob([text], { type: "text/plain;charset=utf-8" });
}

/**
 * Generates an editable .docx Blob while preserving line breaks and paragraph spacing.
 * Lazily imports `docx` so it stays out of the initial route bundle.
 */
export async function createDocxBlob(
  entries: readonly ExportTextEntry[],
  includeHeaders: boolean
): Promise<Blob> {
  const { Document, HeadingLevel, Packer, Paragraph, TextRun } = await import("docx");
  const children: InstanceType<typeof Paragraph>[] = [];

  const nonEmpty = entries.filter((entry) => entry.text.trim().length > 0);
  const effectiveEntries = nonEmpty.length ? nonEmpty : [{ name: "", text: "" }];

  effectiveEntries.forEach((entry, entryIndex) => {
    if (includeHeaders && entry.name) {
      children.push(
        new Paragraph({
          text: entry.name,
          heading: HeadingLevel.HEADING_2,
          pageBreakBefore: entryIndex > 0,
          spacing: { before: entryIndex === 0 ? 0 : 120, after: 140 },
        })
      );
    }

    const blocks = entry.text
      .replace(/\r\n?/g, "\n")
      .split(/\n{2,}/)
      .map((block) => block.trimEnd());

    if (blocks.length === 0 || (blocks.length === 1 && !blocks[0].trim())) {
      children.push(
        new Paragraph({
          children: [new TextRun("")],
          pageBreakBefore: !includeHeaders && entryIndex > 0,
        })
      );
      return;
    }

    blocks.forEach((block, blockIndex) => {
      const lines = block.split("\n");
      const runs = lines.flatMap((line, lineIndex) => {
        const run = new TextRun({ text: line });
        return lineIndex === 0 ? [run] : [new TextRun({ break: 1 }), run];
      });
      children.push(
        new Paragraph({
          pageBreakBefore: !includeHeaders && entryIndex > 0 && blockIndex === 0,
          children: runs,
          spacing: { after: 140, line: 276 },
        })
      );
    });
  });

  const doc = new Document({
    sections: [
      {
        properties: {},
        children,
      },
    ],
  });

  return Packer.toBlob(doc);
}
