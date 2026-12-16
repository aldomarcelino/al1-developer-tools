import type { SupportedLanguage } from "../../../lib/code-tokenizer.ts";
import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import {
  CODE_SAMPLE_ACCENTS,
  DEFAULT_CUSTOM_BACKGROUND,
} from "./code-to-image-palettes.ts";

export type ThemeId =
  | "one-dark"
  | "dracula"
  | "night-owl"
  | "tokyo-night"
  | "github-dark"
  | "monokai"
  | "nord"
  | "vesper"
  | "github-light"
  | "solarized-light";

export type BackgroundId =
  | "palette"
  | "hyper"
  | "sunset"
  | "cosmic"
  | "emerald"
  | "ocean"
  | "flamingo"
  | "borealis"
  | "neon"
  | "midnight"
  | "peach"
  | "charcoal"
  | "custom"
  | "transparent";

export type WindowStyle = "macos" | "windows" | "minimal" | "none";
export type AspectRatio = "auto" | "16:9" | "1:1" | "4:5";
export type ShadowOption = "none" | "soft" | "medium" | "dramatic" | "glow";

export interface CodeTheme {
  id: ThemeId;
  name: string;
  isDark: boolean;
  background: string;
  headerBackground: string;
  headerBorder: string;
  foreground: string;
  keyword: string;
  string: string;
  number: string;
  comment: string;
  function: string;
  variable: string;
  operator: string;
  punctuation: string;
  type: string;
  tag: string;
  attribute: string;
  lineHighlight: string;
  lineNumber: string;
}

export interface BackgroundPreset {
  id: BackgroundId;
  name: string;
  css: string;
  stops: [string, string, ...string[]];
  angle: number;
  preview: string;
}

export interface CodeToImageSettings {
  code: string;
  language: SupportedLanguage;
  theme: ThemeId;
  background: BackgroundId;
  customBackground?: string;
  title: string;
  showWindowHeader: boolean;
  windowStyle: WindowStyle;
  showLineNumbers: boolean;
  startLineNumber: number;
  autoWrap?: boolean;
  padding: number;
  borderRadius: number;
  fontSize: number;
  fontFamily: "jetbrains" | "fira" | "mono";
  shadow: ShadowOption;
  aspectRatio: AspectRatio;
  watermark: string;
  showWatermark: boolean;
  scale: 1 | 2 | 3;
}

export const LANGUAGE_OPTIONS: { value: SupportedLanguage; label: string }[] = [
  { value: "typescript", label: "TypeScript (TS / TSX)" },
  { value: "javascript", label: "JavaScript (JS / JSX)" },
  { value: "python", label: "Python" },
  { value: "html", label: "HTML / XML" },
  { value: "css", label: "CSS / SCSS" },
  { value: "sql", label: "SQL" },
  { value: "json", label: "JSON" },
  { value: "yaml", label: "YAML" },
  { value: "bash", label: "Bash / Shell" },
  { value: "rust", label: "Rust" },
  { value: "go", label: "Go" },
  { value: "c", label: "C / C++" },
  { value: "java", label: "Java" },
  { value: "markdown", label: "Markdown" },
  { value: "plaintext", label: "Plain Text" },
];

export { THEMES, BACKGROUND_PRESETS } from "./code-to-image-palettes.ts";

export const CODE_TEMPLATES: Record<
  string,
  { title: string; language: SupportedLanguage; code: string }
> = {
  react: {
    title: "useDebounce.ts",
    language: "typescript",
    code: `import { useEffect, useState } from "react";

export function useDebounce<T>(value: T, delay = 350): T {
  const [debounced, setDebounced] = useState<T>(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}`,
  },
  python: {
    title: "fastapi_app.py",
    language: "python",
    code: `from fastapi import FastAPI, HTTPException
import httpx

app = FastAPI(title="Weather API")

@app.get("/weather/{city}")
async def get_weather(city: str):
    async with httpx.AsyncClient() as client:
        res = await client.get(f"https://api.weather.com/v1/{city}")
        if res.status_code != 200:
            raise HTTPException(status_code=404, detail="City not found")
        return res.json()`,
  },
  sql: {
    title: "monthly_revenue.sql",
    language: "sql",
    code: `SELECT 
    DATE_TRUNC('month', created_at) AS order_month,
    COUNT(DISTINCT user_id) AS active_customers,
    SUM(total_amount) AS total_revenue,
    ROUND(AVG(total_amount), 2) AS avg_order_value
FROM orders
WHERE status = 'completed'
GROUP BY 1
HAVING SUM(total_amount) > 10000
ORDER BY 1 DESC;`,
  },
  rust: {
    title: "token_bucket.rs",
    language: "rust",
    code: `pub struct RateLimiter {
    capacity: usize,
    tokens: usize,
    last_refill: Instant,
}

impl RateLimiter {
    pub fn try_acquire(&mut self) -> bool {
        self.refill();
        if self.tokens > 0 {
            self.tokens -= 1;
            true
        } else {
            false
        }
    }
}`,
  },
  css: {
    title: "glow-button.css",
    language: "css",
    code: `.glow-button {
  display: inline-flex;
  align-items: center;
  padding: 12px 24px;
  border-radius: 9999px;
  background: linear-gradient(135deg, ${CODE_SAMPLE_ACCENTS.start}, ${CODE_SAMPLE_ACCENTS.end});
  color: ${BRAND_COLORS.white};
  font-weight: 600;
  box-shadow: 0 0 25px rgba(99, 102, 241, 0.5);
  transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1);
}

.glow-button:hover {
  transform: translateY(-2px) scale(1.02);
}`,
  },
};

export const DEFAULT_SETTINGS: CodeToImageSettings = {
  code: CODE_TEMPLATES.react.code,
  language: "typescript",
  theme: "one-dark",
  background: "palette",
  customBackground: DEFAULT_CUSTOM_BACKGROUND,
  title: "useDebounce.ts",
  showWindowHeader: true,
  windowStyle: "macos",
  showLineNumbers: true,
  startLineNumber: 1,
  autoWrap: true,
  padding: 48,
  borderRadius: 16,
  fontSize: 14,
  fontFamily: "jetbrains",
  shadow: "medium",
  aspectRatio: "auto",
  watermark: "Ramupod",
  showWatermark: false,
  scale: 2,
};
