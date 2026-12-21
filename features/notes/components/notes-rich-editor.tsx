"use client";
import { useShortcutModifier } from "@/hooks/use-shortcut-modifier";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  EditorContent,
  NodeViewWrapper,
  ReactNodeViewRenderer,
  useEditor,
  useEditorState,
  type NodeViewProps,
} from "@tiptap/react";
import { Extension, Mark, Node, mergeAttributes, type Editor } from "@tiptap/core";
import { Plugin } from "@tiptap/pm/state";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import { Details, DetailsContent, DetailsSummary } from "@tiptap/extension-details";
import { TableKit } from "@tiptap/extension-table";
import {
  Bold,
  Italic,
  Underline,
  Highlighter,
  Table2,
  ListCollapse,
  Strikethrough,
  Code,
  SquareCode,
  List,
  ListOrdered,
  ListChecks,
  Quote,
  Image as ImageIcon,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Trash2,
  Undo2,
  Redo2,
  RemoveFormatting,
  Minus,
  Maximize2,
  Download,
  RefreshCw,
  Link2,
  NotebookPen,
  Unlink,
  ExternalLink,
  Pencil,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { CustomSelect } from "@/components/ui/custom-select";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { TextField } from "@/components/ui/text-field";
import { useI18n } from "@/lib/i18n/context";
import { NotesIconButton } from "./notes-icon-button";
import {
  isNoteId,
  isSafeLinkHref,
  normalizeLinkHref,
  plainTextToRichDocument,
  processImageFile,
  richTextToPlainText,
  validateRichDocument,
  type NoteRichDocument,
} from "@/lib/notes/note-rich-text";
import { extractNoteTitle, type Note } from "@/lib/notes/notes";

const NoteHighlight = Mark.create({
  name: "highlight",
  inclusive: false,
  parseHTML: () => [{ tag: "mark" }],
  renderHTML: () => ["mark", 0],
});

const NoteLink = Mark.create({
  name: "noteLink",
  priority: 1100,
  inclusive: false,
  excludes: "noteLink link",
  addAttributes() {
    return { noteId: { default: null, rendered: false } };
  },
  parseHTML: () => [
    {
      tag: "a[data-note-id]",
      getAttrs: (element) => {
        const noteId = element.getAttribute("data-note-id");
        return isNoteId(noteId) ? { noteId } : false;
      },
    },
  ],
  renderHTML: ({ mark }) => [
    "a",
    { href: "#", "data-note-id": mark.attrs.noteId, class: "notes-editor-link" },
    0,
  ],
});

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    image: {
      setImage: (options: {
        src: string;
        alt?: string;
        title?: string;
        width?: string;
        alignment?: "left" | "center" | "right";
      }) => ReturnType;
    };
  }
}

