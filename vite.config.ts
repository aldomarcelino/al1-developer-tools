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
    },
    plugins: [
      vinext(),
      cloudflare({ viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] } }),
    ],
  };
});
