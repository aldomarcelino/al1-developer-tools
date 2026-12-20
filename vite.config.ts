import { defineConfig, loadEnv } from "vite";
import { fileURLToPath } from "node:url";
import vinext from "vinext";
import { cloudflare } from "@cloudflare/vite-plugin";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  // Public SEO and analytics settings are baked into the build; never expose secrets here.
  const siteUrl = process.env.SITE_URL ?? env.SITE_URL ?? "https://ramupod.com";
  const indexSite = process.env.INDEX_SITE ?? env.INDEX_SITE ?? "false";
  return {
    resolve: {
      alias: [
        {
          find: /^blake3-wasm\/browser\.js$/,
          replacement: fileURLToPath(
            new URL("./features/latex-editor/lib/siglum-blake3.ts", import.meta.url)
          ),
        },
      ],
    },
    define: {
      "process.env.SITE_URL": JSON.stringify(siteUrl),
      "process.env.GOOGLE_SITE_VERIFICATION": JSON.stringify(
        process.env.GOOGLE_SITE_VERIFICATION ?? env.GOOGLE_SITE_VERIFICATION ?? ""
      ),
      "process.env.INDEX_SITE": JSON.stringify(indexSite),
      "process.env.GA_MEASUREMENT_ID": JSON.stringify(
        process.env.GA_MEASUREMENT_ID ?? env.GA_MEASUREMENT_ID ?? ""
      ),
      "process.env.TRAKTEER_SUPPORT_URL":
        JSON.stringify(process.env.TRAKTEER_SUPPORT_URL ?? env.TRAKTEER_SUPPORT_URL) ??
        "undefined",
      "process.env.SUPPORT_BUY_ME_A_COFFEE_URL":
        JSON.stringify(
          process.env.SUPPORT_BUY_ME_A_COFFEE_URL ?? env.SUPPORT_BUY_ME_A_COFFEE_URL
        ) ?? "undefined",
      "process.env.SUPPORT_QRIS_IMAGE":
        JSON.stringify(process.env.SUPPORT_QRIS_IMAGE ?? env.SUPPORT_QRIS_IMAGE) ??
        "undefined",
      "process.env.SUPPORT_QRIS_MERCHANT_NAME": JSON.stringify(
        process.env.SUPPORT_QRIS_MERCHANT_NAME ?? env.SUPPORT_QRIS_MERCHANT_NAME ?? ""
      ),
      "process.env.SUPPORT_PREVIEW_PLACEHOLDERS": JSON.stringify(
        process.env.SUPPORT_PREVIEW_PLACEHOLDERS ?? env.SUPPORT_PREVIEW_PLACEHOLDERS ?? ""
      ),
    },
    plugins: [
      vinext(),
      cloudflare({ viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] } }),
    ],
  };
});
