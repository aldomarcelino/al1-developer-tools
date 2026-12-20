"use client";

import { Fragment } from "react";
import { ActionButton } from "@/components/ui/action-button";
import { useI18n } from "@/lib/i18n/context";
import {
  Bold,
  Italic,
  Strikethrough,
  Heading1,
  Heading2,
  Heading3,
  Quote,
  Code,
  FileCode,
  List,
  ListOrdered,
  CheckSquare,
  Link2,
  Image as ImageIcon,
  Table,
  Minus,
  RotateCcw,
  Upload,
  Trash2,
  type LucideIcon,
} from "lucide-react";

const GROUP_ICONS: LucideIcon[][] = [
  [Bold, Italic, Strikethrough],
  [Heading1, Heading2, Heading3],
  [Quote, Code, FileCode],
  [List, ListOrdered, CheckSquare],
  [Link2, ImageIcon, Table, Minus],
];

export function MarkdownFormatToolbar({
  insertSnippet,
  onUpload,
  onLoadSample,
  onClear,
  hasContent,
}: {
  insertSnippet: (prefix: string, suffix?: string, placeholder?: string) => void;
  onUpload: () => void;
  onLoadSample: () => void;
  onClear: () => void;
  hasContent: boolean;
}) {
  const { t } = useI18n();
  const c = t.markdownEditor.toolbar;

  return (
    <div
      className="markdown-format-toolbar"
      role="toolbar"
      aria-label="Markdown formatting"
    >
      {c.groups.map((actions, gi) => (
        <Fragment key={gi}>
          <div className="format-group">
            {actions.map((action, ii) => {
              const Icon = GROUP_ICONS[gi][ii];
              return (
                <ActionButton
                  key={action.title}
                  variant="ghost"
                  size="sm"
                  iconOnly
                  title={action.title}
                  onClick={() =>
                    insertSnippet(
                      action.prefix,
                      "suffix" in action ? action.suffix : undefined,
                      "placeholder" in action ? action.placeholder : undefined
                    )
                  }
                >
                  <Icon size={15} />
                </ActionButton>
              );
            })}
          </div>
          {gi < c.groups.length - 1 && <div className="format-divider" />}
        </Fragment>
      ))}
      <div className="format-group format-group-end">
        <ActionButton
          variant="ghost"
          size="sm"
          iconOnly
          onClick={onLoadSample}
          title={c.sampleTitle}
          aria-label={c.sampleTitle}
        >
          <RotateCcw size={14} />
        </ActionButton>
        <ActionButton
          variant="ghost"
          size="sm"
          iconOnly
          onClick={onUpload}
          title={c.uploadTitle}
          aria-label={c.uploadTitle}
        >
          <Upload size={14} />
        </ActionButton>
        <ActionButton
          variant="ghost"
          size="sm"
          iconOnly
          dangerHover
          disabled={!hasContent}
          onClick={onClear}
          title={c.clearTitle}
          aria-label={c.clearTitle}
        >
          <Trash2 size={14} />
        </ActionButton>
      </div>
    </div>
  );
}
