import { mkdir, readFile } from "node:fs/promises";
import sharp from "sharp";
import { brandMarkCapsuleSvg } from "../config/brand.ts";
import { audienceToolkits } from "../config/audiences.ts";
import { toolCategories } from "../config/tool-categories.ts";
import { toolCopy } from "../config/tools.ts";
import { BRAND_COLORS as color } from "../lib/brand-colors.ts";
import {
  audienceSocialPreviews,
  categorySocialPreviews,
  getAudienceSocialPreview,
  getCategorySocialPreview,
  getPageSocialPreview,
  getToolSocialPreview,
  pageSocialPreviews,
  toolSocialPreviews,
} from "../lib/seo/tool-social-previews.ts";

const publicDir = new URL("../public/", import.meta.url);
await mkdir(new URL("previews/social/", publicDir), { recursive: true });

const ink = color.ink;
const paper = "#f9f8f4";
const landscape = await readFile(new URL("previews/landscape.jpg", publicDir));
const logo = Buffer.from(brandMarkCapsuleSvg()).toString("base64");

const accentMap = {
  lime: color.lime,
  orange: color.orange,
  lilac: color.lilac,
  green: color.green,
};

function escapeXml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function truncateLabel(value, maxChars) {
  if (value.length <= maxChars) return value;
  return `${value.slice(0, maxChars - 1).trimEnd()}…`;
}

function headlineFontSize(headline) {
  const longest = Math.max(headline[0].length, headline[1].length);
  if (longest >= 15) return 60;
  if (longest >= 13) return 66;
  return 76;
}

function captionFontSize(caption) {
  if (caption.length >= 40) return 24;
  if (caption.length >= 34) return 26;
  return 28;
}

