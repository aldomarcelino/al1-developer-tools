"use client";

import { SearchableSelect } from "@/components/ui/searchable-select";
import { useI18n } from "@/lib/i18n/context";
import { dataTypes, type DataType } from "../lib/schema";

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
  const { t } = useI18n();
  const copy = t.fakeData.picker;
  const name = fieldName || copy.unnamedField;
  return (
    <SearchableSelect
      value={value}
      onChange={onChange}
      options={options}
      ariaLabel={copy.ariaLabel.replace("{name}", name)}
      searchLabel={copy.searchLabel.replace("{name}", name)}
      searchPlaceholder={copy.searchPlaceholder}
      emptyMessage={copy.emptyMessage}
    />
  );
}
