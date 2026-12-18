"use client";

import { useState } from "react";
import { ActionButton } from "@/components/ui/action-button";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { TextAreaField } from "@/components/ui/text-field";
import { creator } from "@/config/creator";
import { useI18n } from "@/lib/i18n/context";

const feedbackKinds = ["suggestion", "issue"] as const;
export type FeedbackKind = (typeof feedbackKinds)[number];

export function FeedbackDialogs({
  activeKind,
  onDismiss,
}: {
  activeKind: FeedbackKind | null;
  onDismiss: (kind: FeedbackKind) => void;
}) {
  return feedbackKinds.map((kind) => (
    <FeedbackDialog
      key={kind}
      kind={kind}
      open={activeKind === kind}
      onClose={() => onDismiss(kind)}
    />
  ));
}

function FeedbackDialog({
  kind,
  open,
  onClose,
}: {
  kind: FeedbackKind;
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [message, setMessage] = useState("");
  const copy = t.feedback;
  const isIssue = kind === "issue";
  const title = isIssue ? t.nav.footer.reportIssue : t.nav.footer.suggestTool;
  const draftUrl = message.trim()
    ? `mailto:${creator.email}?subject=${encodeURIComponent(`Ramupod: ${title}`)}&body=${encodeURIComponent(message.replace(/\r?\n/g, "\r\n"))}`
    : "";

  function close() {
    setMessage("");
    onClose();
  }

  return (
    <ModalDialog
      open={open}
      onClose={close}
      title={title}
      maxWidth={520}
      footer={
        <>
          <ActionButton onClick={close}>{t.common.cancel}</ActionButton>
          {draftUrl ? (
            <a
              className="action-button action-button--primary action-button--md"
              href={draftUrl}
            >
              {copy.send}
            </a>
          ) : (
            <ActionButton variant="primary" disabled>
              {copy.send}
            </ActionButton>
          )}
        </>
      }
    >
      <TextAreaField
        label={isIssue ? copy.issueMessageLabel : copy.suggestionMessageLabel}
        hint={
          isIssue ? (
            <>
              {copy.issueMessageHint}
              <br />
              {copy.emailNote}
            </>
          ) : (
            copy.emailNote
          )
        }
        rows={5}
        value={message}
        onChange={(event) => setMessage(event.target.value)}
      />
    </ModalDialog>
  );
}