const toolArt = {
  // ── 5 existing bespoke illustrations ──────────────────────────────────────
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

  // ── 15 new bespoke flagship illustrations ─────────────────────────────────
  "pdf-editor": {
    accent: color.orange,
    markup: `
      <rect x="788" y="138" width="276" height="348" rx="24" fill="${ink}" transform="translate(8 8)"/>
      <rect x="788" y="138" width="276" height="348" rx="24" fill="${paper}" stroke="${ink}" stroke-width="4"/>
      <rect x="818" y="176" width="124" height="22" rx="6" fill="${color.lime}"/>
      <path d="M822 187h116M822 224h206M822 252h178M822 280h192" fill="none" stroke="${ink}" stroke-width="5" stroke-linecap="round"/>
      <rect x="818" y="312" width="144" height="44" rx="10" fill="${color.lilac}" stroke="${ink}" stroke-width="3"/>
      <text x="890" y="341" text-anchor="middle" font-size="20" font-weight="700">ANNOTATE</text>
      <path d="M824 428c22-30 42-30 50-6 8 24 28-24 44-10 14 12 30 6 54-12" fill="none" stroke="${ink}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      <g transform="translate(1015 360) rotate(-32)">
        <rect x="0" y="0" width="96" height="26" rx="8" fill="${color.green}" stroke="${ink}" stroke-width="3"/>
        <path d="M0 0 -18 13 0 26Z" fill="${paper}" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>
      </g>`,
  },
  "pdf-merge-split": {
    accent: color.orange,
    markup: `
      <rect x="742" y="156" width="146" height="196" rx="18" fill="${paper}" stroke="${ink}" stroke-width="4"/>
      <rect x="772" y="188" width="146" height="196" rx="18" fill="${color.lime}" stroke="${ink}" stroke-width="4"/>
      <path d="M800 228h88M800 254h72M800 280h82" fill="none" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>
      <text x="845" y="348" text-anchor="middle" font-size="24" font-weight="700">1 + 2</text>
      <path d="M934 286h30m-11-11 11 11-11 11" fill="none" stroke="${ink}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="978" y="168" width="140" height="236" rx="20" fill="${ink}" transform="translate(6 6)"/>
      <rect x="978" y="168" width="140" height="236" rx="20" fill="${paper}" stroke="${ink}" stroke-width="4"/>
      <rect x="998" y="196" width="100" height="24" rx="8" fill="${color.green}" stroke="${ink}" stroke-width="2.5"/>
      <path d="M1002 248h92M1002 272h76M1002 296h88M1002 320h64" fill="none" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>
      <text x="1048" y="376" text-anchor="middle" font-size="26" font-weight="700">PDF</text>`,
  },
  "pdf-compressor": {
    accent: color.orange,
    markup: `
      <rect x="814" y="128" width="212" height="262" rx="24" fill="${ink}" transform="translate(7 7)"/>
      <rect x="814" y="128" width="212" height="262" rx="24" fill="${paper}" stroke="${ink}" stroke-width="4"/>
      <path d="M852 178h136M852 206h112M852 234h124" fill="none" stroke="${ink}" stroke-width="5" stroke-linecap="round"/>
      <text x="920" y="334" text-anchor="middle" font-size="44" font-weight="700">PDF</text>
      <path d="M736 258h56m-14-14 14 14-14 14M1104 258h-56m14-14-14 14 14 14" fill="none" stroke="${ink}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="774" y="422" width="292" height="62" rx="31" fill="${color.lime}" stroke="${ink}" stroke-width="4"/>
      <text x="920" y="462" text-anchor="middle" font-family="Menlo, monospace" font-size="25" font-weight="700">4.8 MB → 0.9 MB</text>`,
  },
  "cv-builder": {
    accent: color.orange,
    markup: `
      <rect x="782" y="118" width="276" height="352" rx="22" fill="${ink}" transform="translate(8 8)"/>
      <rect x="782" y="118" width="276" height="352" rx="22" fill="${paper}" stroke="${ink}" stroke-width="4"/>
      <circle cx="836" cy="176" r="28" fill="${color.lilac}" stroke="${ink}" stroke-width="3"/>
      <path d="M882 164h142M882 190h102" fill="none" stroke="${ink}" stroke-width="6" stroke-linecap="round"/>
      <path d="M810 232h220" stroke="${ink}" stroke-opacity=".22" stroke-width="2.5"/>
      <rect x="810" y="252" width="84" height="16" rx="5" fill="${color.orange}"/>
      <path d="M810 288h212M810 312h186M810 350h96M810 374h206M810 398h168" fill="none" stroke="${ink}" stroke-width="4.5" stroke-linecap="round"/>
      <rect x="760" y="426" width="134" height="54" rx="16" fill="${color.lime}" stroke="${ink}" stroke-width="4"/>
      <text x="827" y="461" text-anchor="middle" font-size="24" font-weight="700">DOCX</text>
      <rect x="946" y="426" width="134" height="54" rx="16" fill="${color.green}" stroke="${ink}" stroke-width="4"/>
      <text x="1013" y="461" text-anchor="middle" font-size="24" font-weight="700">PDF</text>`,
  },
  "pas-foto-studio": {
    accent: color.lilac,
    markup: `
      <rect x="766" y="138" width="228" height="296" rx="24" fill="${ink}" transform="translate(8 8)"/>
      <rect x="766" y="138" width="228" height="296" rx="24" fill="${paper}" stroke="${ink}" stroke-width="4"/>
      <rect x="786" y="158" width="188" height="236" rx="14" fill="#d93829" stroke="${ink}" stroke-width="3.5"/>
      <circle cx="880" cy="240" r="38" fill="${paper}" stroke="${ink}" stroke-width="3.5"/>
      <path d="M816 392c4-56 32-84 64-84s60 28 64 84Z" fill="${ink}"/>
      <rect x="1016" y="160" width="96" height="54" rx="15" fill="${paper}" stroke="${ink}" stroke-width="3.5"/>
      <text x="1064" y="195" text-anchor="middle" font-size="24" font-weight="700">3×4</text>
      <rect x="1016" y="232" width="96" height="54" rx="15" fill="${color.lime}" stroke="${ink}" stroke-width="3.5"/>
      <text x="1064" y="267" text-anchor="middle" font-size="24" font-weight="700">4×6</text>
      <rect x="1016" y="304" width="96" height="54" rx="15" fill="${color.green}" stroke="${ink}" stroke-width="3.5"/>
      <text x="1064" y="339" text-anchor="middle" font-size="24" font-weight="700">4R</text>
      <circle cx="834" cy="466" r="16" fill="#d93829" stroke="${ink}" stroke-width="3"/>
      <circle cx="880" cy="466" r="16" fill="#2264d1" stroke="${ink}" stroke-width="3"/>
      <circle cx="926" cy="466" r="16" fill="${paper}" stroke="${ink}" stroke-width="3"/>`,
  },
  "background-remover": {
    accent: color.lime,
    markup: `
      <defs>
        <pattern id="checker" width="24" height="24" patternUnits="userSpaceOnUse">
          <rect width="24" height="24" fill="${paper}"/>
          <rect width="12" height="12" fill="#dcdfd6"/>
          <rect x="12" y="12" width="12" height="12" fill="#dcdfd6"/>
        </pattern>
      </defs>
      <rect x="760" y="138" width="320" height="288" rx="26" fill="${ink}" transform="translate(7 7)"/>
      <rect x="760" y="138" width="320" height="288" rx="26" fill="url(#checker)" stroke="${ink}" stroke-width="4"/>
      <circle cx="920" cy="236" r="46" fill="${color.orange}" stroke="${ink}" stroke-width="4"/>
      <path d="M842 424c8-78 40-112 78-112s70 34 78 112Z" fill="${ink}"/>
      <rect x="788" y="400" width="264" height="58" rx="29" fill="${color.green}" stroke="${ink}" stroke-width="4"/>
      <text x="920" y="437" text-anchor="middle" font-size="21" font-weight="700">TRANSPARENT PNG</text>`,
  },
  "latex-editor": {
    accent: color.lime,
    markup: `
      <rect x="742" y="154" width="194" height="292" rx="22" fill="${ink}"/>
      <g font-family="Menlo, monospace" font-size="20" fill="${paper}">
        <text x="764" y="204" fill="${color.lime}">\\begin{eq}</text>
        <text x="764" y="246">E = mc^2</text>
        <text x="764" y="288" fill="${color.green}">\\int f(x)</text>
        <text x="764" y="330" fill="${color.orange}">\\frac{a}{b}</text>
        <text x="764" y="372" fill="${color.lime}">\\end{eq}</text>
      </g>
      <rect x="916" y="182" width="196" height="286" rx="22" fill="${paper}" stroke="${ink}" stroke-width="4"/>
      <text x="1014" y="266" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-size="44" font-weight="700">E = mc²</text>
      <text x="1014" y="346" text-anchor="middle" font-family="Georgia, serif" font-size="42">∫ f(x) dx</text>
      <rect x="962" y="392" width="104" height="44" rx="14" fill="${color.orange}" stroke="${ink}" stroke-width="3"/>
      <text x="1014" y="422" text-anchor="middle" font-size="22" font-weight="700">PDF</text>`,
  },
  "qr-code-generator": {
    accent: color.lime,
    markup: `
      <rect x="786" y="132" width="268" height="268" rx="26" fill="${ink}" transform="translate(8 8)"/>
      <rect x="786" y="132" width="268" height="268" rx="26" fill="${paper}" stroke="${ink}" stroke-width="4"/>
      <rect x="814" y="160" width="66" height="66" rx="10" fill="none" stroke="${ink}" stroke-width="10"/>
      <rect x="833" y="179" width="28" height="28" rx="4" fill="${ink}"/>
      <rect x="960" y="160" width="66" height="66" rx="10" fill="none" stroke="${ink}" stroke-width="10"/>
      <rect x="979" y="179" width="28" height="28" rx="4" fill="${ink}"/>
      <rect x="814" y="306" width="66" height="66" rx="10" fill="none" stroke="${ink}" stroke-width="10"/>
      <rect x="833" y="325" width="28" height="28" rx="4" fill="${ink}"/>
      <rect x="902" y="164" width="22" height="22" rx="4" fill="${ink}"/>
      <rect x="902" y="204" width="22" height="44" rx="4" fill="${ink}"/>
      <rect x="816" y="252" width="44" height="22" rx="4" fill="${ink}"/>
      <rect x="876" y="252" width="68" height="22" rx="4" fill="${color.orange}"/>
      <rect x="960" y="252" width="22" height="68" rx="4" fill="${ink}"/>
      <rect x="1000" y="252" width="26" height="26" rx="4" fill="${ink}"/>
      <rect x="904" y="304" width="38" height="38" rx="6" fill="${ink}"/>
      <rect x="992" y="316" width="34" height="56" rx="6" fill="${ink}"/>
      <rect x="904" y="354" width="66" height="18" rx="4" fill="${ink}"/>
      <rect x="802" y="426" width="112" height="52" rx="16" fill="${paper}" stroke="${ink}" stroke-width="4"/>
      <text x="858" y="460" text-anchor="middle" font-size="24" font-weight="700">PNG</text>
      <rect x="926" y="426" width="112" height="52" rx="16" fill="${color.green}" stroke="${ink}" stroke-width="4"/>
      <text x="982" y="460" text-anchor="middle" font-size="24" font-weight="700">SVG</text>`,
  },
  "screenshot-studio": {
    accent: color.lilac,
    markup: `
      <rect x="744" y="144" width="352" height="296" rx="26" fill="${ink}" transform="translate(8 8)"/>
      <rect x="744" y="144" width="352" height="296" rx="26" fill="${paper}" stroke="${ink}" stroke-width="4"/>
      <path d="M744 202h352" stroke="${ink}" stroke-width="3.5"/>
      <circle cx="776" cy="173" r="7" fill="${color.orange}" stroke="${ink}" stroke-width="2"/>
      <circle cx="802" cy="173" r="7" fill="${color.lime}" stroke="${ink}" stroke-width="2"/>
      <circle cx="828" cy="173" r="7" fill="${color.green}" stroke="${ink}" stroke-width="2"/>
      <rect x="774" y="230" width="184" height="72" rx="12" fill="${color.lime}" fill-opacity=".45" stroke="${color.orange}" stroke-width="4"/>
      <path d="M792 256h126M792 280h94" fill="none" stroke="${ink}" stroke-width="4.5" stroke-linecap="round"/>
      <rect x="774" y="330" width="166" height="26" rx="6" fill="${ink}"/>
      <path d="M774 382h230" fill="none" stroke="${ink}" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M1054 244l-64 56m0-34v34h34" fill="none" stroke="${color.orange}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`,
  },
  "regex-tester": {
    accent: color.green,
    markup: `
      <rect x="746" y="146" width="350" height="316" rx="26" fill="${ink}"/>
      <rect x="770" y="176" width="302" height="62" rx="16" fill="${paper}" stroke="${ink}" stroke-width="3"/>
      <text x="794" y="216" font-family="Menlo, monospace" font-size="26" font-weight="700" fill="${ink}">/[a-z0-9]+/<tspan fill="${color.orange}">gi</tspan></text>
      <rect x="770" y="266" width="136" height="44" rx="12" fill="${color.lime}"/>
      <text x="838" y="295" text-anchor="middle" font-family="Menlo, monospace" font-size="22" font-weight="700" fill="${ink}">match_1</text>
      <rect x="922" y="266" width="150" height="44" rx="12" fill="${color.green}"/>
      <text x="997" y="295" text-anchor="middle" font-family="Menlo, monospace" font-size="22" font-weight="700" fill="${ink}">group(2)</text>
      <rect x="770" y="332" width="188" height="44" rx="12" fill="${color.lilac}"/>
      <text x="864" y="361" text-anchor="middle" font-family="Menlo, monospace" font-size="22" font-weight="700" fill="${ink}">replace → ok</text>
      <text x="774" y="424" font-family="Menlo, monospace" font-size="20" fill="${color.lime}">3 matches · 0 errors</text>`,
  },
  "jwt-decoder": {
    accent: color.green,
    markup: `
      <rect x="746" y="142" width="350" height="332" rx="26" fill="${ink}"/>
      <rect x="772" y="172" width="298" height="50" rx="14" fill="${color.orange}"/>
      <text x="794" y="205" font-family="Menlo, monospace" font-size="21" font-weight="700" fill="${ink}">HEADER · HS256</text>
      <rect x="772" y="238" width="298" height="132" rx="16" fill="${paper}"/>
      <g font-family="Menlo, monospace" font-size="20" fill="${ink}">
        <text x="792" y="274">{ "sub": "user_42",</text>
        <text x="792" y="308">  "role": "admin",</text>
        <text x="792" y="342">  "exp": 1798123400 }</text>
      </g>
      <rect x="772" y="388" width="298" height="52" rx="14" fill="${color.lilac}"/>
      <text x="794" y="421" font-family="Menlo, monospace" font-size="21" font-weight="700" fill="${ink}">SIGNATURE · LOCAL</text>`,
  },
  "heic-to-jpg": {
    accent: color.lime,
    markup: `
      <rect x="752" y="144" width="336" height="270" rx="26" fill="${ink}"/>
      <defs><clipPath id="heicPhoto"><rect x="768" y="160" width="304" height="238" rx="16"/></clipPath></defs>
      <image x="768" y="160" width="304" height="238" preserveAspectRatio="xMidYMid slice"
        clip-path="url(#heicPhoto)" href="data:image/jpeg;base64,${landscape.toString("base64")}"/>
      <rect x="762" y="392" width="128" height="62" rx="17" fill="${paper}" stroke="${ink}" stroke-width="4"/>
      <text x="826" y="432" text-anchor="middle" font-size="27" font-weight="700">HEIC</text>
      <path d="M906 423h34m-12-12 12 12-12 12" fill="none" stroke="${ink}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="954" y="392" width="136" height="62" rx="17" fill="${color.orange}" stroke="${ink}" stroke-width="4"/>
      <text x="1022" y="432" text-anchor="middle" font-size="27" font-weight="700">JPG</text>`,
  },
  "image-to-text": {
    accent: color.lime,
    markup: `
      <rect x="746" y="152" width="176" height="252" rx="20" fill="${ink}"/>
      <path d="M774 196v-16h16m90 0h16v16m0 144v16h-16m-90 0h-16v-16" fill="none" stroke="${color.lime}" stroke-width="4" stroke-linecap="round"/>
      <path d="M768 274h132" stroke="${color.orange}" stroke-width="5" stroke-linecap="round"/>
      <text x="834" y="256" text-anchor="middle" font-size="38" font-weight="700" fill="${paper}">OCR</text>
      <path d="M932 278h24m-10-10 10 10-10 10" fill="none" stroke="${ink}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="966" y="152" width="152" height="252" rx="20" fill="${paper}" stroke="${ink}" stroke-width="4"/>
      <path d="M992 198h100M992 226h84M992 254h96M992 282h78M992 310h92" fill="none" stroke="${ink}" stroke-width="5" stroke-linecap="round"/>
      <rect x="984" y="340" width="116" height="36" rx="10" fill="${color.green}" stroke="${ink}" stroke-width="2.5"/>
      <text x="1042" y="364" text-anchor="middle" font-size="16" font-weight="700">TXT / DOCX</text>`,
  },
  "citation-generator": {
    accent: color.lime,
    markup: `
      <rect x="752" y="142" width="336" height="328" rx="26" fill="${ink}" transform="translate(8 8)"/>
      <rect x="752" y="142" width="336" height="328" rx="26" fill="${paper}" stroke="${ink}" stroke-width="4"/>
      <rect x="780" y="172" width="88" height="40" rx="12" fill="${color.orange}" stroke="${ink}" stroke-width="3"/>
      <text x="824" y="199" text-anchor="middle" font-size="19" font-weight="700">APA 7</text>
      <rect x="880" y="172" width="88" height="40" rx="12" fill="${color.lilac}" stroke="${ink}" stroke-width="3"/>
      <text x="924" y="199" text-anchor="middle" font-size="19" font-weight="700">MLA 9</text>
      <rect x="980" y="172" width="80" height="40" rx="12" fill="${color.green}" stroke="${ink}" stroke-width="3"/>
      <text x="1020" y="199" text-anchor="middle" font-size="19" font-weight="700">IEEE</text>
      <text x="782" y="274" font-family="Georgia, serif" font-size="68" font-weight="700" fill="${ink}">“</text>
      <path d="M828 258h224M828 286h196M784 328h268M814 356h218M814 384h174" fill="none" stroke="${ink}" stroke-width="5" stroke-linecap="round"/>
      <text x="784" y="438" font-family="Menlo, monospace" font-size="19" fill="${color.muted}">DOI · ISBN · BibTeX · RIS</text>`,
  },
  "invoice-generator": {
    accent: color.orange,
    markup: `
      <rect x="782" y="122" width="276" height="366" rx="24" fill="${ink}" transform="translate(8 8)"/>
      <rect x="782" y="122" width="276" height="366" rx="24" fill="${paper}" stroke="${ink}" stroke-width="4"/>
      <text x="812" y="174" font-size="28" font-weight="700">INVOICE</text>
      <rect x="966" y="148" width="64" height="34" rx="10" fill="${color.lime}" stroke="${ink}" stroke-width="2.5"/>
      <text x="998" y="172" text-anchor="middle" font-size="18" font-weight="700">PDF</text>
      <path d="M812 204h218" stroke="${ink}" stroke-opacity=".22" stroke-width="2.5"/>
      <path d="M812 242h130M978 242h52M812 282h146M978 282h52M812 322h112M978 322h52" fill="none" stroke="${ink}" stroke-width="5" stroke-linecap="round"/>
      <rect x="812" y="366" width="218" height="62" rx="16" fill="${color.green}" stroke="${ink}" stroke-width="3.5"/>
      <text x="921" y="405" text-anchor="middle" font-family="Menlo, monospace" font-size="22" font-weight="700">IDR · USD · EUR</text>`,
  },
};