export function NoteImageView({
  node,
  updateAttributes,
  deleteNode,
  selected,
}: NodeViewProps) {
  const { t } = useI18n();
  const c = t.notesApp.richEditor;
  const {
    src,
    alt,
    title,
    width = "100%",
    alignment = "center",
  } = (node.attrs || {}) as {
    src: string;
    alt?: string | null;
    title?: string | null;
    width?: string | null;
    alignment?: string | null;
  };
  const [isResizing, setIsResizing] = useState(false);
  const [showLightbox, setShowLightbox] = useState(false);
  const [caption, setCaption] = useState(alt || "");
  const containerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const startXRef = useRef(0);
  const startWidthRef = useRef(0);

  const presets = [
    { label: "25%", value: "25%" },
    { label: "50%", value: "50%" },
    { label: "75%", value: "75%" },
    { label: "100%", value: "100%" },
  ];

  const handlePointerDown = useCallback(
    (direction: "left" | "right") => (e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsResizing(true);
      startXRef.current = e.clientX;
      const parentEl =
        containerRef.current?.parentElement ||
        (containerRef.current?.closest(".tiptap") as HTMLElement | null);
      const parentWidth = parentEl?.clientWidth || 600;
      const currentWidthPx = containerRef.current?.offsetWidth || parentWidth;
      startWidthRef.current = currentWidthPx;

      const handlePointerMove = (moveEvent: PointerEvent) => {
        const deltaX =
          direction === "left"
            ? startXRef.current - moveEvent.clientX
            : moveEvent.clientX - startXRef.current;
        const newWidthPx = Math.max(
          100,
          Math.min(parentWidth, startWidthRef.current + deltaX)
        );
        const percentage = Math.round((newWidthPx / parentWidth) * 100);
        const clamped = Math.max(15, Math.min(100, percentage));
        updateAttributes({ width: `${clamped}%` });
      };

      const handlePointerUp = () => {
        setIsResizing(false);
        window.removeEventListener("pointermove", handlePointerMove);
        window.removeEventListener("pointerup", handlePointerUp);
      };

      window.addEventListener("pointermove", handlePointerMove);
      window.addEventListener("pointerup", handlePointerUp);
    },
    [updateAttributes]
  );

  const handleDownload = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const a = document.createElement("a");
    a.href = src;
    const extMatch = src.match(/data:image\/([a-zA-Z0-9+]+);/);
    const ext = extMatch ? (extMatch[1] === "jpeg" ? "jpg" : extMatch[1]) : "png";
    a.download = `${alt ? alt.replace(/[^\w-]/g, "_") : "note-image"}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleReplace = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { src: newSrc } = await processImageFile(file);
      updateAttributes({ src: newSrc });
    } catch (err) {
      console.error("Failed to replace image:", err);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const currentAlign = alignment || "center";
  const currentWidth = width || "100%";

  return (
    <NodeViewWrapper
      as="div"
      className={`note-image-block note-image-align-${currentAlign} ${
        selected || isResizing ? "is-selected" : ""
      }`}
      style={{
        width: currentWidth,
        maxWidth: "100%",
      }}
      ref={containerRef}
      data-alignment={currentAlign}
      data-width={currentWidth}
    >
      <div className="note-image-inner">
        <img
          src={src}
          alt={alt || ""}
          title={title || ""}
          className="note-image-element"
          loading="lazy"
          draggable={false}
          onDoubleClick={() => setShowLightbox(true)}
        />

        {isResizing && (
          <div className="note-image-size-badge" aria-live="polite">
            {currentWidth}
          </div>
        )}

        <div
          className="note-image-toolbar"
          role="toolbar"
          aria-label={c.imageFormattingAria}
          contentEditable={false}
        >
          <div className="note-image-size-group">
            {presets.map((p) => (
              <button
                key={p.value}
                type="button"
                className={`note-image-btn ${
                  currentWidth === p.value ? "is-active" : ""
                }`}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  updateAttributes({ width: p.value });
                }}
                title={c.setWidthTitle.replace("{label}", p.label)}
                aria-label={c.widthAria.replace("{label}", p.label)}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="note-image-divider" />

          <div className="note-image-align-group">
            <button
              type="button"
              className={`note-image-btn note-image-icon-btn ${
                currentAlign === "left" ? "is-active" : ""
              }`}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                updateAttributes({ alignment: "left" });
              }}
              title={c.alignLeftTitle}
              aria-label={c.alignLeftAria}
            >
              <AlignLeft size={14} />
            </button>
            <button
              type="button"
              className={`note-image-btn note-image-icon-btn ${
                currentAlign === "center" ? "is-active" : ""
              }`}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                updateAttributes({ alignment: "center" });
              }}
              title={c.alignCenterTitle}
              aria-label={c.alignCenterAria}
            >
              <AlignCenter size={14} />
            </button>
            <button
              type="button"
              className={`note-image-btn note-image-icon-btn ${
                currentAlign === "right" ? "is-active" : ""
              }`}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                updateAttributes({ alignment: "right" });
              }}
              title={c.alignRightTitle}
              aria-label={c.alignRightAria}
            >
              <AlignRight size={14} />
            </button>
          </div>

          <div className="note-image-divider" />

          <button
            type="button"
            className="note-image-btn note-image-icon-btn"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setShowLightbox(true);
            }}
            title={c.viewFullSize}
            aria-label={c.viewFullSize}
          >
            <Maximize2 size={13} />
          </button>

          <button
            type="button"
            className="note-image-btn note-image-icon-btn"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              fileInputRef.current?.click();
            }}
            title={c.replacePhoto}
            aria-label={c.replacePhoto}
          >
            <RefreshCw size={13} />
          </button>

          <button
            type="button"
            className="note-image-btn note-image-icon-btn"
            onClick={handleDownload}
            title={c.downloadPhoto}
            aria-label={c.downloadPhoto}
          >
            <Download size={13} />
          </button>

          <div className="note-image-divider" />

          <button
            type="button"
            className="note-image-btn note-image-delete-btn note-image-icon-btn"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              deleteNode();
            }}
            title={c.deletePhoto}
            aria-label={c.deletePhoto}
          >
            <Trash2 size={14} />
          </button>
        </div>

        <div
          className="note-image-resize-handle is-left"
          onPointerDown={handlePointerDown("left")}
          title={c.dragResizeTitle}
          aria-label={c.dragLeftResizeAria}
          contentEditable={false}
        />

        <div
          className="note-image-resize-handle is-right"
          onPointerDown={handlePointerDown("right")}
          title={c.dragResizeTitle}
          aria-label={c.dragRightResizeAria}
          contentEditable={false}
        />

        <input
          type="file"
          ref={fileInputRef}
          accept="image/*"
          style={{ display: "none" }}
          onChange={handleReplace}
        />
      </div>

      <div className="note-image-caption-box" contentEditable={false}>
        <TextField
          className="note-image-caption-input"
          placeholder={c.captionPlaceholder}
          value={caption}
          onChange={(e) => {
            const next = e.target.value;
            setCaption(next);
            updateAttributes({ alt: next || null, title: next || null });
          }}
          onClick={(e) => e.stopPropagation()}
          standalone
          aria-label={c.captionPlaceholder}
        />
      </div>

      <ModalDialog
        open={showLightbox}
        onClose={() => setShowLightbox(false)}
        title={caption || c.photoPreview}
        maxWidth={960}
        footer={
          <ActionButton variant="primary" size="sm" onClick={handleDownload}>
            <Download size={14} />
            {c.download}
          </ActionButton>
        }
      >
        <div className="note-image-lightbox-stage">
          <img src={src} alt={alt || ""} className="note-image-lightbox-img" />
        </div>
      </ModalDialog>
    </NodeViewWrapper>
  );
}

export const NoteImage = Node.create({
  name: "image",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,
  inline: false,

  addAttributes() {
    return {
      src: {
        default: null,
      },
      alt: {
        default: null,
      },
      title: {
        default: null,
      },
      width: {
        default: "100%",
      },
      alignment: {
        default: "center",
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: "img[src]",
        getAttrs: (element) => {
          if (typeof element === "string") return {};
          return {
            src: element.getAttribute("src"),
            alt: element.getAttribute("alt"),
            title: element.getAttribute("title"),
            width: element.getAttribute("data-width") || element.style.width || "100%",
            alignment: element.getAttribute("data-alignment") || "center",
          };
        },
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return ["img", mergeAttributes(HTMLAttributes)];
  },

  addNodeView() {
    return ReactNodeViewRenderer(NoteImageView, {
      attrs: ({ node }) => {
        const alignment = (node.attrs.alignment as string) || "center";
        const width = (node.attrs.width as string) || "100%";
        return {
          class: `node-image note-image-wrapper note-image-align-${alignment}`,
          style: `width: ${width};`,
          "data-alignment": alignment,
          "data-width": width,
        };
      },
    });
  },

  addCommands() {
    return {
      setImage:
        (options) =>
        ({ commands }) => {
          return commands.insertContent({
            type: this.name,
            attrs: options,
          });
        },
    };
  },
});

const DocumentLimit = Extension.create<{ onLimit: (message: string) => void }>({
  name: "notesDocumentLimit",
  addOptions() {
    return { onLimit: () => {} };
  },
  addProseMirrorPlugins() {
    const report = this.options.onLimit;
    return [
      new Plugin({
        filterTransaction(transaction) {
          if (!transaction.docChanged) return true;
          try {
            validateRichDocument(transaction.doc.toJSON());
            return true;
          } catch (error) {
            report(error instanceof Error ? error.message : "This note is too large.");
            return false;
          }
        },
      }),
    ];
  },
});
export function NotesRichEditor({
  note,
  notes,
  onOpenNote,
  autoFocus = false,
  onChange,
  onError,
}: {
  note: Note;
  notes: Note[];
  onOpenNote: (id: string) => void;
  autoFocus?: boolean;
  onChange: (content: string, richText: NoteRichDocument) => void;
  onError: (message: string) => void;
}) {
  const { t } = useI18n();
  const c = t.notesApp.richEditor;
  const modifier = useShortcutModifier();
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [noteLinkDialog, setNoteLinkDialog] = useState<{
    editing: boolean;
    target: string;
  } | null>(null);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkText, setLinkText] = useState("");
  const [linkError, setLinkError] = useState<string | null>(null);
  const [isEditingExistingLink, setIsEditingExistingLink] = useState(false);
  const [linkPopover, setLinkPopover] = useState<{
    href: string;
    top: number;
    left: number;
  } | null>(null);
  const openLinkModalRef = useRef<() => void>(() => {});
  const linkPopoverRef = useRef<HTMLDivElement>(null);
  const linkUrlInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (linkModalOpen) {
      requestAnimationFrame(() => linkUrlInputRef.current?.focus());
    }
  }, [linkModalOpen]);

  const content = useMemo(
    () => note.richText ?? plainTextToRichDocument(note.content),
    [note.richText, note.content]
  );
  const editor = useEditor({
    immediatelyRender: false,
    shouldRerenderOnTransaction: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: {
          openOnClick: false,
          autolink: true,
          linkOnPaste: true,
          HTMLAttributes: {
            class: "notes-editor-link",
            rel: "noopener noreferrer nofollow",
            target: "_blank",
          },
        },
        trailingNode: false,
      }),
      Placeholder.configure({
        placeholder: c.editorPlaceholder,
      }),
      TaskList.configure({ HTMLAttributes: { class: "ramupod-task-list" } }),
      TaskItem.configure({ nested: true }),
      TableKit.configure({ table: { renderWrapper: true } }),
      Details.configure({
        persist: true,
        renderToggleButton: ({ element, isOpen }) => {
          element.setAttribute(
            "aria-label",
            isOpen ? c.collapseSection : c.expandSection
          );
          element.setAttribute("aria-expanded", String(isOpen));
        },
      }),
      DetailsSummary,
      DetailsContent,
      NoteHighlight,
      NoteLink,
      NoteImage,
      DocumentLimit.configure({ onLimit: onError }),
    ],
    content,
    editorProps: {
      attributes: {
        role: "textbox",
        "aria-label": c.noteContentAria,
        "aria-multiline": "true",
        spellcheck: "true",
      },
      handleDOMEvents: {
        dblclick: (_view, event) => {
          const target = event.target as HTMLElement | null;
          const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
          const href = anchor?.getAttribute("href");
          if (href && isSafeLinkHref(href)) {
            event.preventDefault();
            window.open(href, "_blank", "noopener,noreferrer");
            return true;
          }
          return false;
        },
        click: (_view, event) => {
          const target = event.target as HTMLElement | null;
          const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
          const noteId = anchor?.getAttribute("data-note-id");
          if (isNoteId(noteId)) {
            event.preventDefault();
            onOpenNote(noteId);
            return true;
          }
          const href = anchor?.getAttribute("href");
          if (anchor && href && isSafeLinkHref(href)) {
            if (event.metaKey || event.ctrlKey) {
              event.preventDefault();
              window.open(href, "_blank", "noopener,noreferrer");
              setLinkPopover(null);
              return true;
            }
            const rect = anchor.getBoundingClientRect();
            const popoverWidth = 340;
            const left = Math.max(
              12,
              Math.min(rect.left, window.innerWidth - popoverWidth - 12)
            );
            const spaceBelow = window.innerHeight - rect.bottom;
            const top =
              spaceBelow < 64 && rect.top > 64 ? rect.top - 48 : rect.bottom + 8;
            setLinkPopover({ href, top, left });
            return false;
          }
          setLinkPopover(null);
          return false;
        },
        keydown: (_view, event) => {
          if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
            event.preventDefault();
            openLinkModalRef.current();
            return true;
          }
          return false;
        },
      },
      handlePaste: (_view, event) => {
        const items = event.clipboardData?.items;
        if (!items || items.length === 0) return false;
        const imageFiles: File[] = [];
        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          if (item.type.startsWith("image/")) {
            const file = item.getAsFile();
            if (file) imageFiles.push(file);
          }
        }
        if (imageFiles.length === 0) return false;
        event.preventDefault();
        (async () => {
          for (const file of imageFiles) {
            try {
              const { src, alt } = await processImageFile(file);
              editor?.chain().focus().setImage({ src, alt }).run();
            } catch (err) {
              onError(err instanceof Error ? err.message : c.pastePhotoFailed);
            }
          }
        })();
        return true;
      },
      handleDrop: (view, event, _slice, moved) => {
        if (moved) return false;
        const files = event.dataTransfer?.files;
        if (!files || files.length === 0) return false;
        const imageFiles = Array.from(files).filter((file) =>
          file.type.startsWith("image/")
        );
        if (imageFiles.length === 0) return false;
        event.preventDefault();
        const coords = view.posAtCoords({ left: event.clientX, top: event.clientY });
        (async () => {
          for (const file of imageFiles) {
            try {
              const { src, alt } = await processImageFile(file);
              if (coords) {
                editor?.chain().setTextSelection(coords.pos).setImage({ src, alt }).run();
              } else {
                editor?.chain().focus().setImage({ src, alt }).run();
              }
            } catch (err) {
              onError(err instanceof Error ? err.message : c.dropPhotoFailed);
            }
          }
        })();
        return true;
      },
    },
    onUpdate: ({ editor: instance }) => {
      const document = validateRichDocument(instance.getJSON());
      onChange(richTextToPlainText(document), document);
    },
  });
  useEffect(() => {
    if (
      editor &&
      !editor.isDestroyed &&
      !editor.state.doc.eq(editor.schema.nodeFromJSON(content))
    )
      editor.commands.setContent(content, { emitUpdate: false });
  }, [editor, content]);
  useEffect(() => {
    if (autoFocus && editor && !editor.isDestroyed) {
      requestAnimationFrame(() => editor.commands.focus("end"));
    }
  }, [autoFocus, editor]);

  const openLinkModal = useCallback(() => {
    if (!editor) return;
    const isLink = editor.isActive("link");
    const currentHref = isLink
      ? ((editor.getAttributes("link").href as string | undefined) ?? "")
      : "";
    if (isLink) {
      editor.chain().focus().extendMarkRange("link").run();
    }
    const { from, to } = editor.state.selection;
    const selectedText = editor.state.doc.textBetween(from, to, " ");
    setIsEditingExistingLink(isLink);
    setLinkUrl(currentHref);
    setLinkText(selectedText);
    setLinkError(null);
    setLinkModalOpen(true);
  }, [editor]);

  useEffect(() => {
    openLinkModalRef.current = openLinkModal;
  }, [openLinkModal]);

  // Dismiss floating link popover on outside click, Escape, scroll, or editor selection change
  useEffect(() => {
    if (!linkPopover) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (linkPopoverRef.current?.contains(target)) return;
      if (target?.closest("a.notes-editor-link")) return;
      setLinkPopover(null);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLinkPopover(null);
    };
    const onScroll = () => setLinkPopover(null);
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [linkPopover]);

  useEffect(() => {
    if (!editor) return;
    const onSelectionUpdate = () => {
      if (!editor.isActive("link")) {
        setLinkPopover(null);
      }
    };
    editor.on("selectionUpdate", onSelectionUpdate);
    return () => {
      editor.off("selectionUpdate", onSelectionUpdate);
    };
  }, [editor]);

  const applyLink = () => {
    if (!editor) return;
    const normalized = normalizeLinkHref(linkUrl);
    if (!normalized) {
      setLinkError(c.linkInvalidUrl);
      return;
    }

    const { from, to } = editor.state.selection;
    const currentSelectedText = editor.state.doc.textBetween(from, to, " ");
    const displayText = linkText.trim();

    if (from === to) {
      editor
        .chain()
        .focus()
        .insertContent({
          type: "text",
          text: displayText || normalized,
          marks: [
            {
              type: "link",
              attrs: {
                href: normalized,
                target: "_blank",
                rel: "noopener noreferrer nofollow",
              },
            },
          ],
        })
        .run();
    } else if (displayText && displayText !== currentSelectedText) {
      editor
        .chain()
        .focus()
        .insertContentAt(
          { from, to },
          {
            type: "text",
            text: displayText,
            marks: [
              {
                type: "link",
                attrs: {
                  href: normalized,
                  target: "_blank",
                  rel: "noopener noreferrer nofollow",
                },
              },
            ],
          }
        )
        .run();
    } else {
      editor
        .chain()
        .focus()
        .extendMarkRange("link")
        .unsetMark("noteLink")
        .setLink({
          href: normalized,
          target: "_blank",
          rel: "noopener noreferrer nofollow",
        })
        .run();
    }
    setLinkModalOpen(false);
  };

  const removeActiveLink = () => {
    if (!editor) return;
    editor.chain().focus().extendMarkRange("link").unsetLink().run();
    setLinkModalOpen(false);
  };
  const noteTargets = notes.filter((item) => item.id !== note.id);
  const noteTitle = (item: Note) =>
    extractNoteTitle(item.content, item.title) || t.notesApp.workspace.untitledNote;
  const linkedNote = noteTargets.find((item) => item.id === noteLinkDialog?.target);
  function openNoteLinkDialog() {
    if (!editor) return;
    const { noteId } = editor.getAttributes("noteLink");
    setNoteLinkDialog({
      editing: isNoteId(noteId),
      target: isNoteId(noteId) ? noteId : "",
    });
  }
  function applyNoteLink() {
    if (!editor || !linkedNote) return;
    const attrs = { noteId: linkedNote.id };
    const chain = editor.chain().focus().extendMarkRange("noteLink");
    if (editor.state.selection.empty && !noteLinkDialog?.editing) {
      chain
        .insertContent({
          type: "text",
          text: noteTitle(linkedNote),
          marks: [{ type: "noteLink", attrs }],
        })
        .run();
    } else {
      chain.setMark("noteLink", attrs).run();
    }
    setNoteLinkDialog(null);
  }

  if (!editor)
    return (
      <div className="notes-rich-loading" role="status">
        {c.openingEditor}
      </div>
    );
  return (
    <div className="notes-rich-editor">
      <NotesFormattingToolbar
        editor={editor}
        onError={onError}
        onOpenLinkModal={openLinkModal}
        onOpenNoteLinkDialog={openNoteLinkDialog}
        hasNoteTargets={noteTargets.length > 0}
      />
      <EditorContent editor={editor} className="notes-rich-content" />
      <p className="notes-format-hint">
        {c.hintBefore}
        <kbd>{modifier}+K</kbd>
        {c.hintAfter}
      </p>

      <ModalDialog
        open={noteLinkDialog !== null}
        onClose={() => setNoteLinkDialog(null)}
        title={noteLinkDialog?.editing ? c.editNoteLink : c.insertNoteLink}
        maxWidth={440}
        footer={
          <div className="notes-link-modal-footer">
            {noteLinkDialog?.editing && (
              <ActionButton
                variant="danger"
                size="sm"
                onClick={() => {
                  editor
                    .chain()
                    .focus()
                    .extendMarkRange("noteLink")
                    .unsetMark("noteLink")
                    .run();
                  setNoteLinkDialog(null);
                }}
              >
                <Unlink size={14} /> {c.unlink}
              </ActionButton>
            )}
            <div className="notes-link-modal-footer-right">
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => setNoteLinkDialog(null)}
              >
                {t.common.cancel}
              </ActionButton>
              <ActionButton
                variant="primary"
                size="sm"
                disabled={!linkedNote}
                onClick={applyNoteLink}
              >
                {c.linkApply}
              </ActionButton>
            </div>
          </div>
        }
      >
        <CustomSelect
          label={c.noteLinkTarget}
          layout="stacked"
          value={linkedNote?.id ?? ""}
          options={[
            { value: "", label: c.noteLinkChoose, disabled: true },
            ...noteTargets.map((item) => ({
              value: item.id,
              label: item.folder
                ? `${noteTitle(item)} · ${item.folder}`
                : noteTitle(item),
            })),
          ]}
          onChange={(target) =>
            setNoteLinkDialog((current) => current && { ...current, target })
          }
        />
      </ModalDialog>

      {linkPopover && (
        <div
          ref={linkPopoverRef}
          className="notes-link-popover"
          style={{ top: linkPopover.top, left: linkPopover.left }}
          role="dialog"
          aria-label={c.editLink}
        >
          <Link2 size={13} className="notes-link-bar-icon" aria-hidden="true" />
          <a
            href={linkPopover.href}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="notes-link-bar-url"
            title={linkPopover.href}
          >
            {linkPopover.href}
          </a>
          <div className="notes-link-bar-actions">
            <ActionButton
              variant="ghost"
              size="sm"
              iconOnly
              onClick={() => {
                window.open(linkPopover.href, "_blank", "noopener,noreferrer");
                setLinkPopover(null);
              }}
              title={c.openLink}
              aria-label={c.openLink}
            >
              <ExternalLink size={13} />
            </ActionButton>
            <ActionButton
              variant="ghost"
              size="sm"
              iconOnly
              onClick={() => {
                setLinkPopover(null);
                openLinkModal();
              }}
              title={c.editLink}
              aria-label={c.editLink}
            >
              <Pencil size={13} />
            </ActionButton>
            <ActionButton
              variant="ghost"
              size="sm"
              iconOnly
              dangerHover
              onClick={() => {
                editor.chain().focus().extendMarkRange("link").unsetLink().run();
                setLinkPopover(null);
              }}
              title={c.unlink}
              aria-label={c.unlink}
            >
              <Unlink size={13} />
            </ActionButton>
          </div>
        </div>
      )}

      <ModalDialog
        open={linkModalOpen}
        onClose={() => setLinkModalOpen(false)}
        title={isEditingExistingLink ? c.linkModalEditTitle : c.linkModalTitle}
        maxWidth={460}
        footer={
          <div className="notes-link-modal-footer">
            {isEditingExistingLink && (
              <div className="notes-link-modal-footer-left">
                {normalizeLinkHref(linkUrl) && (
                  <ActionButton
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      const href = normalizeLinkHref(linkUrl);
                      if (href) window.open(href, "_blank", "noopener,noreferrer");
                    }}
                  >
                    <ExternalLink size={13} />
                    {c.openLink}
                  </ActionButton>
                )}
                <ActionButton variant="danger" size="sm" onClick={removeActiveLink}>
                  <Unlink size={13} />
                  {c.unlink}
                </ActionButton>
              </div>
            )}
            <div className="notes-link-modal-footer-right">
              <ActionButton
                variant="secondary"
                size="sm"
                onClick={() => setLinkModalOpen(false)}
              >
                {t.common.cancel}
              </ActionButton>
              <ActionButton variant="primary" size="sm" onClick={applyLink}>
                <Link2 size={13} />
                {c.linkApply}
              </ActionButton>
            </div>
          </div>
        }
      >
        <form
          className="notes-link-form"
          onSubmit={(e) => {
            e.preventDefault();
            applyLink();
          }}
        >
          <TextField
            ref={linkUrlInputRef}
            variant="basic"
            label={c.linkUrlLabel}
            placeholder={c.linkUrlPlaceholder}
            value={linkUrl}
            error={linkError}
            autoFocus
            onChange={(e) => {
              setLinkUrl(e.target.value);
              if (linkError) setLinkError(null);
            }}
          />
          <TextField
            variant="basic"
            label={c.linkTextLabel}
            placeholder={c.linkTextPlaceholder}
            value={linkText}
            onChange={(e) => setLinkText(e.target.value)}
          />
        </form>
      </ModalDialog>
    </div>
  );
}

function NotesFormattingToolbar({
  editor,
  onError,
  onOpenLinkModal,
  onOpenNoteLinkDialog,
  hasNoteTargets,
}: {
  editor: Editor;
  onError: (message: string) => void;
  onOpenLinkModal: () => void;
  onOpenNoteLinkDialog: () => void;
  hasNoteTargets: boolean;
}) {
  const { t } = useI18n();
  const c = t.notesApp.richEditor;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const modifier = useShortcutModifier();
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      highlight: e.isActive("highlight"),
      strike: e.isActive("strike"),
      link: e.isActive("link"),
      noteLink: e.isActive("noteLink"),
      linkHref: e.isActive("link")
        ? ((e.getAttributes("link").href as string | undefined) ?? "")
        : "",
      code: e.isActive("code"),
      codeBlock: e.isActive("codeBlock"),
      table: e.isActive("table"),
      details: e.isActive("details"),
      bullet: e.isActive("bulletList"),
      ordered: e.isActive("orderedList"),
      task: e.isActive("taskList"),
      quote: e.isActive("blockquote"),
      style: e.isActive("heading", { level: 1 })
        ? "h1"
        : e.isActive("heading", { level: 2 })
          ? "h2"
          : e.isActive("heading", { level: 3 })
            ? "h3"
            : "p",
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });
  return (
    <div
      className="notes-format-toolbar"
      role="toolbar"
      aria-label={c.textFormattingAria}
    >
      <CustomSelect
        variant="compact"
        ariaLabel={c.textStyleAria}
        value={state.style}
        onChange={(value) => {
          const chain = editor.chain().focus();
          if (value === "p") chain.setParagraph().run();
          else chain.setHeading({ level: Number(value.slice(1)) as 1 | 2 | 3 }).run();
        }}
        options={[...c.styleOptions]}
      />
      <span className="notes-format-divider" />
      <NotesIconButton
        label={c.bold.replace("{mod}", modifier)}
        active={state.bold}
        onClick={() => editor.chain().focus().toggleBold().run()}
      >
        <Bold size={16} />
      </NotesIconButton>
      <NotesIconButton
        label={c.italic.replace("{mod}", modifier)}
        active={state.italic}
        onClick={() => editor.chain().focus().toggleItalic().run()}
      >
        <Italic size={16} />
      </NotesIconButton>
      <NotesIconButton
        label={c.underline.replace("{mod}", modifier)}
        active={state.underline}
        onClick={() => editor.chain().focus().toggleUnderline().run()}
      >
        <Underline size={16} />
      </NotesIconButton>
      <NotesIconButton
        label={c.highlight}
        active={state.highlight}
        disabled={state.codeBlock}
        onClick={() => editor.chain().focus().toggleMark("highlight").run()}
      >
        <Highlighter size={16} />
      </NotesIconButton>
      <NotesIconButton
        label={c.strikethrough}
        active={state.strike}
        onClick={() => editor.chain().focus().toggleStrike().run()}
      >
        <Strikethrough size={16} />
      </NotesIconButton>
      <NotesIconButton
        label={c.insertLink.replace("{mod}", modifier)}
        active={state.link}
        onClick={onOpenLinkModal}
      >
        <Link2 size={16} />
      </NotesIconButton>
      {state.link && (
        <NotesIconButton
          label={c.unlink}
          onClick={() => editor.chain().focus().extendMarkRange("link").unsetLink().run()}
        >
          <Unlink size={15} />
        </NotesIconButton>
      )}
      <NotesIconButton
        label={state.noteLink ? c.editNoteLink : c.insertNoteLink}
        active={state.noteLink}
        disabled={(!hasNoteTargets && !state.noteLink) || state.codeBlock || state.code}
        onClick={onOpenNoteLinkDialog}
      >
        <NotebookPen size={16} />
      </NotesIconButton>
      <span className="notes-format-divider" />
      <NotesIconButton
        label={c.bulletList}
        active={state.bullet}
        onClick={() => editor.chain().focus().toggleBulletList().run()}
      >
        <List size={17} />
      </NotesIconButton>
      <NotesIconButton
        label={c.numberedList}
        active={state.ordered}
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
      >
        <ListOrdered size={17} />
      </NotesIconButton>
      <NotesIconButton
        label={c.checklist}
        active={state.task}
        onClick={() => editor.chain().focus().toggleTaskList().run()}
      >
        <ListChecks size={17} />
      </NotesIconButton>
      <NotesIconButton
        label={c.quote}
        active={state.quote}
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
      >
        <Quote size={16} />
      </NotesIconButton>
      <NotesIconButton
        label={c.insertPhoto}
        onClick={() => fileInputRef.current?.click()}
      >
        <ImageIcon size={16} />
      </NotesIconButton>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        style={{ display: "none" }}
        aria-hidden="true"
        tabIndex={-1}
        onChange={async (event) => {
          const files = event.target.files;
          if (!files || files.length === 0) return;
          for (const file of Array.from(files)) {
            try {
              const { src, alt } = await processImageFile(file);
              editor.chain().focus().setImage({ src, alt }).run();
            } catch (err) {
              onError(err instanceof Error ? err.message : c.insertPhotoFailed);
            }
          }
          event.target.value = "";
        }}
      />
      <span className="notes-format-divider" />
      <NotesIconButton
        label={c.inlineCode}
        active={state.code}
        onClick={() => editor.chain().focus().toggleCode().run()}
      >
        <Code size={17} />
      </NotesIconButton>
      <NotesIconButton
        label={c.codeBlock}
        active={state.codeBlock}
        onClick={() => editor.chain().focus().toggleCodeBlock().run()}
      >
        <SquareCode size={16} />
      </NotesIconButton>
      <NotesIconButton
        label={c.insertTable}
        disabled={state.table || state.codeBlock}
        onClick={() =>
          editor
            .chain()
            .focus()
            .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
            .run()
        }
      >
        <Table2 size={16} />
      </NotesIconButton>
      {state.table && (
        <CustomSelect
          variant="compact"
          ariaLabel={c.tableActions}
          value=""
          options={[
            { value: "", label: c.tableActions, disabled: true },
            { value: "addRowAfter", label: c.addTableRow },
            { value: "addColumnAfter", label: c.addTableColumn },
            { value: "deleteRow", label: c.deleteTableRow },
            { value: "deleteColumn", label: c.deleteTableColumn },
            { value: "deleteTable", label: c.deleteTable },
          ]}
          onChange={(action) => {
            const chain = editor.chain().focus();
            switch (action) {
              case "addRowAfter":
                chain.addRowAfter().run();
                break;
              case "addColumnAfter":
                chain.addColumnAfter().run();
                break;
              case "deleteRow":
                chain.deleteRow().run();
                break;
              case "deleteColumn":
                chain.deleteColumn().run();
                break;
              case "deleteTable":
                chain.deleteTable().run();
                break;
            }
          }}
        />
      )}
      <NotesIconButton
        label={state.details ? c.unwrapSection : c.insertSection}
        active={state.details}
        disabled={state.codeBlock || state.table}
        onClick={() => {
          const chain = editor.chain().focus();
          if (state.details) chain.unsetDetails().run();
          else chain.setDetails().updateAttributes("details", { open: true }).run();
        }}
      >
        <ListCollapse size={16} />
      </NotesIconButton>
      <NotesIconButton
        label={c.divider}
        onClick={() => editor.chain().focus().setHorizontalRule().run()}
      >
        <Minus size={16} />
      </NotesIconButton>
      <NotesIconButton
        label={c.clearFormatting}
        onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()}
      >
        <RemoveFormatting size={16} />
      </NotesIconButton>
      <span className="notes-format-divider" />
      <NotesIconButton
        label={c.undo.replace("{mod}", modifier)}
        disabled={!state.canUndo}
        onClick={() => editor.chain().focus().undo().run()}
      >
        <Undo2 size={16} />
      </NotesIconButton>
      <NotesIconButton
        label={c.redo.replace("{mod}", modifier)}
        disabled={!state.canRedo}
        onClick={() => editor.chain().focus().redo().run()}
      >
        <Redo2 size={16} />
      </NotesIconButton>
    </div>
  );
}
