"use client";

import React, { useMemo, useState } from "react";
import { SearchCode, Copy } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { useI18n } from "@/lib/i18n/context";
import { evaluateJsonPath, inferJsonSchema } from "../lib/jsonpath";
import s from "../styles.module.css";

const copyByLocale = {
  en: {
    invalidInput: "Invalid input.",
    title: "JSONPath Tester & JSON Schema Generator",
    jsonpathQuery: "JSONPath Query",
    inferSchema: "Infer JSON Schema",
    outputCopied: "Output copied.",
    copyOutput: "Copy Output",
    pathAria: "JSONPath expression",
    jsonInputAria: "JSON input",
    outputAria: "Query or schema output",
  },
  id: {
    invalidInput: "Input tidak valid.",
    title: "Penguji JSONPath & Generator JSON Schema",
    jsonpathQuery: "Kueri JSONPath",
    inferSchema: "Buat JSON Schema",
    outputCopied: "Hasil berhasil disalin.",
    copyOutput: "Salin Hasil",
    pathAria: "Ekspresi JSONPath",
    jsonInputAria: "Input JSON",
    outputAria: "Hasil kueri atau skema",
  },
} as const;

const SAMPLE_JSON = `{
  "store": {
    "book": [
      { "title": "Sayings of the Century", "price": 8.95 },
      { "title": "Sword of Honour", "price": 12.99 }
    ],
    "bicycle": { "color": "red", "price": 19.95 }
  }
}`;

export function JsonPathWorkspace() {
  const { locale } = useI18n();
  const copy = copyByLocale[locale];
  const [mode, setMode] = useState<"jsonpath" | "schema">("jsonpath");
  const [jsonInput, setJsonInput] = useState(SAMPLE_JSON);
  const [pathExpr, setPathExpr] = useState("$.store.book[*].title");
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const output = useMemo(() => {
    try {
      const data = JSON.parse(jsonInput);
      if (mode === "schema") {
        return { text: JSON.stringify(inferJsonSchema(data), null, 2), error: null };
      }
      const matches = evaluateJsonPath(data, pathExpr);
      return { text: JSON.stringify(matches, null, 2), error: null };
    } catch (err) {
      return { text: "", error: err instanceof Error ? err.message : copy.invalidInput };
    }
  }, [jsonInput, mode, pathExpr, copy.invalidInput]);

  return (
    <div className={s.shell}>
      <ToolHeader
        title={copy.title}
        toolSlug="json-path"
        icon={<SearchCode size={22} />}
      />

      <section className={s.card}>
        <div className={s.row} style={{ justifyContent: "space-between" }}>
          <div className={s.chips}>
            <button
              type="button"
              className={`${s.chip} ${mode === "jsonpath" ? s.chipActive : ""}`}
              onClick={() => setMode("jsonpath")}
            >
              {copy.jsonpathQuery}
            </button>
            <button
              type="button"
              className={`${s.chip} ${mode === "schema" ? s.chipActive : ""}`}
              onClick={() => setMode("schema")}
            >
              {copy.inferSchema}
            </button>
          </div>

          <ActionButton
            variant="secondary"
            disabled={!output.text}
            onClick={async () => {
              await navigator.clipboard.writeText(output.text);
              trackToolUsed("json-path");
              showSnackbar(copy.outputCopied, "success");
            }}
          >
            <Copy size={14} /> {copy.copyOutput}
          </ActionButton>
        </div>

        {mode === "jsonpath" && (
          <input
            className={s.input}
            value={pathExpr}
            onChange={(e) => {
              setPathExpr(e.target.value);
              trackToolUsed("json-path");
            }}
            placeholder="$.store.book[*].title"
            aria-label={copy.pathAria}
          />
        )}

        {output.error && (
          <p style={{ color: "var(--error)", fontSize: "0.84rem", margin: 0 }}>{output.error}</p>
        )}

        <div className={s.grid2}>
          <textarea
            className={s.textarea}
            value={jsonInput}
            onChange={(e) => setJsonInput(e.target.value)}
            aria-label={copy.jsonInputAria}
          />
          <textarea
            className={s.textarea}
            readOnly
            value={output.text}
            aria-label={copy.outputAria}
          />
        </div>
      </section>

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