function renderHubPanelMarkup(countLabel, items, footerLabel) {
  const rows = items.slice(0, 3).map((label, index) => {
    const y = 186 + index * 96;
    const text = escapeXml(truncateLabel(label, 19));
    return `
      <rect x="738" y="${y}" width="364" height="76" rx="20" fill="${ink}" transform="translate(5 5)"/>
      <rect x="738" y="${y}" width="364" height="76" rx="20" fill="${paper}" stroke="${ink}" stroke-width="3.5"/>
      <text x="764" y="${y + 46}" font-size="21" font-weight="700" fill="${ink}">${text}</text>
      <circle cx="1068" cy="${y + 38}" r="16" fill="${ink}"/>
      <path d="M1062 ${y + 38}h12m-5-5 5 5-5 5" fill="none" stroke="${paper}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`;
  });

  return `
    <rect x="738" y="108" width="186" height="48" rx="24" fill="${ink}"/>
    <text x="831" y="140" text-anchor="middle" font-size="22" font-weight="700" fill="${paper}">${escapeXml(countLabel)}</text>
    ${rows.join("\n")}
    <rect x="738" y="492" width="364" height="44" rx="22" fill="${paper}" fill-opacity=".9" stroke="${ink}" stroke-width="2.5"/>
    <text x="920" y="521" text-anchor="middle" font-size="19" font-weight="700" fill="${ink}">${escapeXml(footerLabel)}</text>`;
}

