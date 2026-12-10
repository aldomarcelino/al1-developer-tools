"use client";

import { SearchableSelect } from "@/components/ui/searchable-select";
import { useI18n } from "@/lib/i18n/context";
import { dataTypes, type DataType } from "../lib/schema";

const copyByLocale = {
  en: {
    unnamedField: "unnamed field",
    ariaLabel: (name: string) => `Data type for ${name}`,
    searchLabel: (name: string) => `Search data types for ${name}`,
    searchPlaceholder: "Search data types…",
    emptyMessage: "No matching types.",
  },
  id: {
    unnamedField: "kolom tanpa nama",
    ariaLabel: (name: string) => `Tipe data untuk ${name}`,
    searchLabel: (name: string) => `Cari tipe data untuk ${name}`,
    searchPlaceholder: "Cari tipe data…",
    emptyMessage: "Tidak ada tipe yang cocok.",
  },
} as const;

const options = dataTypes.map(([value, label, group]) => ({ value, label, group }));

export function DataTypePicker({
  value,
  onChange,
  fieldName,
}: {
  value: DataType;
  onChange: (value: DataType) => void;
  fieldName: string;
}) {
  const { locale } = useI18n();
  const copy = copyByLocale[locale];
  const name = fieldName || copy.unnamedField;
  return (
    <SearchableSelect
      value={value}
      onChange={onChange}
      options={options}
      ariaLabel={copy.ariaLabel(name)}
      searchLabel={copy.searchLabel(name)}
      searchPlaceholder={copy.searchPlaceholder}
      emptyMessage={copy.emptyMessage}
    />
  );
}
