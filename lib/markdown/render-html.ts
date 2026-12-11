/**
 * Lightweight, secure client-side Markdown to HTML compiler.
 * Supports GitHub Flavored Markdown (GFM): tables, task lists, code blocks, callouts, and strikethrough.
 */

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Sanitizes unsafe HTML URLs (prevents javascript:, data:, vbscript: XSS vectors).
 */
export function sanitizeUrl(url: string): string {
  const trimmed = url.trim();
  if (/^(https?:|mailto:|tel:|#|\/|\.\/|\.\.\/)/i.test(trimmed)) {
    return trimmed;
  }
  return "#unsafe-url";
}

function renderInline(text: string, depth: number, allowLinks = true): string {
  if (depth >= 20) return escapeHtml(text);
  const tokens =
    /`([^`]+)`|!\[([^\]\n]*)\]\(([^)\n]*)\)|\[([^\]\n]*)\]\(([^)\n]*)\)|(\*\*\*|___)(.+?)\6|(\*\*|__)(.+?)\8|(?<!\w)(\*|_)(.+?)\10(?!\w)|~~(.+?)~~/g;
  let result = "";
  let cursor = 0;
  for (const match of text.matchAll(tokens)) {
    result += escapeHtml(text.slice(cursor, match.index));
    const [
      ,
      code,
      alt,
      imageUrl,
      label,
      linkUrl,
      triple,
      tripleText,
      bold,
      boldText,
      italic,
      italicText,
      deleted,
    ] = match;
    if (code !== undefined) {
      result += `<code class="md-inline-code">${escapeHtml(code)}</code>`;
    } else if (alt !== undefined) {
      result += `<img src="${escapeHtml(sanitizeUrl(imageUrl))}" alt="${escapeHtml(alt)}" class="md-img" loading="lazy" referrerpolicy="no-referrer" />`;
    } else if (label !== undefined) {
      result += allowLinks
        ? `<a href="${escapeHtml(sanitizeUrl(linkUrl))}" target="_blank" rel="noopener noreferrer">${renderInline(label, depth + 1, false)}</a>`
        : escapeHtml(match[0]);
    } else if (triple) {
      result += `<strong><em>${renderInline(tripleText, depth + 1, allowLinks)}</em></strong>`;
    } else if (bold) {
      result += `<strong>${renderInline(boldText, depth + 1, allowLinks)}</strong>`;
    } else if (italic) {
      result += `<em>${renderInline(italicText, depth + 1, allowLinks)}</em>`;
    } else {
      result += `<del>${renderInline(deleted, depth + 1, allowLinks)}</del>`;
    }
    cursor = match.index + match[0].length;
  }
  return result + escapeHtml(text.slice(cursor));
}

export function parseInlineMarkdown(text: string): string {
  return renderInline(text, 0);
}

/**
 * Parses full Markdown document to HTML string.
 */
export function renderMarkdownToHtml(markdown: string): string {
  if (!markdown) return "";

  const lines = markdown.split("\n");
  const html: string[] = [];
  let inCodeBlock = false;
  let codeBlockLang = "";
  let codeBlockBuffer: string[] = [];
  let inList = false;
  let listType: "ul" | "ol" = "ul";
  let inBlockquote = false;
  let blockquoteBuffer: string[] = [];
  let inTable = false;
  let tableHeaderParsed = false;
  let tableBuffer: string[] = [];
  let tableAlignments: ("left" | "center" | "right")[] = [];

  const closeList = () => {
    if (inList) {
      html.push(listType === "ul" ? "</ul>" : "</ol>");
      inList = false;
    }
  };

  const closeBlockquote = () => {
    if (inBlockquote) {
      const content = blockquoteBuffer.join("\n").trim();
      const alertMatch = content.match(
        /^\[!(NOTE|TIP|WARNING|IMPORTANT|CAUTION)\]\s*\n?([\s\S]*)$/i
      );
      if (alertMatch) {
        const alertType = alertMatch[1].toUpperCase();
        const alertBody = alertMatch[2];
        html.push(
          `<div class="md-alert md-alert-${alertType.toLowerCase()}"><div class="md-alert-title">${alertType}</div><div class="md-alert-body">${renderMarkdownToHtml(alertBody)}</div></div>`
        );
      } else {
        html.push(`<blockquote>${renderMarkdownToHtml(content)}</blockquote>`);
      }
      inBlockquote = false;
      blockquoteBuffer = [];
    }
  };

  const closeTable = () => {
    if (inTable) {
      html.push("</tbody></table></div>");
      inTable = false;
      tableHeaderParsed = false;
      tableBuffer = [];
      tableAlignments = [];
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (trimmed.startsWith("```")) {
      if (inCodeBlock) {
        const codeText = escapeHtml(codeBlockBuffer.join("\n"));
        const langClass = codeBlockLang ? ` language-${escapeHtml(codeBlockLang)}` : "";
        const langBadge = codeBlockLang
          ? `<span class="code-lang-badge">${escapeHtml(codeBlockLang)}</span>`
          : "";
        html.push(
          `<div class="md-code-wrapper">${langBadge}<pre class="md-code-block"><code class="${langClass}">${codeText}</code></pre></div>`
        );
        inCodeBlock = false;
        codeBlockLang = "";
        codeBlockBuffer = [];
      } else {
        closeList();
        closeBlockquote();
        closeTable();
        inCodeBlock = true;
        codeBlockLang = trimmed.slice(3).trim();
        codeBlockBuffer = [];
      }
      continue;
    }

    if (inCodeBlock) {
      codeBlockBuffer.push(rawLine);
      continue;
    }

    if (trimmed.startsWith(">")) {
      closeList();
      closeTable();
      inBlockquote = true;
      const quoteText = rawLine.replace(/^\s*>\s?/, "");
      blockquoteBuffer.push(quoteText);
      continue;
    } else if (inBlockquote) {
      closeBlockquote();
    }

    if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
      closeList();
      closeBlockquote();

      const cells = trimmed
        .slice(1, -1)
        .split("|")
        .map((c) => c.trim());

      const isSeparator = cells.every((c) => /^:?-+:?$/.test(c));

      if (isSeparator && !tableHeaderParsed && tableBuffer.length > 0) {
        tableAlignments = cells.map((c) => {
          if (c.startsWith(":") && c.endsWith(":")) return "center";
          if (c.endsWith(":")) return "right";
          return "left";
        });

        const headerCells = tableBuffer[0]
          .slice(1, -1)
          .split("|")
          .map((c, idx) => {
            const align = tableAlignments[idx] || "left";
            return `<th style="text-align:${align}">${parseInlineMarkdown(c.trim())}</th>`;
          })
          .join("");

        html.push(
          `<div class="md-table-wrapper"><table class="md-table"><thead><tr>${headerCells}</tr></thead><tbody>`
        );
        inTable = true;
        tableHeaderParsed = true;
        tableBuffer = [];
        continue;
      }

      if (!tableHeaderParsed) {
        tableBuffer.push(trimmed);
        continue;
      }

      if (tableHeaderParsed) {
        const bodyCells = cells
          .map((c, idx) => {
            const align = tableAlignments[idx] || "left";
            return `<td style="text-align:${align}">${parseInlineMarkdown(c)}</td>`;
          })
          .join("");
        html.push(`<tr>${bodyCells}</tr>`);
        continue;
      }
    } else if (inTable) {
      closeTable();
    }

    if (/^(\*{3,}|-{3,}|_{3,})$/.test(trimmed)) {
      closeList();
      closeBlockquote();
      closeTable();
      html.push('<hr class="md-hr" />');
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      closeList();
      closeBlockquote();
      closeTable();
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      const slug = text
        .toLowerCase()
        .replace(/[^\w\s-]/g, "")
        .replace(/\s+/g, "-");
      html.push(`<h${level} id="${slug}">${parseInlineMarkdown(text)}</h${level}>`);
      continue;
    }

    const taskMatch = trimmed.match(/^([-*+])\s+\[([ xX])\]\s+(.+)$/);
    if (taskMatch) {
      closeBlockquote();
      closeTable();
      if (!inList || listType !== "ul") {
        closeList();
        html.push('<ul class="md-task-list">');
        inList = true;
        listType = "ul";
      }
      const checked = taskMatch[2].toLowerCase() === "x";
      const itemText = taskMatch[3];
      html.push(
        `<li class="md-task-item"><input class="ramupod-checkbox" type="checkbox" disabled ${
          checked ? "checked" : ""
        } /> <span>${parseInlineMarkdown(itemText)}</span></li>`
      );
      continue;
    }

    const ulMatch = trimmed.match(/^([-*+])\s+(.+)$/);
    if (ulMatch) {
      closeBlockquote();
      closeTable();
      if (!inList || listType !== "ul") {
        closeList();
        html.push('<ul class="md-list">');
        inList = true;
        listType = "ul";
      }
      html.push(`<li>${parseInlineMarkdown(ulMatch[2])}</li>`);
      continue;
    }

    const olMatch = trimmed.match(/^(\d+)\.\s+(.+)$/);
    if (olMatch) {
      closeBlockquote();
      closeTable();
      if (!inList || listType !== "ol") {
        closeList();
        html.push('<ol class="md-list">');
        inList = true;
        listType = "ol";
      }
      html.push(`<li>${parseInlineMarkdown(olMatch[2])}</li>`);
      continue;
    }

    if (!trimmed) {
      closeList();
      closeBlockquote();
      closeTable();
      continue;
    }

    closeList();
    closeBlockquote();
    closeTable();
    html.push(`<p>${parseInlineMarkdown(trimmed)}</p>`);
  }

  if (inCodeBlock) {
    html.push(
      `<div class="md-code-wrapper"><pre class="md-code-block"><code>${escapeHtml(
        codeBlockBuffer.join("\n")
      )}</code></pre></div>`
    );
  }
  closeList();
  closeBlockquote();
  closeTable();

  return html.join("\n");
}