function renderStudentDashboardMarkup(locale) {
  const header = locale === "id" ? "HARI INI · AKADEMIK" : "TODAY · ACADEMIC";
  const row1 = locale === "id" ? "Kalkulus II · 09:00" : "Calculus II · 09:00";
  const row2 = locale === "id" ? "Laporan Lab · Besok" : "Lab Report · Tomorrow";
  const gpaLabel = locale === "id" ? "Progres IPK" : "GPA Progress";

  return `
    <rect x="736" y="114" width="368" height="402" rx="28" fill="${ink}" transform="translate(7 7)"/>
    <rect x="736" y="114" width="368" height="402" rx="28" fill="${paper}" stroke="${ink}" stroke-width="4"/>
    <text x="768" y="162" font-size="18" font-weight="700" letter-spacing="1" fill="${color.muted}">${escapeXml(header)}</text>
    <rect x="766" y="186" width="308" height="72" rx="16" fill="${color.lime}" stroke="${ink}" stroke-width="3"/>
    <text x="790" y="230" font-size="23" font-weight="700" fill="${ink}">${escapeXml(row1)}</text>
    <rect x="766" y="276" width="308" height="72" rx="16" fill="${color.orange}" stroke="${ink}" stroke-width="3"/>
    <text x="790" y="320" font-size="23" font-weight="700" fill="${ink}">${escapeXml(row2)}</text>
    <rect x="766" y="368" width="308" height="114" rx="18" fill="${ink}"/>
    <text x="792" y="408" font-size="20" font-weight="700" fill="${paper}">${escapeXml(gpaLabel)}</text>
    <text x="1048" y="408" text-anchor="end" font-family="Menlo, monospace" font-size="24" font-weight="700" fill="${color.lime}">3.85</text>
    <rect x="792" y="432" width="256" height="22" rx="11" fill="#32332d"/>
    <rect x="792" y="432" width="214" height="22" rx="11" fill="${color.green}"/>`;
}

