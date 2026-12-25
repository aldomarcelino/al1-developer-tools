import { NextResponse, type NextRequest } from "next/server";
import { contentSecurityPolicy } from "./lib/security/csp";

export function proxy(request: NextRequest) {
  const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))));
  const latexRuntime = request.nextUrl.pathname === "/tools/latex-editor/runtime";
  const videoRuntime = request.nextUrl.pathname === "/tools/video-studio/runtime";
  const apiClient = request.nextUrl.pathname === "/tools/api-client";
  const policy = contentSecurityPolicy(
    nonce,
    process.env.NODE_ENV === "development",
    latexRuntime,
    videoRuntime,
    apiClient
  );
  const requestHeaders = new Headers(request.headers);
  requestHeaders.delete("x-ramupod-latex-runtime");
  if (latexRuntime) requestHeaders.set("x-ramupod-latex-runtime", "1");
  // Always replace client-supplied values before they reach the renderer.
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", policy);
  if (latexRuntime || videoRuntime) response.headers.set("X-Frame-Options", "SAMEORIGIN");
  // HTML and its nonce must never be shared between requests by a CDN.
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Vary", "Accept-Language");
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/|favicon.ico|icon.svg|apple-icon.png|manifest.webmanifest|robots.txt|sitemap.xml|brand/|previews/|audio/|supertonic/|ffmpeg/|wasm/|vendor/background-remover-1/|vendor/pdf-to-word-ocr-7\\.0\\.0/|vendor/c2pa-web-0\\.17\\.3/|social-preview|playground-sandbox\\.html).*)",
  ],
};
