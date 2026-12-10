"use client";
import { CustomSelect, type SelectOption } from "@/components/ui/custom-select";
import { useI18n } from "@/lib/i18n/context";
import type { SqlDialect, KeywordCase } from "../lib/sql";

const dialectOptions: SelectOption[] = [
  { value: "postgresql", label: "PostgreSQL" },
  { value: "mysql", label: "MySQL" },
  { value: "sqlite", label: "SQLite" },
  { value: "standard", label: "Standard SQL" },
];

const copyByLocale = {
  en: {
    dialectLabel: "Dialect",
    dialectAria: "SQL Dialect",
    casingLabel: "Casing",
    casingAria: "Keyword Casing",
    indentLabel: "Indent",
    indentAria: "Indentation Size",
    caseOptions: [
      { value: "upper", label: "UPPERCASE" },
      { value: "lower", label: "lowercase" },
      { value: "preserve", label: "Preserve" },
    ] as SelectOption[],
    indentOptions: [
      { value: "2", label: "2 Spaces" },
      { value: "4", label: "4 Spaces" },
      { value: "tab", label: "Tabs" },
    ] as SelectOption[],
  },
  id: {
    dialectLabel: "Dialek",
    dialectAria: "Dialek SQL",
    casingLabel: "Huruf",
    casingAria: "Format Huruf Keyword",
    indentLabel: "Indentasi",
    indentAria: "Ukuran Indentasi",
    caseOptions: [
      { value: "upper", label: "KAPITAL" },
      { value: "lower", label: "huruf kecil" },
      { value: "preserve", label: "Pertahankan" },
    ] as SelectOption[],
    indentOptions: [
      { value: "2", label: "2 Spasi" },
      { value: "4", label: "4 Spasi" },
      { value: "tab", label: "Tab" },
    ] as SelectOption[],
  },
} as const;

export function SqlOptions({
  dialect,
  keywordCase,
  indent,
  setDialect,
  setKeywordCase,
  setIndent,
}: {
  dialect: SqlDialect;
  keywordCase: KeywordCase;
  indent: string;
  setDialect: (value: SqlDialect) => void;
  setKeywordCase: (value: KeywordCase) => void;
  setIndent: (value: string) => void;
}) {
  const { locale } = useI18n();
  const c = copyByLocale[locale];
  return (
    <div className="toolbar-group" style={{ alignItems: "center", flexWrap: "wrap" }}>
      <CustomSelect
        label={c.dialectLabel}
        value={dialect}
        onChange={(val) => setDialect(val as SqlDialect)}
        options={dialectOptions}
        ariaLabel={c.dialectAria}
      />

      <CustomSelect
        label={c.casingLabel}
        value={keywordCase}
        onChange={(val) => setKeywordCase(val as KeywordCase)}
        options={c.caseOptions}
        ariaLabel={c.casingAria}
      />

      <CustomSelect
        label={c.indentLabel}
        value={indent}
        onChange={(val) => setIndent(val)}
        options={c.indentOptions}
        ariaLabel={c.indentAria}
      />
    </div>
  );
}
