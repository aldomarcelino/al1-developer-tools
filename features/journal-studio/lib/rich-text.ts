import {
  isSafeImageSrc,
  isSafeLinkHref,
  plainTextToRichDocument,
  richTextToPlainText,
  validateRichDocument,
  type NoteRichDocument,
  type NoteRichNode,
} from "../../../lib/notes/note-rich-text.ts";
import type { TemplateQuestion } from "../types/index.ts";

export function emptyRichDocument(): NoteRichDocument {
  return { type: "doc", content: [{ type: "paragraph" }] };
}

export function safeValidateRichDocument(value: unknown): NoteRichDocument {
  try {
    return validateRichDocument(value);
  } catch {
    if (typeof value === "string") {
      return plainTextToRichDocument(value);
    }
    return emptyRichDocument();
  }
}

export function extractPlainText(doc: NoteRichDocument): string {
  return richTextToPlainText(doc)
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function countWordsAndChars(plainText: string): {
  wordCount: number;
  charCount: number;
} {
  const normalized = plainText.trim();
  if (!normalized) return { wordCount: 0, charCount: 0 };
  const words = normalized.split(/\s+/).filter(Boolean);
  return {
    wordCount: words.length,
    charCount: normalized.length,
  };
}

export function buildExcerpt(plainText: string, maxLength = 155): string {
  const compact = plainText.replace(/\s+/g, " ").trim();
  if (!compact) return "";
  if (compact.length <= maxLength) return compact;
  return `${compact.slice(0, maxLength - 1).trimEnd()}…`;
}

export function templateQuestionsToRichDocument(
  questions: readonly TemplateQuestion[]
): NoteRichDocument {
  if (!questions.length) {
    return emptyRichDocument();
  }
  const content: NoteRichNode[] = [];
  for (const question of questions) {
    const promptText = question.prompt.trim();
    if (!promptText) continue;
    content.push({
      type: "heading",
      attrs: { level: 2 },
      content: [{ type: "text", text: promptText }],
    });
    content.push({ type: "paragraph" });
  }
  if (!content.length) return emptyRichDocument();
  return { type: "doc", content };
}

export function promptToRichDocument(promptText: string): NoteRichDocument {
  const clean = promptText.trim();
  if (!clean) return emptyRichDocument();
  return {
    type: "doc",
    content: [
      {
        type: "blockquote",
        content: [
          {
            type: "paragraph",
            content: [{ type: "text", text: clean }],
          },
        ],
      },
      { type: "paragraph" },
    ],
  };
}

export function appendSectionToRichDocument(
  doc: NoteRichDocument,
  heading: string,
  bullets: readonly string[]
): NoteRichDocument {
  const baseNodes = Array.isArray(doc.content) ? [...doc.content] : [];
  const nextNodes: NoteRichNode[] = [...baseNodes];

  if (heading.trim()) {
    nextNodes.push({
      type: "heading",
      attrs: { level: 3 },
      content: [{ type: "text", text: heading.trim() }],
    });
  }

  const cleanBullets = bullets.map((item) => item.trim()).filter(Boolean);
  if (cleanBullets.length > 0) {
    nextNodes.push({
      type: "bulletList",
      content: cleanBullets.map((item) => ({
        type: "listItem",
        content: [
          {
            type: "paragraph",
            content: [{ type: "text", text: item }],
          },
        ],
      })),
    });
  }

  nextNodes.push({ type: "paragraph" });
  return safeValidateRichDocument({ type: "doc", content: nextNodes });
}

const ALLOWED_HTML_TAGS = new Set([
  "p",
  "br",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "del",
  "code",
  "pre",
  "blockquote",
  "h1",
  "h2",
  "h3",
  "ul",
  "ol",
  "li",
  "hr",
  "a",
  "img",
]);

/**
 * Sanitizes untrusted HTML using the native Sanitizer API (`Document.parseHTML`)
 * when available, falling back to an inert DOMParser allowlist walk that strips
 * scripts, event handlers, iframes, styles, and unsafe URL protocols.
 */
export function sanitizeHtmlFragment(rawHtml: string): string {
  if (!rawHtml || typeof rawHtml !== "string") return "";

  if (typeof Document !== "undefined" && "parseHTML" in Document) {
    const parseHtml = (
      Document as unknown as {
        parseHTML: (
          input: string,
          options?: {
            sanitizer?: {
              elements?: string[];
              attributes?: string[];
            };
          }
        ) => Document;
      }
    ).parseHTML;

    try {
      const doc = parseHtml(rawHtml, {
        sanitizer: {
          elements: ["html", "body", ...ALLOWED_HTML_TAGS],
          attributes: ["href", "src", "alt", "title"],
        },
      });
      if (doc.body) {
        scrubUnsafeUrls(doc.body);
        return doc.body.innerHTML;
      }
    } catch {
      // Fall through to DOMParser allowlist sanitizer below
    }
  }

  if (typeof DOMParser === "undefined") {
    return rawHtml
      .replace(/<script[\s\S]*?<\/script>/gi, "")
      .replace(/<style[\s\S]*?<\/style>/gi, "")
      .replace(/<[^>]+>/g, "");
  }

  const parsed = new DOMParser().parseFromString(rawHtml, "text/html");
  const cleanContainer = parsed.createElement("div");

  function cleanNode(source: Node): Node | null {
    if (source.nodeType === Node.TEXT_NODE) {
      return parsed.createTextNode(source.textContent ?? "");
    }
    if (source.nodeType !== Node.ELEMENT_NODE) {
      return null;
    }
    const element = source as Element;
    const tag = element.tagName.toLowerCase();

    if (
      tag === "script" ||
      tag === "style" ||
      tag === "iframe" ||
      tag === "object" ||
      tag === "embed" ||
      tag === "svg" ||
      tag === "math" ||
      tag === "form" ||
      tag === "input" ||
      tag === "button" ||
      tag === "textarea"
    ) {
      return null;
    }

    if (!ALLOWED_HTML_TAGS.has(tag)) {
      const fragment = parsed.createDocumentFragment();
      for (const child of Array.from(element.childNodes)) {
        const cleaned = cleanNode(child);
        if (cleaned) fragment.appendChild(cleaned);
      }
      return fragment;
    }

    const next = parsed.createElement(tag);
    if (tag === "a") {
      const href = element.getAttribute("href");
      if (isSafeLinkHref(href)) {
        next.setAttribute("href", href);
        next.setAttribute("rel", "noopener noreferrer nofollow");
      }
    } else if (tag === "img") {
      const src = element.getAttribute("src");
      if (!isSafeImageSrc(src)) return null;
      next.setAttribute("src", src);
      const alt = element.getAttribute("alt");
      if (alt) next.setAttribute("alt", alt.slice(0, 200));
    }

    for (const child of Array.from(element.childNodes)) {
      const cleaned = cleanNode(child);
      if (cleaned) next.appendChild(cleaned);
    }
    return next;
  }

  for (const child of Array.from(parsed.body.childNodes)) {
    const cleaned = cleanNode(child);
    if (cleaned) cleanContainer.appendChild(cleaned);
  }
  return cleanContainer.innerHTML;
}

function scrubUnsafeUrls(root: Element): void {
  for (const anchor of Array.from(root.querySelectorAll("a"))) {
    const href = anchor.getAttribute("href");
    if (!isSafeLinkHref(href)) {
      anchor.removeAttribute("href");
    } else {
      anchor.setAttribute("rel", "noopener noreferrer nofollow");
    }
  }
  for (const img of Array.from(root.querySelectorAll("img"))) {
    const src = img.getAttribute("src");
    if (!isSafeImageSrc(src)) {
      img.remove();
    }
  }
}

function serializeInlineMarkdown(nodes: readonly NoteRichNode[] | undefined): string {
  if (!nodes?.length) return "";
  return nodes
    .map((node) => {
      if (node.type === "hardBreak") return "  \n";
      if (node.type !== "text") return "";
      let text = node.text ?? "";
      const marks = node.marks ?? [];
      for (const mark of marks) {
        if (mark.type === "code") text = `\`${text}\``;
        else if (mark.type === "bold") text = `**${text}**`;
        else if (mark.type === "italic") text = `*${text}*`;
        else if (mark.type === "strike") text = `~~${text}~~`;
        else if (mark.type === "underline") text = `<u>${text}</u>`;
        else if (mark.type === "link" && isSafeLinkHref(mark.attrs?.href)) {
          text = `[${text}](${mark.attrs.href})`;
        }
      }
      return text;
    })
    .join("");
}

function serializeBlockMarkdown(node: NoteRichNode, indent = ""): string {
  switch (node.type) {
    case "paragraph":
      return `${indent}${serializeInlineMarkdown(node.content)}`;
    case "heading": {
      const level = Math.min(3, Math.max(1, Number(node.attrs?.level ?? 2)));
      return `${"#".repeat(level)} ${serializeInlineMarkdown(node.content)}`;
    }
    case "blockquote": {
      const inner = (node.content ?? [])
        .map((child) => serializeBlockMarkdown(child, ""))
        .join("\n");
      return inner
        .split("\n")
        .map((line) => `${indent}> ${line}`)
        .join("\n");
    }
    case "bulletList":
      return (node.content ?? [])
        .map((item) => {
          const text = (item.content ?? [])
            .map((child) => serializeBlockMarkdown(child, ""))
            .join("\n");
          return `${indent}- ${text}`;
        })
        .join("\n");
    case "orderedList":
      return (node.content ?? [])
        .map((item, idx) => {
          const text = (item.content ?? [])
            .map((child) => serializeBlockMarkdown(child, ""))
            .join("\n");
          return `${indent}${idx + 1}. ${text}`;
        })
        .join("\n");
    case "taskList":
      return (node.content ?? [])
        .map((item) => {
          const checked = Boolean(item.attrs?.checked);
          const text = (item.content ?? [])
            .map((child) => serializeBlockMarkdown(child, ""))
            .join("\n");
          return `${indent}- [${checked ? "x" : " "}] ${text}`;
        })
        .join("\n");
    case "codeBlock": {
      const code = (node.content ?? []).map((n) => n.text ?? "").join("");
      return `\`\`\`\n${code}\n\`\`\``;
    }
    case "horizontalRule":
      return "---";
    case "image": {
      const alt = typeof node.attrs?.alt === "string" ? node.attrs.alt : "Image";
      return `![${alt}](local-attachment)`;
    }
    default:
      return (node.content ?? [])
        .map((child) => serializeBlockMarkdown(child, indent))
        .join("\n");
  }
}

export function richDocumentToMarkdown(doc: NoteRichDocument): string {
  return (doc.content ?? [])
    .map((block) => serializeBlockMarkdown(block))
    .filter(
      (block, idx, arr) => block.trim() !== "" || (idx > 0 && arr[idx - 1].trim() !== "")
    )
    .join("\n\n")
    .trim();
}
