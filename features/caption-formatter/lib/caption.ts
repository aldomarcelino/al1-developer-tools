const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });
const tagPattern = /^#[\p{L}\p{M}\p{N}_]+$/u;

export function formatCaption(draft: string, tags: string) {
  const body = draft
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .trim()
    .replace(/\n{3,}/g, "\n\n");

  const seen = new Set(
    Array.from(
      body.matchAll(/(^|[^\p{L}\p{M}\p{N}_#])(#[\p{L}\p{M}\p{N}_]+)/gu),
      ([, , tag]) => tag.normalize("NFC").toLowerCase()
    )
  );
  const hashtags: string[] = [];
  let invalidTags = false;

  for (const value of tags
    .trim()
    .split(/[\s,]+/)
    .filter(Boolean)) {
    const tag = value.startsWith("#") ? value : `#${value}`;
    if (!tagPattern.test(tag)) {
      invalidTags = true;
      continue;
    }
    const key = tag.normalize("NFC").toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    hashtags.push(tag);
  }

  const text = [body, hashtags.join(" ")].filter(Boolean).join("\n\n");
  let characters = 0;
  for (const segment of graphemes.segment(text)) {
    if (segment.segment) characters++;
  }
  return { text, characters, hashtagCount: seen.size, invalidTags };
}
