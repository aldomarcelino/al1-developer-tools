import type { CompatibilityCheckResult, PptxInspectionResult } from "../types/index.ts";

/**
 * Verifies whether multiple inspected presentations can be safely merged
 * without distorting slide aspect ratios or dimensions.
 */
export function checkMergeCompatibility(
  sources: PptxInspectionResult[]
): CompatibilityCheckResult {
  if (sources.length === 0) {
    return { compatible: true, warnings: [] };
  }

  const base = sources[0];
  const warnings: string[] = [];

  for (let i = 1; i < sources.length; i++) {
    const cur = sources[i];
    const cxDiff = Math.abs(cur.dimensions.cx - base.dimensions.cx);
    const cyDiff = Math.abs(cur.dimensions.cy - base.dimensions.cy);

    // Allow tiny EMU rounding differences (< 1%), block true dimension mismatches
    const cxTol = base.dimensions.cx * 0.01;
    const cyTol = base.dimensions.cy * 0.01;

    if (cxDiff > cxTol || cyDiff > cyTol) {
      return {
        compatible: false,
        blockingReason: `Slide dimension mismatch: "${base.fileName}" is ${base.dimensions.aspectLabel} (${base.dimensions.widthInches}×${base.dimensions.heightInches} in), while "${cur.fileName}" is ${cur.dimensions.aspectLabel} (${cur.dimensions.widthInches}×${cur.dimensions.heightInches} in). Merging different slide dimensions without resizing would crop or distort content.`,
        warnings,
      };
    }
  }

  if (sources.some((s) => s.features.hasCharts)) {
    warnings.push(
      "One or more presentations contain charts; embedded chart data will be preserved."
    );
  }
  if (sources.some((s) => s.features.hasMedia)) {
    warnings.push("Embedded audio/video assets will be copied into the merged file.");
  }
  if (sources.length > 1) {
    warnings.push(
      "Each presentation's slide masters, layouts, and themes are preserved separately to prevent style overrides."
    );
  }

  return { compatible: true, warnings };
}
