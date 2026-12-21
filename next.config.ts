import type { NextConfig } from "next";
import { resolve } from "node:path";
import { contentSecurityPolicy } from "./lib/security/csp";

const securityHeaders = [
  {
    key: "X-Frame-Options",
    value: "DENY",
  },
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
  },
  {
    key: "X-XSS-Protection",
    value: "0",
  },
  {
    key: "Content-Security-Policy",
    value: contentSecurityPolicy(undefined, process.env.NODE_ENV === "development"),
  },
];

const nextConfig: NextConfig = {
  agentRules: false,
  turbopack: {
    resolveAlias: {
      "blake3-wasm/browser.js": "./features/latex-editor/lib/siglum-blake3.ts",
    },
  },
  webpack(config) {
    config.resolve.alias["blake3-wasm/browser.js$"] = resolve(
      "features/latex-editor/lib/siglum-blake3.ts"
    );
    return config;
  },
  // Production builds use webpack; development uses Turbopack, which requires
  // its supported default instead of webpack-only CSS chunking options.
  experimental: { cssChunking: process.env.NODE_ENV === "production" ? false : true },
  devIndicators: false,
  poweredByHeader: false,
  async redirects() {
    return [
      {
        source: "/categories/database",
        destination: "/categories/data",
        permanent: true,
      },
      {
        source: "/categories/network",
        destination: "/categories/developer",
        permanent: true,
      },
      {
        source: "/categories/encoding",
        destination: "/categories/developer",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      {
        source: "/tools/screen-recorder",
        headers: [
          {
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(self), geolocation=(), browsing-topics=()",
          },
        ],
      },
      {
        source: "/tools/speech-to-text",
        headers: [
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(self), geolocation=(), browsing-topics=()",
          },
        ],
      },
      {
        source: "/supertonic/worker.js",
        headers: [
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self' https://huggingface.co https://*.huggingface.co https://*.hf.co",
          },
        ],
      },
      {
        source: "/tools/text-to-speech",
        headers: [
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(self), geolocation=(), browsing-topics=()",
          },
        ],
      },
      {
        source: "/tools/latex-editor/runtime",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          {
            key: "Content-Security-Policy",
            value: contentSecurityPolicy(
              undefined,
              process.env.NODE_ENV === "development",
              true
            ),
          },
        ],
      },
      {
        source: "/tools/video-studio/runtime",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          {
            key: "Content-Security-Policy",
            value: contentSecurityPolicy(
              undefined,
              process.env.NODE_ENV === "development",
              false,
              true
            ),
          },
        ],
      },
      {
        source: "/vendor/pdf-to-word-ocr-7.0.0/worker.min.js",
        headers: [
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'",
          },
        ],
      },
      {
        source: "/vendor/background-remover-1/segment.mjs",
        headers: [
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'",
          },
        ],
      },
      {
        source: "/vendor/c2pa-web-0.17.3/compile-worker.js",
        headers: [
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'",
          },
        ],
      },
      {
        source: "/vendor/c2pa-web-0.17.3/worker.js",
        headers: [
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'none'",
          },
        ],
      },
      {
        source: "/tools/api-client",
        headers: [
          {
            key: "Content-Security-Policy",
            value: contentSecurityPolicy(
              undefined,
              process.env.NODE_ENV === "development",
              false,
              false,
              true
            ),
          },
        ],
      },
      {
        source: "/playground-sandbox.html",
        headers: [
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "Content-Security-Policy",
            value:
              "default-src * 'unsafe-inline' 'unsafe-eval' data: blob:; frame-ancestors 'self';",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
