export const latexRuntimePath = "/tools/latex-editor/runtime";
export const maxLatexBytes = 128 * 1024;
export const maxPdfBytes = 25 * 1024 * 1024;

export type LatexRequest = { type: "latex:compile"; source: string };
export type LatexResponse =
  | { type: "latex:ready" }
  | { type: "latex:compiling" }
  | { type: "latex:success"; pdf: ArrayBuffer }
  | { type: "latex:error"; reason: "runtime" | "compile" | "size"; details?: string };