async function renderCard({ outPath, width, height, accent, headline, caption, markup }) {
  const hSize = headlineFontSize(headline);
  const lineGap = Math.round(hSize * 1.12);
  const cSize = captionFontSize(caption);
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
      <text x="64" y="265" font-size="${hSize}" font-weight="700" letter-spacing="-2.6">${escapeXml(headline[0])}</text>
      <text x="64" y="${265 + lineGap}" font-size="${hSize}" font-weight="700" letter-spacing="-2.6">${escapeXml(headline[1])}</text>
      <text x="68" y="421" font-size="${cSize}">${escapeXml(caption)}</text>
      <text x="68" y="550" font-size="20" fill="${color.muted}">ramupod.com</text>
      ${markup}
    </g>
  </svg>`;
  await sharp(Buffer.from(svg))
    .jpeg({ quality: 88, chromaSubsampling: "4:4:4", mozjpeg: true })
    .toFile(new URL(outPath.slice(1), publicDir).pathname);
}

let generated = 0;

// 1. Flagship Tools (20 tools × 2 locales = 40 JPEGs)
for (const [slug, definition] of Object.entries(toolSocialPreviews)) {
  const artwork = toolArt[slug];
  if (!artwork) throw new Error(`Missing OG artwork for tool: ${slug}`);
  for (const locale of ["en", "id"]) {
    const preview = getToolSocialPreview(slug, locale);
    if (!preview) throw new Error(`Missing tool preview resolver: ${slug}`);
    const { headline, caption } = definition[locale];
    await renderCard({
      outPath: preview.path,
      width: preview.width,
      height: preview.height,
      accent: artwork.accent,
      headline,
      caption,
      markup: artwork.markup,
    });
    generated++;
  }
}

// 2. Audience Hubs (4 audiences × 2 locales = 8 JPEGs)
for (const [slug, definition] of Object.entries(audienceSocialPreviews)) {
  const audience = audienceToolkits.find((entry) => entry.slug === slug);
  if (!audience) throw new Error(`Unknown audience slug: ${slug}`);
  for (const locale of ["en", "id"]) {
    const preview = getAudienceSocialPreview(slug, locale);
    if (!preview) throw new Error(`Missing audience preview resolver: ${slug}`);
    const { headline, caption } = definition[locale];
    const countLabel =
      locale === "id"
        ? `${audience.tools.length} ALAT`
        : `${audience.tools.length} TOOLS`;
    const footerLabel =
      locale === "id" ? "Gratis · Berjalan di browser" : "Free · Runs in your browser";
    const topTools = audience.tools.slice(0, 3).map((t) => toolCopy(t, locale).name);
    await renderCard({
      outPath: preview.path,
      width: preview.width,
      height: preview.height,
      accent: accentMap[definition.accent],
      headline,
      caption,
      markup: renderHubPanelMarkup(countLabel, topTools, footerLabel),
    });
    generated++;
  }
}

// 3. Category Hubs (13 categories × 2 locales = 26 JPEGs)
for (const [slug, definition] of Object.entries(categorySocialPreviews)) {
  const category = toolCategories.find((entry) => entry.slug === slug);
  if (!category) throw new Error(`Unknown category slug: ${slug}`);
  for (const locale of ["en", "id"]) {
    const preview = getCategorySocialPreview(slug, locale);
    if (!preview) throw new Error(`Missing category preview resolver: ${slug}`);
    const { headline, caption } = definition[locale];
    const countLabel =
      locale === "id"
        ? `${category.tools.length} ALAT`
        : `${category.tools.length} TOOLS`;
    const footerLabel =
      locale === "id"
        ? "Tanpa akun · 100% di browser"
        : "No account · 100% browser-based";
    const topTools = category.tools.slice(0, 3).map((t) => toolCopy(t, locale).name);
    await renderCard({
      outPath: preview.path,
      width: preview.width,
      height: preview.height,
      accent: accentMap[definition.accent],
      headline,
      caption,
      markup: renderHubPanelMarkup(countLabel, topTools, footerLabel),
    });
    generated++;
  }
}

// 4. Special Pages (/student-dashboard × 2 locales = 2 JPEGs)
for (const [slug, definition] of Object.entries(pageSocialPreviews)) {
  for (const locale of ["en", "id"]) {
    const preview = getPageSocialPreview(slug, locale);
    if (!preview) throw new Error(`Missing page preview resolver: ${slug}`);
    const { headline, caption } = definition[locale];
    await renderCard({
      outPath: preview.path,
      width: preview.width,
      height: preview.height,
      accent: accentMap[definition.accent],
      headline,
      caption,
      markup: renderStudentDashboardMarkup(locale),
    });
    generated++;
  }
}

console.log(`Generated ${generated} social preview JPEGs in public/previews/social/.`);
