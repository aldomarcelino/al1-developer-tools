import type { Note } from "./notes.ts";
import {
  isSafeImageSrc,
  isSafeLinkHref,
  plainTextToRichDocument,
  richTextToPlainText,
  type NoteRichNode,
} from "./note-rich-text.ts";

function escapeHtml(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function escapeMarkdown(text: string) {
  return text.replace(/[\\`*_{}\[\]()#+\-.!|~>&<]/g, "\\$&");
}

function markdownUrl(url: string) {
  return url.replace(/[\s()<>\\]/g, (character) =>
    character === "(" ? "%28" : character === ")" ? "%29" : encodeURIComponent(character)
  );
}

function backticks(text: string, min: number) {
  return "`".repeat(
    Math.max(min, ...[...text.matchAll(/`+/g)].map(([run]) => run.length + 1))
  );
}

function formatText(node: NoteRichNode, markdown: boolean): string {
  const text = node.text ?? "";
  const localId = node.marks?.find((mark) => mark.type === "noteLink")?.attrs?.noteId;
  if (markdown && typeof localId === "string")
    return `<span data-note-id="${escapeHtml(localId)}">${formatText(node, false)}</span>`;
  return (node.marks ?? []).reduce(
    (result, mark) => {
      switch (mark.type) {
        case "bold":
          return markdown && text.trim() === text
            ? `**${result}**`
            : `<strong>${result}</strong>`;
        case "italic":
          return markdown && text.trim() === text ? `*${result}*` : `<em>${result}</em>`;
        case "strike":
          return markdown && text.trim() === text ? `~~${result}~~` : `<s>${result}</s>`;
        case "underline":
          return `<u>${result}</u>`;
        case "highlight":
          return `<mark>${result}</mark>`;
        case "code": {
          if (!markdown) return `<code>${result}</code>`;
          const fence = backticks(text, 1);
          const padding = /^[\s`]|[\s`]$/.test(text) && text.trim() ? " " : "";
          return `${fence}${padding}${text}${padding}${fence}`;
        }
        case "link": {
          const url = mark.attrs?.href;
          if (!isSafeLinkHref(url)) return result;
          return markdown
            ? `[${result}](${markdownUrl(url)})`
            : `<a href="${escapeHtml(url)}">${result}</a>`;
        }
        default:
          return result;
      }
    },
    markdown ? escapeMarkdown(text) : escapeHtml(text)
  );
}

function renderHtml(node: NoteRichNode, expandSections: boolean): string {
  if (node.type === "text") return formatText(node, false);
  if (node.type === "hardBreak") return "<br>";
  if (node.type === "horizontalRule") return "<hr>";
  if (node.type === "image") {
    const src = node.attrs?.src;
    const alt = typeof node.attrs?.alt === "string" ? node.attrs.alt : "";
    const label = escapeHtml(
      alt || (typeof src === "string" && !src.startsWith("data:") ? src : "Image")
    );
    if (!isSafeImageSrc(src)) return label;
    const url = src as string;
    // Existing remote images are referenced without loading them during export.
    if (!url.startsWith("data:"))
      return isSafeLinkHref(url)
        ? `<p><a href="${escapeHtml(url)}">${label}</a></p>`
        : `<p>${label}</p>`;
    const width = node.attrs?.width;
    const alignment = node.attrs?.alignment;
    const sizing =
      typeof width === "string" && /^(?:\d{1,4}px|\d{1,3}%)$/.test(width)
        ? ` style="width:${width}"`
        : "";
    return `<figure${alignment === "left" || alignment === "right" ? ` style="text-align:${alignment}"` : ""}><img src="${escapeHtml(url)}" alt="${escapeHtml(alt)}"${sizing}></figure>`;
  }
  if (node.type === "codeBlock") {
    const language = node.attrs?.language;
    const codeClass =
      typeof language === "string" ? ` class="language-${escapeHtml(language)}"` : "";
    return `<pre><code${codeClass}>${escapeHtml(richTextToPlainText(node))}</code></pre>`;
  }
  const inner = (node.content ?? [])
    .map((child) => renderHtml(child, expandSections))
    .join("");
  switch (node.type) {
    case "paragraph":
      return `<p>${inner || "<br>"}</p>`;
    case "heading": {
      const level = [1, 2, 3].includes(Number(node.attrs?.level))
        ? Number(node.attrs?.level)
        : 1;
      return `<h${level}>${inner}</h${level}>`;
    }
    case "blockquote":
      return `<blockquote>${inner}</blockquote>`;
    case "bulletList":
    case "taskList":
      return `<ul${node.type === "taskList" ? ' class="note-task-list"' : ""}>${inner}</ul>`;
    case "orderedList":
      return `<ol start="${Number(node.attrs?.start ?? 1)}">${inner}</ol>`;
    case "listItem":
      return `<li>${inner}</li>`;
    case "taskItem":
      return `<li><input type="checkbox" disabled${node.attrs?.checked ? " checked" : ""}>${inner}</li>`;
    case "table":
      return `<table><tbody>${inner}</tbody></table>`;
    case "tableRow":
      return `<tr>${inner}</tr>`;
    case "tableHeader":
    case "tableCell": {
      const tag = node.type === "tableHeader" ? "th" : "td";
      const { rowspan = 1, colspan = 1, align } = node.attrs ?? {};
      const alignment =
        typeof align === "string" &&
        ["left", "right", "center", "justify"].includes(align)
          ? ` style="text-align:${align}"`
          : "";
      return `<${tag} rowspan="${Number(rowspan)}" colspan="${Number(colspan)}"${alignment}>${inner}</${tag}>`;
    }
    case "details":
      return `<details${expandSections || node.attrs?.open ? " open" : ""}>${inner}</details>`;
    case "detailsSummary":
      return `<summary>${inner || "&nbsp;"}</summary>`;
    default:
      return inner;
  }
}

function renderMarkdown(node: NoteRichNode): string {
  switch (node.type) {
    case "text":
      return formatText(node, true);
    case "hardBreak":
      return "  \n";
    case "paragraph":
    case "heading": {
      const content = (node.content ?? []).map(renderMarkdown).join("");
      return node.type === "heading"
        ? `${"#".repeat(Number(node.attrs?.level ?? 1))} ${content}`
        : content;
    }
    case "blockquote":
      return (node.content ?? [])
        .map(renderMarkdown)
        .join("\n\n")
        .split("\n")
        .map((line) => `> ${line}`)
        .join("\n");
    case "bulletList":
    case "orderedList":
    case "taskList":
      return (node.content ?? [])
        .map((item, i) => {
          const marker =
            node.type === "orderedList"
              ? `${Number(node.attrs?.start ?? 1) + i}. `
              : "- ";
          const check =
            item.type === "taskItem" ? `[${item.attrs?.checked ? "x" : " "}] ` : "";
          const lines = (item.content ?? []).map(renderMarkdown).join("\n\n").split("\n");
          return marker + check + lines.join(`\n${" ".repeat(marker.length)}`);
        })
        .join("\n");
    case "codeBlock": {
      const code = richTextToPlainText(node);
      const fence = backticks(code, 3);
      return `${fence}${node.attrs?.language ?? ""}\n${code}\n${fence}`;
    }
    case "horizontalRule":
      return "---";
    default:
      return renderHtml(node, false);
  }
}

export function noteToMarkdown(note: Note, title: string) {
  const document = note.richText ?? plainTextToRichDocument(note.content);
  return `# ${escapeMarkdown(title)}\n\n${document.content.map(renderMarkdown).join("\n\n")}\n`;
}

export function noteToPrintHtml(note: Note, title: string) {
  const document = note.richText ?? plainTextToRichDocument(note.content);
  return `<h1>${escapeHtml(title)}</h1>${renderHtml(document, true)}`;
}
