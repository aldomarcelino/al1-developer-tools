import { paperSize, type Design } from "./studio";

export function printCv(
  preview: HTMLElement,
  title: string,
  paper: Design["paper"],
  css: string
) {
  const frame = document.createElement("iframe");
  frame.title = title;
  frame.setAttribute("aria-hidden", "true");
  frame.tabIndex = -1;
  frame.style.cssText =
    "position:fixed;left:-10000px;top:0;width:1px;height:1px;border:0";
  document.body.appendChild(frame);
  try {
    const target = frame.contentWindow;
    const doc = frame.contentDocument;
    if (!target || !doc) throw new Error("Could not open the print document");
    doc.title = title;
    const style = doc.createElement("style");
    style.textContent = `${css}
      @page { size: ${paperSize(paper).name}; margin: 0; }
      html,body { margin:0; padding:0; }
      .cv-page { min-height: calc(var(--cv-height) - 1px); print-color-adjust:exact; -webkit-print-color-adjust:exact; }
      .cv-page:not(:last-child) { break-after:page; }
      .cv-block { break-inside:avoid; }
      .cv-section-title { break-after:avoid; }
    `;
    doc.head.appendChild(style);
    const pages = [...preview.querySelectorAll("[data-cv-page] > .cv-page")];
    if (!pages.length) throw new Error("No printable pages");
    for (const page of pages) doc.body.appendChild(doc.importNode(page, true));
    const cleanup = () => {
      clearTimeout(timeout);
      frame.remove();
    };
    const timeout = setTimeout(cleanup, 300_000);
    target.addEventListener("afterprint", cleanup, { once: true });
    target.focus();
    void Promise.all([...doc.images].map((image) => image.decode().catch(() => {}))).then(
      () => {
        try {
          target.print();
        } catch {
          cleanup();
        }
      }
    );
  } catch (error) {
    frame.remove();
    throw error;
  }
}
