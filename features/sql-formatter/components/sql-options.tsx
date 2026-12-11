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
  const { t } = useI18n();
  const c = t.sqlFormatter.options;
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
        options={[...c.caseOptions]}
        ariaLabel={c.casingAria}
      />

      <CustomSelect
        label={c.indentLabel}
        value={indent}
        onChange={(val) => setIndent(val)}
        options={[...c.indentOptions]}
        ariaLabel={c.indentAria}
      />
    </div>
  );
}
