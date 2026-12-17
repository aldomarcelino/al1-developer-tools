"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import {
  Bold,
  Check,
  CheckCircle2,
  Heading1,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  LayoutTemplate,
  List,
  ListChecks,
  ListOrdered,
  Maximize2,
  Minimize2,
  PanelRight,
  Plus,
  Quote,
  Redo2,
  RefreshCw,
  FileInput,
  Star,
  Trash2,
  Underline as UnderlineIcon,
  Undo2,
  X,
} from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { CustomSelect } from "@/components/ui/custom-select";
import { DatePicker } from "@/components/ui/date-picker";
import { InlineTitleInput } from "@/components/ui/inline-title-input";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { TextField } from "@/components/ui/text-field";
import { TimePicker } from "@/components/ui/time-picker";
import { useI18n } from "@/lib/i18n/context";
import { formatMessage } from "@/lib/i18n/format-message";
import { processImageFile, type NoteRichDocument } from "@/lib/notes/note-rich-text";
import {
  MOOD_IDS,
  SECONDARY_EMOTION_IDS,
  type JournalAttachment,
  type JournalCollection,
  type JournalEntry,
  type JournalTag,
  type SecondaryEmotionId,
} from "../types";
import type { SaveStatus } from "../hooks/use-journal-store";
import {
  fetchEcosystemReflectionBlocks,
  type EcosystemImportBlock,
} from "../lib/ecosystem";
import { createId, normalizeTag } from "../lib/model";
import {
  appendSectionToRichDocument,
  countWordsAndChars,
  extractPlainText,
  safeValidateRichDocument,
  sanitizeHtmlFragment,
} from "../lib/rich-text";
import { DAILY_PROMPTS, getDailyPromptIndex } from "../lib/templates";
import { MascotCompanion } from "./mascot-companion";
import { MoodIcon } from "./mood-icon";
import styles from "../styles.module.css";

interface JournalEditorProps {
  entry: JournalEntry;
  collections: readonly JournalCollection[];
  allTags: readonly JournalTag[];
  saveStatus: SaveStatus;
  showMascot: boolean;
  editorWidth: "comfortable" | "wide";
  distractionFree: boolean;
  onToggleDistractionFree: () => void;
  onChangeEntry: (updated: JournalEntry, immediate?: boolean) => void;
  onNewEntrySameDay: () => void;
  onOpenTemplates: () => void;
  onDismissMascot: () => void;
  onNotify: (message: string, variant?: "success" | "error" | "info") => void;
}

