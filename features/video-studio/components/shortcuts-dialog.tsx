"use client";

import { ModalDialog } from "@/components/ui/modal-dialog";
import s from "../styles.module.css";

interface ShortcutsDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  items: { key: string; description: string }[];
}

export function ShortcutsDialog({ open, onClose, title, items }: ShortcutsDialogProps) {
  return (
    <ModalDialog open={open} onClose={onClose} title={title} maxWidth={480}>
      <dl className={s.shortcutList}>
        {items.map((item) => (
          <div key={item.key}>
            <dt>{item.description}</dt>
            <dd>
              <kbd>{item.key}</kbd>
            </dd>
          </div>
        ))}
      </dl>
    </ModalDialog>
  );
}
