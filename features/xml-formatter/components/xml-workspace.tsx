"use client";

import React, { useMemo, useState } from "react";
import { Code2, Copy, CheckCircle2, AlertTriangle } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { useI18n } from "@/lib/i18n/context";
import { formatXml, minifyXml, validateXml } from "../lib/xml";
import s from "../styles.module.css";

const copyByLocale = {
  en: {
    invalidXml: "Invalid XML.",
    title: "XML Formatter & Validator",
    formatSpaces: (n: number) => `Format (${n} spaces)`,
    minify: "Minify",
    xmlCopied: "XML copied.",
    copyOutput: "Copy Output",
    wellFormed: "Well-formed XML",
    lineCol: (line: number, col: number | undefined) => `Line ${line}:${col ?? 0} — `,
    xmlInputAria: "XML input",
    xmlOutputAria: "Formatted XML output",
  },
  id: {
    invalidXml: "XML tidak valid.",
    title: "Pemformat & Validator XML",
    formatSpaces: (n: number) => `Format (${n} spasi)`,
    minify: "Perkecil (Minify)",
    xmlCopied: "XML berhasil disalin.",
    copyOutput: "Salin Hasil",
    wellFormed: "XML valid",
    lineCol: (line: number, col: number | undefined) => `Baris ${line}:${col ?? 0} — `,
    xmlInputAria: "Input XML",
    xmlOutputAria: "Hasil XML terformat",
  },
} as const;

const SAMPLE_XML = `<?xml version="1.0" encoding="UTF-8"?>
<catalog><book id="bk101"><author>Gambardella, Matthew</author><title>XML Developer's Guide</title><price>44.95</price></book></catalog>`;

export function XmlWorkspace() {
  const { locale } = useI18n();
  const copy = copyByLocale[locale];
  const [input, setInput] = useState(SAMPLE_XML);
  const [output, setOutput] = useState(() => formatXml(SAMPLE_XML, 2));
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const validation = useMemo(() => validateXml(input), [input]);

  const handleFormat = (spaces: number) => {
    try {
      setOutput(formatXml(input, spaces));
      trackToolUsed("xml-formatter");
    } catch (err) {
      showSnackbar(err instanceof Error ? err.message : copy.invalidXml, "error");
    }
  };

  const handleMinify = () => {
    try {
      setOutput(minifyXml(input));
      trackToolUsed("xml-formatter");
    } catch (err) {
      showSnackbar(err instanceof Error ? err.message : copy.invalidXml, "error");
    }
  };

  return (
    <div className={s.shell}>
      <ToolHeader
        title={copy.title}
        toolSlug="xml-formatter"
        icon={<Code2 size={22} />}
      />

      <section className={s.card}>
        <div className={s.toolbar}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <ActionButton variant="primary" onClick={() => handleFormat(2)}>
              {copy.formatSpaces(2)}
            </ActionButton>
            <ActionButton variant="secondary" onClick={() => handleFormat(4)}>
              {copy.formatSpaces(4)}
            </ActionButton>
            <ActionButton variant="secondary" onClick={handleMinify}>
              {copy.minify}
            </ActionButton>
          </div>

          <ActionButton
            variant="secondary"
            disabled={!output}
            onClick={async () => {
              await navigator.clipboard.writeText(output);
              showSnackbar(copy.xmlCopied, "success");
            }}
          >
            <Copy size={14} /> {copy.copyOutput}
          </ActionButton>
        </div>

        <div className={validation.valid ? s.statusOk : s.statusErr}>
          {validation.valid ? (
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <CheckCircle2 size={15} /> {copy.wellFormed}
            </span>
          ) : (
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <AlertTriangle size={15} />
              {validation.line ? copy.lineCol(validation.line, validation.col) : ""}
              {validation.errorMessage}
            </span>
          )}
        </div>

        <div className={s.grid2}>
          <textarea
            className={s.textarea}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            aria-label={copy.xmlInputAria}
          />
          <textarea
            className={s.textarea}
            readOnly
            value={output}
            aria-label={copy.xmlOutputAria}
          />
        </div>
      </section>

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
