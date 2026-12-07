import { resolveRuntime, SiglumCompiler } from "@siglum/engine";
import { maxLatexBytes, maxPdfBytes, type LatexResponse } from "./protocol";

export function createLatexCompiler() {
  let compiler: SiglumCompiler | undefined;

  async function initialize() {
    const [runtime, worker] = await Promise.all([
      resolveRuntime(),
      fetch("/vendor/siglum-0.2.2/worker.js"),
    ]);
    if (!worker.ok) throw new Error("The LaTeX worker could not be loaded.");

    const workerUrl = URL.createObjectURL(
      new Blob([await worker.arrayBuffer()], { type: "application/javascript" })
    );

    const engine = new SiglumCompiler({
      bundlesUrl: runtime.bundlesUrl,
      wasmUrl: runtime.wasmUrl,
      jsUrl: runtime.jsUrl,
      workerUrl,
      enableCtan: false,
      enableDocCache: false,
    });

    try {
      await engine.init();
      return engine;
    } catch (error) {
      engine.terminate();
      throw error;
    } finally {
      URL.revokeObjectURL(workerUrl);
    }
  }

  return async (
    source: string,
    onCompiling: () => void
  ): Promise<Exclude<LatexResponse, { type: "latex:ready" | "latex:compiling" }>> => {
    if (new TextEncoder().encode(source).byteLength > maxLatexBytes)
      return { type: "latex:error", reason: "size" };

    try {
      compiler ??= await initialize();
    } catch {
      return { type: "latex:error", reason: "runtime" };
    }

    onCompiling();
    try {
      const result = await compiler.compile(source, {
        engine: "pdflatex",
        mainFile: "report.tex",
        useCache: false,
      });
      if (!result.success) {
        const details = [result.error, result.log].filter(Boolean).join("\n\n");
        return { type: "latex:error", reason: "compile", details: details.slice(-24000) };
      }
      if (result.pdf.byteLength > maxPdfBytes)
        return { type: "latex:error", reason: "size" };
      return { type: "latex:success", pdf: new Uint8Array(result.pdf).buffer };
    } catch (error) {
      compiler.terminate();
      compiler = undefined;
      return {
        type: "latex:error",
        reason: "compile",
        details: error instanceof Error ? error.message : undefined,
      };
    }
  };
}
