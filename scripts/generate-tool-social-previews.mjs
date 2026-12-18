import { mkdir, readFile } from "node:fs/promises";
import sharp from "sharp";
import { brandMarkCapsuleSvg } from "../config/brand.ts";
import { BRAND_COLORS as color } from "../lib/brand-colors.ts";
import {
  getToolSocialPreview,
  toolSocialPreviews,
} from "../lib/seo/tool-social-previews.ts";

const publicDir = new URL("../public/", import.meta.url);
await mkdir(new URL("previews/social/", publicDir), { recursive: true });

const ink = color.ink;
const paper = "#f9f8f4";
const landscape = await readFile(new URL("previews/landscape.jpg", publicDir));
const logo = Buffer.from(brandMarkCapsuleSvg()).toString("base64");

const art = {
  "image-compressor": {
    accent: color.lime,
    markup: `
      <rect x="758" y="139" width="344" height="287" rx="28" fill="${ink}" />
      <defs><clipPath id="photo"><rect x="773" y="154" width="313" height="249" rx="17"/></clipPath></defs>
      <image x="773" y="154" width="313" height="249" preserveAspectRatio="xMidYMid slice"
        clip-path="url(#photo)" href="data:image/jpeg;base64,${landscape.toString("base64")}"/>
      <rect x="792" y="374" width="120" height="63" rx="17" fill="${paper}" stroke="${ink}" stroke-width="4" />
      <text x="852" y="414" text-anchor="middle" font-size="27" font-weight="700">JPG</text>
      <path d="M932 405h35m-12-12 12 12-12 12" fill="none" stroke="${paper}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="984" y="374" width="132" height="63" rx="17" fill="${color.green}" stroke="${ink}" stroke-width="4" />
      <text x="1050" y="414" text-anchor="middle" font-size="27" font-weight="700">WEBP</text>`,
  },
  "pdf-to-word": {
    accent: color.orange,
    markup: `
      <rect x="746" y="174" width="158" height="229" rx="19" fill="${paper}" stroke="${ink}" stroke-width="4" />
      <rect x="963" y="174" width="158" height="229" rx="19" fill="${color.lime}" stroke="${ink}" stroke-width="4" />
      <path d="M777 211h87m-87 22h96m-96 22h68M916 288h32m-13-13 13 13-13 13M992 211h87m-87 22h96m-96 22h68"
        fill="none" stroke="${ink}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M766 199v-6h10m105 6v-6h-10m-105 73v6h10m105-6v6h-10" fill="none" stroke="${ink}" stroke-width="3" />
      <text x="825" y="363" text-anchor="middle" font-size="29" font-weight="700">PDF</text>
      <text x="1042" y="363" text-anchor="middle" font-size="29" font-weight="700">DOCX</text>`,
  },
  "watermark-ktp-kk": {
    accent: color.lilac,
    markup: `
      <rect x="775" y="187" width="318" height="223" rx="24" fill="${ink}" transform="rotate(7 934 298)" />
      <rect x="758" y="168" width="318" height="218" rx="23" fill="${paper}" stroke="${ink}" stroke-width="4" />
      <text x="787" y="212" font-size="24" font-weight="700">KTP / KK</text>
      <rect x="788" y="232" width="70" height="92" rx="11" fill="${color.lilac}" stroke="${ink}" stroke-width="3"/>
      <circle cx="823" cy="261" r="15" fill="${ink}"/><path d="M802 305a21 21 0 0 1 42 0Z" fill="${ink}"/>
      <path d="M888 237h147m-147 22h117m-117 48h123m-123 22h105" fill="none" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>
      <rect x="888" y="273" width="114" height="17" rx="3" fill="${ink}"/>
      <g transform="rotate(-17 947 293)">
        <rect x="820" y="269" width="252" height="48" rx="10" fill="${color.orange}" stroke="${ink}" stroke-width="4"/>
        <text x="946" y="301" text-anchor="middle" font-size="25" font-weight="700">WATERMARK</text>
      </g>`,
  },
  "json-formatter": {
    accent: color.green,
    markup: `
      <rect x="758" y="150" width="351" height="278" rx="26" fill="${ink}"/>
      <path d="M758 211h351" stroke="${paper}" stroke-opacity=".25" stroke-width="2"/>
      <circle cx="786" cy="182" r="5" fill="${color.orange}"/>
      <circle cx="804" cy="182" r="5" fill="${color.lilac}"/>
      <circle cx="822" cy="182" r="5" fill="${color.lime}"/>
      <g font-family="Menlo, monospace" font-size="24" fill="${paper}">
        <text x="788" y="259">{</text>
        <text x="814" y="302">"format": <tspan fill="${color.green}">"JSON"</tspan>,</text>
        <text x="814" y="345">"valid": <tspan fill="${color.lime}">true</tspan></text>
        <text x="788" y="387">}</text>
      </g>`,
  },
  pomodoro: {
    accent: color.orange,
    markup: `
      <circle cx="933" cy="288" r="146" fill="${ink}"/>
      <circle cx="933" cy="288" r="127" fill="${paper}" stroke="${ink}" stroke-width="3"/>
      <circle cx="933" cy="288" r="111" fill="none" stroke="${color.orange}" stroke-width="9" stroke-linecap="round"
        stroke-dasharray="490 208" transform="rotate(-90 933 288)"/>
      <text x="933" y="312" text-anchor="middle" font-family="Menlo, monospace" font-size="59" font-weight="700">25:00</text>
      <rect x="901" y="332" width="64" height="36" rx="18" fill="${color.lime}" stroke="${ink}" stroke-width="2"/>
      <path d="m928 341 14 9-14 9Z" fill="${ink}"/>`,
  },
};

function escapeXml(value) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

for (const [slug, definition] of Object.entries(toolSocialPreviews)) {
  const { accent, markup } = art[slug];
  for (const locale of ["en", "id"]) {
    const { path, width, height } = getToolSocialPreview(slug, locale);
    const { headline, caption } = definition[locale];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <defs><pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse">
        <path d="M0 32V0H32" fill="none" stroke="${ink}" stroke-width="1" stroke-opacity=".12"/>
      </pattern></defs>
      <rect width="1200" height="630" fill="${paper}"/>
      <rect x="681" y="43" width="475" height="544" rx="35" fill="${accent}" stroke="${ink}" stroke-width="3"/>
      <rect x="694" y="56" width="449" height="518" rx="25" fill="url(#grid)"/>
      <g font-family="Helvetica Neue, Helvetica, Arial, sans-serif" fill="${ink}">
        <image x="64" y="68" width="78" height="46" href="data:image/svg+xml;base64,${logo}"/>
        <text x="156" y="101" font-size="31" font-weight="700" letter-spacing="-1.4">ramupod</text>
        <text x="64" y="265" font-size="76" font-weight="700" letter-spacing="-3">${escapeXml(headline[0])}</text>
        <text x="64" y="348" font-size="76" font-weight="700" letter-spacing="-3">${escapeXml(headline[1])}</text>
        <text x="68" y="421" font-size="28">${escapeXml(caption)}</text>
        <text x="68" y="550" font-size="20" fill="${color.muted}">ramupod.com</text>
        ${markup}
      </g>
    </svg>`;
    await sharp(Buffer.from(svg))
      .jpeg({ quality: 88, chromaSubsampling: "4:4:4", mozjpeg: true })
      .toFile(new URL(path.slice(1), publicDir).pathname);
  }
}
