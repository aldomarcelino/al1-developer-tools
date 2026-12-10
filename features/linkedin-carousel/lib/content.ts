import { makeSlide, type Layout, type Slide } from "./project.ts";

export const splitModes = [
  "smart",
  "headings",
  "separators",
  "paragraphs",
  "manual",
] as const;
export type SplitMode = (typeof splitModes)[number];

export function parseContent(input: string, mode: SplitMode): Omit<Slide, "id">[] {
  const lines = input.replace(/\r\n?/g, "\n").split("\n");
  const groups: string[][] = [[]];
  let fence = "";
  for (const line of lines) {
    const marker = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
    if (marker) {
      if (!fence) fence = marker;
      else if (marker.startsWith(fence) && /^\s*(`{3,}|~{3,})\s*$/.test(line)) fence = "";
      groups.at(-1)!.push(line);
      continue;
    }
    const heading = /^#{1,6}\s+\S/.test(line);
    const separator = /^\s*(?:---+|\*\*\*+|___+)\s*$/.test(line);
    const explicit = /^\s*(?:===+|<!--\s*slide\s*-->)\s*$/i.test(line);
    const paragraph = !line.trim();
    if (
      !fence &&
      ((mode === "manual" && explicit) ||
        (mode === "separators" && (separator || explicit)) ||
        (mode === "smart" && (separator || explicit)) ||
        (mode === "paragraphs" && paragraph))
    ) {
      if (groups.at(-1)!.some((part) => part.trim())) groups.push([]);
      continue;
    }
    if (
      !fence &&
      heading &&
      (mode === "smart" || mode === "headings") &&
      groups.at(-1)!.some((part) => part.trim())
    )
      groups.push([]);
    groups.at(-1)!.push(line);
  }
  return groups
    .filter((group) => group.some((line) => line.trim()))
    .map((group, index) => {
      while (group.length && !group[0].trim()) group.shift();
      while (group.length && !group.at(-1)?.trim()) group.pop();
      const title = /^#{1,6}\s+(.*)$/.exec(group[0])?.[1] ?? "";
      if (title) {
        group.shift();
        while (group.length && !group[0].trim()) group.shift();
      }
      const tail = group.join("\n");
      const code = /^\s*(`{3,}|~{3,})([^\n]*)\n([\s\S]*?)\n\1\s*$/.exec(tail);
      const entry =
        code && /^[\w+-]*$/.test(code[2].trim()) && !/^\s*(`{3,}|~{3,})/m.test(code[3])
          ? code
          : null;
      const languageAliases: Record<string, Slide["language"]> = {
        js: "javascript",
        ts: "typescript",
        py: "python",
        sh: "bash",
      };
      let language = entry
        ? (languageAliases[entry[2].trim()] ?? entry[2].trim())
        : "plain";
      if (
        ![
          "javascript",
          "typescript",
          "python",
          "html",
          "css",
          "json",
          "sql",
          "bash",
          "java",
          "go",
        ].includes(language)
      )
        language = "plain";
      const layout: Layout = entry ? "code" : index === 0 && title ? "cover" : "text";
      const { id: _, ...slide } = makeSlide(layout, {
        title,
        body: entry ? "" : tail,
        code: entry?.[3] ?? "",
        language: language as Slide["language"],
      });
      return slide;
    });
}

export function countWords(value: string) {
  return [
    ...new Intl.Segmenter(undefined, { granularity: "word" }).segment(value),
  ].filter(({ isWordLike }) => isWordLike).length;
}

export function readingStats(slides: Slide[]) {
  const value = slides
    .flatMap(({ title, subtitle, body, emphasis, cta, code }) => [
      title,
      subtitle,
      body,
      emphasis,
      cta,
      code,
    ])
    .filter(Boolean)
    .join("\n");
  const words = countWords(value);
  return {
    words,
    characters: [...value].length,
    minutes: words ? Math.ceil(words / 200) : 0,
  };
}
