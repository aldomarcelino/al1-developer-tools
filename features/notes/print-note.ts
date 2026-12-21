import { BRAND_COLORS, EXPORT_COLORS } from "@/lib/brand-colors";
import { noteToPrintHtml } from "@/lib/notes/note-export";
import type { Note } from "@/lib/notes/notes";

export async function printNote(note: Note, title: string, locale: string) {
  const frame = document.createElement("iframe");
  frame.title = title;
  frame.setAttribute("aria-hidden", "true");
  frame.tabIndex = -1;
  frame.style.cssText =
    "position:fixed;left:-10000px;top:0;width:740px;height:1px;border:0";
  document.body.appendChild(frame);

  try {
    const doc = frame.contentDocument;
    const target = frame.contentWindow;
    if (!doc || !target) throw new Error("Could not open the print document.");
    doc.title = title;
    doc.documentElement.lang = locale;
    const style = doc.createElement("style");
    style.textContent = `
      @page { margin: 17mm; }
      body { margin: 0; color: ${EXPORT_COLORS.paperInk}; background: ${EXPORT_COLORS.paperBg};
        font: 11pt/1.55 system-ui, sans-serif; overflow-wrap: anywhere; }
      h1, h2, h3, summary { break-after: avoid; line-height: 1.2; }
      p, li { orphans: 2; widows: 2; }
      a { color: inherit; text-decoration: underline; }
      mark, th, code, pre { print-color-adjust: exact; }
      mark { background-color: ${BRAND_COLORS.lime}; color: ${EXPORT_COLORS.paperInk}; }
      blockquote { border-inline-start: 3px solid ${EXPORT_COLORS.borderTable}; padding-inline-start: 12px; margin-inline-start: 0; }
      pre, code { background: ${EXPORT_COLORS.surfaceCode}; }
      pre { padding: 8px; white-space: pre-wrap; overflow-wrap: anywhere; }
      figure { margin: 12px 0; }
      img { max-width: 100%; max-height: 225mm; height: auto; object-fit: contain; break-inside: avoid; }
      table { width: 100%; border-collapse: collapse; table-layout: fixed; }
      td, th { border: 1px solid ${EXPORT_COLORS.borderTable}; padding: 5px; vertical-align: top; }
      th { background: ${EXPORT_COLORS.surfaceSubtle}; }
      td p, th p { margin-block: 0; }
      tr { break-inside: avoid; }
      details { border-inline-start: 2px solid ${EXPORT_COLORS.borderTable}; padding-inline-start: 10px; margin-block: 12px; }
      summary { font-weight: 700; }
      .note-task-list { list-style: none; padding-inline-start: 1.25em; }
      .note-task-list input { margin-inline-end: 6px; }
      .note-task-list input + p { display: inline; }
    `;
    doc.head.appendChild(style);
    doc.body.innerHTML = noteToPrintHtml(note, title);
    await Promise.all([...doc.images].map((image) => image.decode().catch(() => {})));

    const cleanup = () => {
      clearTimeout(timeout);
      frame.remove();
    };
    const timeout = setTimeout(cleanup, 300_000);
    target.addEventListener("afterprint", cleanup, { once: true });
    target.focus();
    try {
      target.print();
    } catch (error) {
      cleanup();
      throw error;
    }
  } catch (error) {
    frame.remove();
    throw error;
  }
}
