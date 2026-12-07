import { renderBarcodeSvg, type BarcodeAppearanceOptions } from "./render.ts";
import type { BulkInputItem, BulkResultItem } from "./bulk.ts";

interface WorkerInput {
  items: BulkInputItem[];
  appearance: BarcodeAppearanceOptions;
}

self.onmessage = (event: MessageEvent<WorkerInput>) => {
  const { items, appearance } = event.data;
  const total = items.length;
  const results: BulkResultItem[] = [];
  const chunkSize = 25;

  try {
    for (let i = 0; i < total; i += chunkSize) {
      const slice = items.slice(i, i + chunkSize);
      for (const item of slice) {
        const rendered = renderBarcodeSvg(item.format, item.value, appearance);
        if ("error" in rendered) {
          results.push({
            ...item,
            valid: false,
            normalizedValue: rendered.validation.normalizedValue,
            error: rendered.error,
            warnings: rendered.validation.warnings,
          });
        } else {
          results.push({
            ...item,
            valid: true,
            normalizedValue: rendered.validation.normalizedValue,
            svg: rendered.svg,
            width: rendered.width,
            height: rendered.height,
            warnings: rendered.validation.warnings,
          });
        }
      }
      self.postMessage({
        type: "progress",
        completed: Math.min(total, i + chunkSize),
        total,
      });
    }

    self.postMessage({ type: "done", results });
  } catch (err) {
    self.postMessage({
      type: "error",
      message: err instanceof Error ? err.message : "Bulk worker failed.",
    });
  }
};
