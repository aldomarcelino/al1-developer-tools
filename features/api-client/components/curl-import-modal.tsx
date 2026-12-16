"use client";

import React, { useState } from "react";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { TextAreaField } from "@/components/ui/text-field";
import { useI18n } from "@/lib/i18n/context";
import { importFromCurlCommand } from "../lib/snippets";
import type { ApiRequestConfig } from "../lib/types";
import styles from "../styles.module.css";

export interface CurlImportModalProps {
  open: boolean;
  onClose: () => void;
  onImport: (config: ApiRequestConfig, warnings: string[]) => void;
}

export function CurlImportModal({ open, onClose, onImport }: CurlImportModalProps) {
  const { t } = useI18n();
  const c = t.apiClient.curlModal;
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleImport = () => {
    const result = importFromCurlCommand(input);
    if (result.error || !result.config) {
      setError(result.error ?? c.parseError);
      return;
    }
    setError(null);
    setInput("");
    onImport(result.config, result.warnings);
    onClose();
  };

  const handleClose = () => {
    setError(null);
    onClose();
  };

  return (
    <ModalDialog
      open={open}
      onClose={handleClose}
      title={c.title}
      eyebrow={c.eyebrow}
      maxWidth={640}
      footer={
        <div className={styles.modalFooterRow}>
          <ActionButton variant="secondary" size="sm" onClick={handleClose}>
            {c.cancelBtn}
          </ActionButton>
          <ActionButton
            variant="primary"
            size="sm"
            disabled={!input.trim()}
            onClick={handleImport}
          >
            {c.importBtn}
          </ActionButton>
        </div>
      }
    >
      <div className={styles.modalBodyStack}>
        <Alert variant="info" size="sm">
          {c.safetyNote}
        </Alert>
        <TextAreaField
          label={c.inputLabel}
          mono
          placeholder={c.placeholder}
          value={input}
          error={error}
          onChange={(ev) => {
            setInput(ev.target.value);
            if (error) setError(null);
          }}
        />
      </div>
    </ModalDialog>
  );
}
