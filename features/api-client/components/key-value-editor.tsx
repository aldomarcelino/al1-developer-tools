"use client";

import React from "react";
import { Plus, Trash2 } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { Checkbox } from "@/components/ui/checkbox";
import { TextField } from "@/components/ui/text-field";
import { createEmptyRow } from "../lib/request-engine";
import type { KeyValueRow } from "../lib/types";
import styles from "../styles.module.css";

export interface KeyValueSuggestion {
  key: string;
  value: string;
}

export interface KeyValueEditorProps {
  rows: KeyValueRow[];
  onChange: (next: KeyValueRow[]) => void;
  keyPlaceholder: string;
  valuePlaceholder: string;
  addLabel: string;
  removeLabel: string;
  enableRowAria: string;
  suggestions?: readonly KeyValueSuggestion[];
  suggestionsLabel?: string;
}

export function KeyValueEditor({
  rows,
  onChange,
  keyPlaceholder,
  valuePlaceholder,
  addLabel,
  removeLabel,
  enableRowAria,
  suggestions,
  suggestionsLabel,
}: KeyValueEditorProps) {
  const handleRowChange = (id: string, patch: Partial<KeyValueRow>) => {
    onChange(rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };

  const handleRemove = (id: string) => {
    const remaining = rows.filter((row) => row.id !== id);
    onChange(remaining.length > 0 ? remaining : [createEmptyRow()]);
  };

  const handleAdd = (key = "", value = "") => {
    const hasOnlyEmpty =
      rows.length === 1 && !rows[0].key.trim() && !rows[0].value.trim();
    if (key && hasOnlyEmpty) {
      onChange([{ ...rows[0], key, value, enabled: true }]);
      return;
    }
    onChange([...rows, createEmptyRow(key, value, true)]);
  };

  return (
    <div className={styles.kvStack}>
      {rows.map((row) => (
        <div key={row.id} className={styles.kvRow}>
          <Checkbox
            checked={row.enabled}
            aria-label={enableRowAria}
            onChange={(ev) => handleRowChange(row.id, { enabled: ev.target.checked })}
          />
          <TextField
            standalone
            mono
            variant="compact"
            placeholder={keyPlaceholder}
            aria-label={keyPlaceholder}
            value={row.key}
            onChange={(ev) => handleRowChange(row.id, { key: ev.target.value })}
          />
          <div className={styles.kvValueCell}>
            <TextField
              standalone
              mono
              variant="compact"
              placeholder={valuePlaceholder}
              aria-label={valuePlaceholder}
              value={row.value}
              onChange={(ev) => handleRowChange(row.id, { value: ev.target.value })}
            />
          </div>
          <ActionButton
            size="sm"
            iconOnly
            dangerHover
            title={removeLabel}
            aria-label={removeLabel}
            onClick={() => handleRemove(row.id)}
          >
            <Trash2 size={14} aria-hidden="true" />
          </ActionButton>
        </div>
      ))}

      <div className={styles.kvActions}>
        <ActionButton size="sm" variant="secondary" onClick={() => handleAdd()}>
          <Plus size={14} aria-hidden="true" />
          {addLabel}
        </ActionButton>
      </div>

      {suggestions && suggestions.length > 0 ? (
        <div className={styles.suggestionBox}>
          {suggestionsLabel ? (
            <span className={styles.suggestionLabel}>{suggestionsLabel}</span>
          ) : null}
          {suggestions.map((item) => (
            <button
              key={`${item.key}:${item.value}`}
              type="button"
              className={styles.suggestionChip}
              onClick={() => handleAdd(item.key, item.value)}
            >
              <Plus size={11} aria-hidden="true" />
              {item.key}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
