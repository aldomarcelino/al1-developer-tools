import { analyticsMeasurementId } from "../../config/analytics.ts";

/** Static assets need no inline scripts; HTML receives a fresh nonce in proxy.ts. */
export function contentSecurityPolicy(
  nonce?: string,
  development = false,
  latexRuntime = false,
  wasmRuntime = false,
  apiClient = false
): string {
  if (nonce && !/^[A-Za-z0-9+/=_-]+$/.test(nonce)) {
    throw new Error("Invalid CSP nonce.");
  }
  const allowWasm = latexRuntime || wasmRuntime;
  return [
    "default-src 'self'",
    `script-src 'self'${nonce ? ` 'nonce-${nonce}'` : ""}${allowWasm ? " blob: 'wasm-unsafe-eval'" : nonce ? " 'strict-dynamic'" : ""}${development ? " 'unsafe-eval'" : ""}`,
    "script-src-attr 'none'",
    // Interactive controls use React style attributes (sliders, tooltips, previews).
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "media-src 'self' blob:",
    "font-src 'self' data:",
    `connect-src 'self' blob:${apiClient ? " https: http:" : ""}${development ? " ws: wss:" : ""}${latexRuntime ? " https://packages.siglum.org" : ""}${
      analyticsMeasurementId
        ? " https://www.googletagmanager.com https://*.google-analytics.com https://*.google.com"
        : ""
    }`,
    "worker-src 'self' blob:",
    allowWasm ? "frame-ancestors 'self'" : "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}