export function JournalEditor({
  entry,
  collections,
  allTags,
  saveStatus,
  showMascot,
  editorWidth,
  distractionFree,
  onToggleDistractionFree,
  onChangeEntry,
  onNewEntrySameDay,
  onOpenTemplates,
  onDismissMascot,
  onNotify,
}: JournalEditorProps) {
  const { locale, t } = useI18n();
  const c = t.journalStudio;
  const ec = c.editor;

  const [detailsOpen, setDetailsOpen] = useState(true);
  const [tagDraft, setTagDraft] = useState("");
  const [celebrating, setCelebrating] = useState(false);
  const [promptIdx, setPromptIdx] = useState(() =>
    getDailyPromptIndex(entry.journalDate)
  );
  const [ecosystemOpen, setEcosystemOpen] = useState(false);
  const [ecosystemBlocks, setEcosystemBlocks] = useState<EcosystemImportBlock[]>([]);
  const [ecosystemLoading, setEcosystemLoading] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState<JournalAttachment | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const entryRef = useRef(entry);
  useEffect(() => {
    entryRef.current = entry;
  }, [entry]);

  const lastEntryIdRef = useRef(entry.id);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      Placeholder.configure({
        placeholder: ec.bodyPlaceholder,
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
    ],
    content: entry.content,
    editorProps: {
      attributes: {
        class: styles.prosemirrorBody,
        "aria-label": ec.bodyPlaceholder,
      },
      transformPastedHTML(html) {
        return sanitizeHtmlFragment(html);
      },
    },
    onUpdate({ editor: ed }) {
      const json = safeValidateRichDocument(ed.getJSON() as NoteRichDocument);
      const plainText = extractPlainText(json);
      const { wordCount, charCount } = countWordsAndChars(plainText);
      const current = entryRef.current;
      onChangeEntry(
        {
          ...current,
          content: json,
          plainText,
          wordCount,
          charCount,
          updatedAt: new Date().toISOString(),
        },
        false
      );
    },
  });

  // Sync TipTap document when user switches to a different entry ID
  useEffect(() => {
    if (!editor) return;
    if (lastEntryIdRef.current !== entry.id) {
      lastEntryIdRef.current = entry.id;
      editor.commands.setContent(entry.content, { emitUpdate: false });
    }
  }, [editor, entry.id, entry.content]);

  // Keyboard shortcuts: Cmd/Ctrl+S saves immediately, Cmd/Ctrl+Shift+F toggles Focus Mode, Esc exits Focus Mode
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && distractionFree) {
        event.preventDefault();
        onToggleDistractionFree();
        return;
      }
      const mod = event.metaKey || event.ctrlKey;
      if (!mod) return;
      if (event.key.toLowerCase() === "s") {
        event.preventDefault();
        onChangeEntry({ ...entryRef.current, updatedAt: new Date().toISOString() }, true);
      } else if (event.shiftKey && event.key.toLowerCase() === "f") {
        event.preventDefault();
        onToggleDistractionFree();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [distractionFree, onChangeEntry, onToggleDistractionFree]);

  const patchEntry = useCallback(
    (patch: Partial<JournalEntry>, immediate = false) => {
      onChangeEntry(
        {
          ...entryRef.current,
          ...patch,
          updatedAt: new Date().toISOString(),
        },
        immediate
      );
    },
    [onChangeEntry]
  );

  const handleCompleteToggle = () => {
    const nextDraft = !entry.isDraft;
    patchEntry({ isDraft: nextDraft }, true);
    if (!nextDraft) {
      setCelebrating(true);
      onNotify(ec.completedToast, "success");
      setTimeout(() => setCelebrating(false), 3200);
    }
  };

  const addTag = (raw: string) => {
    const clean = normalizeTag(raw);
    if (!clean || entry.tags.includes(clean)) {
      setTagDraft("");
      return;
    }
    patchEntry({ tags: [...entry.tags, clean] }, true);
    setTagDraft("");
  };

  const removeTag = (tag: string) => {
    patchEntry({ tags: entry.tags.filter((tItem) => tItem !== tag) }, true);
  };

  const toggleSecondaryEmotion = (emotion: SecondaryEmotionId) => {
    const exists = entry.secondaryEmotions.includes(emotion);
    const next = exists
      ? entry.secondaryEmotions.filter((item) => item !== emotion)
      : entry.secondaryEmotions.length < 6
        ? [...entry.secondaryEmotions, emotion]
        : entry.secondaryEmotions;
    patchEntry({ secondaryEmotions: next }, true);
  };

  const handlePhotoSelect = async (file: File | null) => {
    if (!file) return;
    if (entry.attachments.length >= 8) {
      onNotify("Maximum 8 photos per entry.", "info");
      return;
    }
    try {
      const processed = await processImageFile(file);
      const dataUrl = processed.src;
      const attachment: JournalAttachment = {
        id: createId("att"),
        name: (processed.alt || file.name).slice(0, 100),
        mimeType: file.type || "image/webp",
        sizeBytes: Math.round((dataUrl.length * 3) / 4),
        dataUrl,
        createdAt: new Date().toISOString(),
      };
      patchEntry({ attachments: [...entry.attachments, attachment] }, true);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Could not attach image.", "error");
    }
  };

  const removeAttachment = (attachmentId: string) => {
    patchEntry(
      { attachments: entry.attachments.filter((a) => a.id !== attachmentId) },
      true
    );
  };

  const insertPromptIntoEditor = (promptText: string) => {
    if (!editor) return;
    editor
      .chain()
      .focus("end")
      .insertContent([
        {
          type: "heading",
          attrs: { level: 3 },
          content: [{ type: "text", text: promptText }],
        },
        { type: "paragraph" },
      ])
      .run();
  };

  const openEcosystemModal = async () => {
    setEcosystemOpen(true);
    setEcosystemLoading(true);
    const blocks = await fetchEcosystemReflectionBlocks(entry.journalDate);
    setEcosystemBlocks(blocks);
    setEcosystemLoading(false);
  };

  const insertEcosystemBlock = (block: EcosystemImportBlock) => {
    const nextDoc = appendSectionToRichDocument(entry.content, block.title, block.items);
    if (editor) {
      editor.commands.setContent(nextDoc, { emitUpdate: false });
    }
    const plainText = extractPlainText(nextDoc);
    const { wordCount, charCount } = countWordsAndChars(plainText);
    patchEntry({ content: nextDoc, plainText, wordCount, charCount }, true);
    onNotify(ec.ecosystem.insertedToast, "success");
    setEcosystemOpen(false);
  };

  const suggestedTags = useMemo(
    () => allTags.filter((tag) => !entry.tags.includes(tag.name)).slice(0, 6),
    [allTags, entry.tags]
  );

  const activeCollections = useMemo(
    () => collections.filter((col) => !col.archived || col.id === entry.collectionId),
    [collections, entry.collectionId]
  );

  const currentPrompt = DAILY_PROMPTS[promptIdx % DAILY_PROMPTS.length];
  const promptText = locale === "id" ? currentPrompt.idCopy : currentPrompt.en;

  const saveLabel =
    saveStatus === "saving"
      ? ec.saveStatusSaving
      : saveStatus === "saved"
        ? ec.saveStatusSaved
        : saveStatus === "error"
          ? ec.saveStatusError
          : ec.saveStatusIdle;

  return (
    <div
      className={`${styles.editorWorkspace} ${
        distractionFree ? styles.editorDistractionFree : ""
      }`}
    >
      {/* Main Writing Canvas */}
      <div
        className={`${styles.editorMainColumn} ${
          editorWidth === "wide" ? styles.editorMainWide : ""
        }`}
      >
        {/* Top Editor Action Strip */}
        <div className={styles.editorTopBar}>
          <div className={styles.editorDateTimeRow}>
            <DatePicker
              label={ec.dateLabel}
              locale={locale}
              value={entry.journalDate}
              onChange={(date) => {
                if (date) patchEntry({ journalDate: date }, true);
              }}
              variant="compact"
              className={styles.editorMetaInput}
            />
            <TimePicker
              label={ec.timeLabel}
              value={entry.journalTime}
              onChange={(time) => {
                if (time) patchEntry({ journalTime: time }, true);
              }}
              variant="compact"
              className={styles.editorMetaInput}
            />
          </div>

          <div className={styles.editorCommitActions}>
            <span
              title={entry.isDraft ? ec.draftBadge : ec.completedBadge}
              className={`${styles.statusPill} ${
                entry.isDraft ? styles.statusDraft : styles.statusComplete
              }`}
            >
              {entry.isDraft ? ec.draftBadge : ec.completedBadge}
            </span>
            <ActionButton
              variant={entry.isDraft ? "primary" : "secondary"}
              size="sm"
              className={styles.editorCommitButton}
              aria-label={entry.isDraft ? ec.markComplete : ec.markDraft}
              title={entry.isDraft ? ec.markComplete : ec.markDraft}
              onClick={handleCompleteToggle}
            >
              <CheckCircle2 size={14} aria-hidden="true" />
              <span>{entry.isDraft ? ec.markComplete : ec.markDraft}</span>
            </ActionButton>
          </div>
        </div>

        <div className={styles.editorToolbar} role="toolbar" aria-label={ec.toolbarLabel}>
          {editor && (
            <div className={styles.editorFormatting}>
              <button
                type="button"
                className={`${styles.toolbarBtn} ${
                  editor.isActive("heading", { level: 1 }) ? styles.toolbarBtnActive : ""
                }`}
                onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
                aria-label={ec.toolbar.h1}
                title={ec.toolbar.h1}
              >
                <Heading1 size={15} />
              </button>
              <button
                type="button"
                className={`${styles.toolbarBtn} ${
                  editor.isActive("heading", { level: 2 }) ? styles.toolbarBtnActive : ""
                }`}
                onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
                aria-label={ec.toolbar.h2}
                title={ec.toolbar.h2}
              >
                <Heading2 size={15} />
              </button>
              <button
                type="button"
                className={`${styles.toolbarBtn} ${
                  editor.isActive("heading", { level: 3 }) ? styles.toolbarBtnActive : ""
                }`}
                onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
                aria-label={ec.toolbar.h3}
                title={ec.toolbar.h3}
              >
                <Heading3 size={15} />
              </button>

              <span className={styles.toolbarDivider} aria-hidden="true" />

              <button
                type="button"
                className={`${styles.toolbarBtn} ${
                  editor.isActive("bold") ? styles.toolbarBtnActive : ""
                }`}
                onClick={() => editor.chain().focus().toggleBold().run()}
                aria-label={ec.toolbar.bold}
                title={ec.toolbar.bold}
              >
                <Bold size={15} />
              </button>
              <button
                type="button"
                className={`${styles.toolbarBtn} ${
                  editor.isActive("italic") ? styles.toolbarBtnActive : ""
                }`}
                onClick={() => editor.chain().focus().toggleItalic().run()}
                aria-label={ec.toolbar.italic}
                title={ec.toolbar.italic}
              >
                <Italic size={15} />
              </button>
              <button
                type="button"
                className={`${styles.toolbarBtn} ${
                  editor.isActive("underline") ? styles.toolbarBtnActive : ""
                }`}
                onClick={() => editor.chain().focus().toggleUnderline().run()}
                aria-label={ec.toolbar.underline}
                title={ec.toolbar.underline}
              >
                <UnderlineIcon size={15} />
              </button>

              <span className={styles.toolbarDivider} aria-hidden="true" />

              <button
                type="button"
                className={`${styles.toolbarBtn} ${
                  editor.isActive("bulletList") ? styles.toolbarBtnActive : ""
                }`}
                onClick={() => editor.chain().focus().toggleBulletList().run()}
                aria-label={ec.toolbar.bulletList}
                title={ec.toolbar.bulletList}
              >
                <List size={15} />
              </button>
              <button
                type="button"
                className={`${styles.toolbarBtn} ${
                  editor.isActive("orderedList") ? styles.toolbarBtnActive : ""
                }`}
                onClick={() => editor.chain().focus().toggleOrderedList().run()}
                aria-label={ec.toolbar.orderedList}
                title={ec.toolbar.orderedList}
              >
                <ListOrdered size={15} />
              </button>
              <button
                type="button"
                className={`${styles.toolbarBtn} ${
                  editor.isActive("taskList") ? styles.toolbarBtnActive : ""
                }`}
                onClick={() => editor.chain().focus().toggleTaskList().run()}
                aria-label={ec.toolbar.taskList}
                title={ec.toolbar.taskList}
              >
                <ListChecks size={15} />
              </button>
              <button
                type="button"
                className={`${styles.toolbarBtn} ${
                  editor.isActive("blockquote") ? styles.toolbarBtnActive : ""
                }`}
                onClick={() => editor.chain().focus().toggleBlockquote().run()}
                aria-label={ec.toolbar.blockquote}
                title={ec.toolbar.blockquote}
              >
                <Quote size={15} />
              </button>

              <span className={styles.toolbarDivider} aria-hidden="true" />

              <button
                type="button"
                className={styles.toolbarBtn}
                onClick={() => editor.chain().focus().undo().run()}
                disabled={!editor.can().undo()}
                aria-label={ec.toolbar.undo}
                title={ec.toolbar.undo}
              >
                <Undo2 size={15} />
              </button>
              <button
                type="button"
                className={styles.toolbarBtn}
                onClick={() => editor.chain().focus().redo().run()}
                disabled={!editor.can().redo()}
                aria-label={ec.toolbar.redo}
                title={ec.toolbar.redo}
              >
                <Redo2 size={15} />
              </button>

              <button
                type="button"
                className={styles.toolbarBtn}
                onClick={() => fileInputRef.current?.click()}
                aria-label={ec.toolbar.image}
                title={ec.toolbar.image}
              >
                <ImagePlus size={15} />
              </button>
              <TextField
                standalone
                ref={fileInputRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  void handlePhotoSelect(file);
                  e.target.value = "";
                }}
              />
            </div>
          )}
          <div className={styles.editorTopActions}>
            <ActionButton
              variant="ghost"
              size="sm"
              onClick={onOpenTemplates}
              iconOnly
              aria-label={ec.fromTemplate}
              title={ec.fromTemplate}
            >
              <LayoutTemplate size={14} aria-hidden="true" />
            </ActionButton>

            <ActionButton
              variant="ghost"
              size="sm"
              onClick={() => void openEcosystemModal()}
              iconOnly
              aria-label={ec.importRamupod}
              title={ec.importRamupod}
            >
              <FileInput size={14} aria-hidden="true" />
            </ActionButton>

            <ActionButton
              variant="ghost"
              size="sm"
              iconOnly
              active={entry.favorite}
              aria-label={entry.favorite ? ec.unfavorite : ec.favorite}
              title={entry.favorite ? ec.unfavorite : ec.favorite}
              onClick={() => patchEntry({ favorite: !entry.favorite }, true)}
            >
              <Star
                size={15}
                fill={entry.favorite ? "currentColor" : "none"}
                aria-hidden="true"
              />
            </ActionButton>

            <ActionButton
              variant="ghost"
              size="sm"
              iconOnly
              active={distractionFree}
              aria-label={distractionFree ? ec.exitDistractionFree : ec.distractionFree}
              title={distractionFree ? ec.exitDistractionFree : ec.distractionFree}
              onClick={onToggleDistractionFree}
            >
              {distractionFree ? (
                <Minimize2 size={15} aria-hidden="true" />
              ) : (
                <Maximize2 size={15} aria-hidden="true" />
              )}
            </ActionButton>

            {!distractionFree && (
              <ActionButton
                variant="ghost"
                size="sm"
                iconOnly
                active={detailsOpen}
                aria-label={ec.toggleDetails}
                title={ec.toggleDetails}
                onClick={() => setDetailsOpen((prev) => !prev)}
              >
                <PanelRight size={15} aria-hidden="true" />
              </ActionButton>
            )}
          </div>
        </div>

        {/* Writing Paper Surface */}
        <div className={styles.writingPaper}>
          <InlineTitleInput
            size="lg"
            spellCheck
            value={entry.title}
            onChange={(e) => patchEntry({ title: e.target.value }, false)}
            placeholder={ec.titlePlaceholder}
            aria-label={ec.titlePlaceholder}
            className={styles.entryTitleInput}
          />

          <div className={styles.editorBodyWrap}>
            <EditorContent editor={editor} />
          </div>

          {/* Attached Photos Gallery */}
          {entry.attachments.length > 0 && (
            <div className={styles.attachmentGrid}>
              {entry.attachments.map((att) => (
                <figure key={att.id} className={styles.attachmentCard}>
                  <button
                    type="button"
                    className={styles.attachmentOpenBtn}
                    onClick={() => setLightboxPhoto(att)}
                    aria-label={att.name}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={att.dataUrl}
                      alt={att.name}
                      className={styles.attachmentThumb}
                      loading="lazy"
                    />
                  </button>
                  <button
                    type="button"
                    className={styles.attachmentRemoveBtn}
                    onClick={() => removeAttachment(att.id)}
                    aria-label={ec.removePhoto}
                    title={ec.removePhoto}
                  >
                    <Trash2 size={13} aria-hidden="true" />
                  </button>
                </figure>
              ))}
            </div>
          )}
        </div>

        {/* Bottom Status Bar */}
        <div className={styles.editorStatusBar}>
          <div className={styles.editorCounts}>
            <span>{formatMessage(ec.wordCount, { words: entry.wordCount })}</span>
            <span aria-hidden="true">·</span>
            <span>{formatMessage(ec.charCount, { chars: entry.charCount })}</span>
          </div>
          <div className={styles.editorSaveGroup}>
            <span
              className={`${styles.saveIndicator} ${
                saveStatus === "error" ? styles.saveIndicatorError : ""
              }`}
              role="status"
              aria-live="polite"
            >
              {saveStatus === "saved" && <Check size={13} aria-hidden="true" />}
              {saveLabel}
            </span>
            <button
              type="button"
              className={styles.textLinkBtn}
              onClick={onNewEntrySameDay}
            >
              <Plus size={13} aria-hidden="true" />
              {ec.newEntrySameDay}
            </button>
          </div>
        </div>
      </div>

      {/* Contextual Right Details Panel */}
      {!distractionFree && detailsOpen && (
        <aside className={styles.editorContextRail} aria-label={ec.detailsTitle}>
          <MascotCompanion
            scene={celebrating ? "celebrate" : "writing"}
            visible={showMascot}
            onDismiss={onDismissMascot}
            compact
          />

          {/* Mood Selection */}
          <div className={styles.railCard}>
            <div className={styles.railCardHeader}>
              <span className={styles.microLabel}>{ec.moodSection}</span>
              {entry.mood && (
                <button
                  type="button"
                  className={styles.textLinkBtn}
                  onClick={() => patchEntry({ mood: null, secondaryEmotions: [] }, true)}
                >
                  {ec.clearMood}
                </button>
              )}
            </div>
            <div className={styles.compactMoodGrid}>
              {MOOD_IDS.map((mood) => {
                const active = entry.mood === mood;
                return (
                  <button
                    key={mood}
                    type="button"
                    aria-pressed={active}
                    data-mood={mood}
                    className={`${styles.compactMoodBtn} ${
                      active ? styles.compactMoodBtnActive : ""
                    }`}
                    onClick={() => patchEntry({ mood: active ? null : mood }, true)}
                    title={c.moods[mood]}
                  >
                    <MoodIcon mood={mood} size={30} />
                    <span>{c.moods[mood]}</span>
                  </button>
                );
              })}
            </div>

            {entry.mood && (
              <div className={styles.chipWrapCompact}>
                {SECONDARY_EMOTION_IDS.slice(0, 10).map((emotion) => {
                  const selected = entry.secondaryEmotions.includes(emotion);
                  return (
                    <button
                      key={emotion}
                      type="button"
                      aria-pressed={selected}
                      className={`${styles.chipBtn} ${selected ? styles.chipBtnActive : ""}`}
                      onClick={() => toggleSecondaryEmotion(emotion)}
                    >
                      {c.emotions[emotion]}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Collection Picker */}
          <div className={styles.railCard}>
            <CustomSelect
              label={ec.collectionSection}
              value={
                activeCollections.find((col) => col.id === entry.collectionId)?.id ?? ""
              }
              onChange={(collectionId) =>
                patchEntry({ collectionId: collectionId || null }, true)
              }
              options={[
                { value: "", label: ec.noCollection },
                ...activeCollections.map((col) => ({ value: col.id, label: col.name })),
              ]}
              layout="stacked"
              variant="compact"
            />
          </div>

          {/* Tags Input */}
          <div className={styles.railCard}>
            <div className={styles.tagInputRow}>
              <TextField
                label={ec.tagsSection}
                type="text"
                value={tagDraft}
                onChange={(e) => setTagDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === ",") {
                    e.preventDefault();
                    addTag(tagDraft);
                  }
                }}
                placeholder={ec.tagPlaceholder}
                variant="compact"
                fieldClassName={styles.tagDraftField}
              />
              <ActionButton
                iconOnly
                onClick={() => addTag(tagDraft)}
                aria-label={ec.addTag}
              >
                <Plus size={14} aria-hidden="true" />
              </ActionButton>
            </div>
            {entry.tags.length > 0 && (
              <div className={styles.tagPillsRow}>
                {entry.tags.map((tag) => (
                  <span key={tag} className={styles.tagPill}>
                    #{tag}
                    <button
                      type="button"
                      onClick={() => removeTag(tag)}
                      aria-label={`Remove ${tag}`}
                    >
                      <X size={11} />
                    </button>
                  </span>
                ))}
              </div>
            )}
            {suggestedTags.length > 0 && (
              <div className={styles.suggestedTagsRow}>
                {suggestedTags.map((tag) => (
                  <button
                    key={tag.name}
                    type="button"
                    className={styles.suggestedTagBtn}
                    onClick={() => addTag(tag.name)}
                  >
                    +#{tag.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Gentle Prompt Companion */}
          <div className={styles.railCard}>
            <div className={styles.railCardHeader}>
              <span className={styles.microLabel}>{ec.promptCompanion}</span>
              <button
                type="button"
                className={styles.iconGhostBtn}
                onClick={() => setPromptIdx((prev) => (prev + 1) % DAILY_PROMPTS.length)}
                aria-label={c.overview.shufflePrompt}
              >
                <RefreshCw size={13} />
              </button>
            </div>
            <p className={styles.railPromptText}>“{promptText}”</p>
            <ActionButton
              variant="secondary"
              size="sm"
              onClick={() => insertPromptIntoEditor(promptText)}
            >
              {ec.insertPrompt}
            </ActionButton>
          </div>
        </aside>
      )}

      {/* Photo Attachment Lightbox */}
      <ModalDialog
        open={lightboxPhoto !== null}
        onClose={() => setLightboxPhoto(null)}
        title={lightboxPhoto?.name ?? ec.attachmentsSection}
        eyebrow={ec.attachmentsSection}
        maxWidth={780}
      >
        {lightboxPhoto && (
          <div className={styles.lightboxBody}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxPhoto.dataUrl}
              alt={lightboxPhoto.name}
              className={styles.lightboxImage}
            />
            <div className={styles.modalActionsRight}>
              <ActionButton
                variant="danger"
                size="sm"
                onClick={() => {
                  removeAttachment(lightboxPhoto.id);
                  setLightboxPhoto(null);
                }}
              >
                <Trash2 size={14} aria-hidden="true" />
                {ec.removePhoto}
              </ActionButton>
            </div>
          </div>
        )}
      </ModalDialog>

      {/* Opt-In Ecosystem Import Modal */}
      <ModalDialog
        open={ecosystemOpen}
        onClose={() => setEcosystemOpen(false)}
        title={ec.ecosystem.title}
        eyebrow="Ramupod"
        maxWidth={560}
      >
        <p className={styles.modalLead}>{ec.ecosystem.description}</p>
        {ecosystemLoading ? (
          <p className={styles.sectionSub}>Loading local activity…</p>
        ) : ecosystemBlocks.length === 0 ? (
          <div className={styles.emptyStateBox}>
            <p className={styles.sectionSub}>{ec.ecosystem.empty}</p>
          </div>
        ) : (
          <div className={styles.ecosystemList}>
            {ecosystemBlocks.map((block) => (
              <div key={block.source} className={styles.ecosystemCard}>
                <div className={styles.ecosystemCardHead}>
                  <strong>{block.title}</strong>
                  <ActionButton
                    variant="primary"
                    size="sm"
                    onClick={() => insertEcosystemBlock(block)}
                  >
                    {ec.ecosystem.insertButton}
                  </ActionButton>
                </div>
                <ul className={styles.ecosystemBulletList}>
                  {block.items.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </ModalDialog>
    </div>
  );
}
