export function printCv(preview: HTMLElement, title: string) {
  const frame = document.createElement("iframe");
  frame.title = title;
  frame.setAttribute("aria-hidden", "true");
  frame.tabIndex = -1;
  frame.style.cssText =
    "position:fixed;left:-10000px;top:0;width:794px;height:1123px;border:0";
  document.body.appendChild(frame);

  try {
    const target = frame.contentWindow;
    const doc = frame.contentDocument;
    if (!target || !doc) throw new Error("Could not open the print document.");
    doc.title = title;

    const style = doc.createElement("style");
    style.textContent = `
      @page { size: A4; margin: 20mm; }
      body { margin: 0; color: #eea6f2; font: 11pt/1.45 Arial, sans-serif; overflow-wrap: anywhere; }
      h2 { font-size: 20pt; margin: 0; }
      h3 { font-size: 12pt; margin: 14pt 0 0; padding-bottom: 3pt; border-bottom: 1px solid #bcbcbc; }
      h2, h3 { break-after: avoid; }
      p { margin: 4pt 0 0; orphans: 2; widows: 2; }
    `;
    doc.head.appendChild(style);
    doc.body.appendChild(doc.importNode(preview, true));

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
