export type CredentialStatus =
  | "notEvaluated"
  | "notDetected"
  | "unavailable"
  | "invalid"
  | "valid"
  | "trusted"
  | "unable";
export type Credentials = {
  status: CredentialStatus;
  active?: string;
  generator?: string;
  signer?: string;
  signedAt?: string;
  manifest?: unknown;
  validation?: unknown;
  manifestLabels?: string[];
  actions?: { action: string; when?: string; source?: string }[];
  ai?: "generated" | "assisted";
};

async function compileWasm(url: URL, signal: AbortSignal) {
  const compiler = new Worker(url, { type: "module" });
  try {
    return await new Promise<WebAssembly.Module>((resolve, reject) => {
      signal.throwIfAborted();
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
      compiler.onmessage = ({ data }) => {
        if (data instanceof WebAssembly.Module) resolve(data);
        else reject(new Error("C2PA WASM unavailable."));
      };
      compiler.onerror = reject;
    });
  } finally {
    compiler.terminate();
  }
}

export async function readCredentials(
  blob: Blob,
  signal: AbortSignal
): Promise<Credentials> {
  const { createC2pa, Context, Reader } = await import("@contentauth/c2pa-web");
  signal.throwIfAborted();
  const base = new URL("/vendor/c2pa-web-0.17.3/", location.origin);
  const timeout = AbortSignal.any([signal, AbortSignal.timeout(30_000)]);
  const wasmModule = await compileWasm(new URL("compile-worker.js", base), timeout);
  const sdk = await createC2pa({
    wasmSrc: wasmModule,
    workerSrc: base.protocol === "https:" ? new URL("worker.js", base) : undefined,
  });
  try {
    signal.throwIfAborted();
    const context = new Context({
      verify: { remoteManifestFetch: false, ocspFetch: false, verifyTrust: true },
    });
    timeout.throwIfAborted();
    const store = await new Promise<Awaited<
      ReturnType<
        NonNullable<Awaited<ReturnType<typeof Reader.fromBlob>>>["manifestStore"]
      >
    > | null>((resolve, reject) => {
      const abort = () => reject(timeout.reason);
      timeout.addEventListener("abort", abort, { once: true });
      void (async () => {
        const reader = await Reader.fromBlob(sdk, blob.type, blob, context);
        if (!reader) return null;
        try {
          return await reader.manifestStore();
        } finally {
          await reader.free();
        }
      })()
        .then(resolve, reject)
        .finally(() => timeout.removeEventListener("abort", abort));
    });
    if (!store) return { status: "notDetected" };
    const active = store.active_manifest ?? undefined;
    const manifest = active ? store.manifests?.[active] : undefined;
    const status =
      active && manifest && store.validation_state
        ? (({ Invalid: "invalid", Valid: "valid", Trusted: "trusted" } as const)[
            store.validation_state
          ] ?? "unable")
        : "unable";
    const actions: NonNullable<Credentials["actions"]> = [];
    for (const assertion of manifest?.assertions ?? []) {
      if (!["c2pa.actions", "c2pa.actions.v2"].includes(assertion.label)) continue;
      const entries = (assertion.data as { actions?: unknown[] } | undefined)?.actions;
      if (!Array.isArray(entries)) continue;
      for (const entry of entries) {
        if (
          !entry ||
          typeof entry !== "object" ||
          !("action" in entry) ||
          typeof entry.action !== "string"
        )
          continue;
        if (actions.length >= 200) break;
        actions.push({
          action: entry.action,
          when:
            "when" in entry && typeof entry.when === "string" ? entry.when : undefined,
          source:
            "digitalSourceType" in entry && typeof entry.digitalSourceType === "string"
              ? entry.digitalSourceType
              : undefined,
        });
      }
    }
    const sourceTypes = actions.map((entry) =>
      entry.source?.replace(
        /^https?:\/\/cv\.iptc\.org\/newscodes\/digitalsourcetype\//,
        ""
      )
    );
    const ai = sourceTypes.some((source) => source === "trainedAlgorithmicMedia")
      ? "generated"
      : sourceTypes.some((source) => source === "compositeWithTrainedAlgorithmicMedia")
        ? "assisted"
        : undefined;
    return {
      status,
      active,
      generator:
        manifest?.claim_generator_info
          ?.map((agent) => agent.name)
          .filter(Boolean)
          .join(", ") ||
        manifest?.claim_generator ||
        undefined,
      signer:
        manifest?.signature_info?.common_name ||
        manifest?.signature_info?.issuer ||
        undefined,
      signedAt: manifest?.signature_info?.time ?? undefined,
      manifest,
      actions,
      ai,
      manifestLabels: Object.keys(store.manifests ?? {}),
      validation: store.validation_results ?? store.validation_status,
    };
  } finally {
    sdk.dispose();
  }
}
