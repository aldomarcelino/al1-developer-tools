"use client";

import { useState } from "react";
import { InlineTitleInput } from "@/components/ui/inline-title-input";
import { useI18n } from "@/lib/i18n/context";
import styles from "../styles.module.css";

export function ArchiveFilename({
  name,
  original,
  overridden,
  invalid,
  disabled,
  onChange,
}: {
  name: string;
  original: string;
  overridden: boolean;
  invalid: boolean;
  disabled: boolean;
  onChange: (name: string | null) => void;
}) {
  const {
    t: { zipTool: copy },
  } = useI18n();
  // Keep live duplicate checks while allowing Escape to restore automatic naming.
  const [editing, setEditing] = useState<{ previous: string | null } | null>(null);
  const start = () => setEditing({ previous: overridden ? name : null });
  const label = copy.renameEntryAria.replace("{name}", () => original);
  if (!editing)
    return (
      <button
        type="button"
        className={styles.filenameLabel}
        disabled={disabled}
        title={copy.renameEntryHint}
        aria-keyshortcuts="F2"
        onDoubleClick={start}
        onClick={(event) => {
          if (event.detail === 0) start();
        }}
        onKeyDown={(event) => {
          if (event.key === "F2") {
            event.preventDefault();
            start();
          }
        }}
      >
        {name.trim() ? name : copy.emptyName}
      </button>
    );
  return (
    <InlineTitleInput
      size="sm"
      mono
      autoFocus
      aria-label={label}
      aria-invalid={invalid}
      value={name}
      disabled={disabled}
      maxLength={255}
      onFocus={(event) => {
        const dot = name.lastIndexOf(".");
        event.currentTarget.setSelectionRange(0, dot > 0 ? dot : name.length);
      }}
      onChange={(event) => onChange(event.target.value)}
      onBlur={() => setEditing(null)}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return;
        if (event.key === "Escape" || event.key === "Enter") {
          event.preventDefault();
          if (event.key === "Escape") onChange(editing.previous);
          setEditing(null);
        }
      }}
    />
  );
}
