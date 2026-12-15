"use client";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useI18n } from "@/lib/i18n/context";

export function ConfirmFileRestore({
  file,
  onClose,
  onRestore,
}: {
  file?: File;
  onClose: () => void;
  onRestore: (file: File) => void;
}) {
  const { t } = useI18n();
  return (
    <ConfirmDialog
      open={Boolean(file)}
      onClose={onClose}
      title={t.common.restoreFileTitle}
      description={
        <>
          {file?.name}
          <br />
          {t.common.restoreFileDescription}
        </>
      }
      confirmLabel={t.common.restoreFileConfirm}
      onConfirm={() => {
        if (file) onRestore(file);
        onClose();
      }}
      confirmIcon={null}
    />
  );
}
