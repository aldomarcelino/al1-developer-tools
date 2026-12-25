"use client";

import { ChevronDown, ChevronRight, Database, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { Snackbar } from "@/components/ui/snackbar";
import { toolCopy, tools } from "@/config/tools";
import { useSnackbar } from "@/hooks/use-snackbar";
import { formatNoteTime } from "@/lib/notes/notes";
import { SETTINGS_CHANGE_EVENT } from "@/lib/browser/settings";
import { useI18n } from "@/lib/i18n/context";
import {
  deleteLocalData,
  listLocalData,
  type LocalDataEntry,
  type LocalDataSelection,
} from "../lib/local-data";
import type { LocalDataItem } from "../lib/local-data-items";
import styles from "../styles.module.css";

type Selection = Record<string, true | string[]>;

function selectionFrom(targets: readonly LocalDataSelection[]): Selection {
  return Object.fromEntries(
    targets.map(({ group, items }) => [group.id, items?.map(({ id }) => id) ?? true])
  );
}

function selectionCount(targets: readonly LocalDataSelection[]) {
  return targets.reduce((count, { items }) => count + (items?.length ?? 1), 0);
}

export function LocalDataManager() {
  const { locale, t } = useI18n();
  const copy = t.settings.dataManager;
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<LocalDataEntry[]>();
  const [selected, setSelected] = useState<Selection>({});
  const [confirmation, setConfirmation] = useState<LocalDataSelection[]>([]);
  const [deleting, setDeleting] = useState(false);
  const [failedSelections, setFailedSelections] = useState<LocalDataSelection[]>([]);

  useEffect(() => {
    if (!open) return;
    let version = 0;

    const refresh = async () => {
      const current = ++version;
      const next = await listLocalData();
      if (current === version) setEntries(next);
    };

    void refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener("focus", refresh);
    window.addEventListener(SETTINGS_CHANGE_EVENT, refresh);
    return () => {
      version += 1;
      window.removeEventListener("storage", refresh);
      window.removeEventListener("focus", refresh);
      window.removeEventListener(SETTINGS_CHANGE_EVENT, refresh);
    };
  }, [open]);

  const labelFor = (group: LocalDataEntry["group"]): string => {
    if ("label" in group) return copy.labels[group.label];
    const tool = tools.find(({ slug }) => slug === group.tool);
    return tool ? toolCopy(tool, locale).name : group.tool;
  };

  const itemLabel = ({ title, kind }: LocalDataItem) => {
    const name = title || copy.untitledItem;
    return kind ? `${name} · ${copy.itemKinds[kind]}` : name;
  };
  const sorted = (entries ?? [])
    .map((entry) => ({ ...entry, label: labelFor(entry.group) }))
    .sort((a, b) => a.label.localeCompare(b.label, locale));
  const selectedEntries = sorted.flatMap(({ group, items }): LocalDataSelection[] => {
    const selection = selected[group.id];
    if (selection === true) return [{ group }];
    const picked = items?.filter(({ id }) => selection?.includes(id));
    return picked?.length ? [{ group, items: picked }] : [];
  });
  const selectedCount = selectionCount(selectedEntries);
  const allSelected =
    sorted.length > 0 && sorted.every(({ group }) => selected[group.id] === true);

  const handleDelete = async () => {
    if (deleting || confirmation.length === 0) return;
    const target = confirmation;
    setConfirmation([]);
    setDeleting(true);
    setFailedSelections([]);
    dismissSnackbar();

    const failed = await deleteLocalData(target);
    setEntries(await listLocalData());
    setSelected(selectionFrom(failed));
    setFailedSelections(failed);
    setDeleting(false);

    const successful = target.filter((selection) => !failed.includes(selection));
    const groups = successful.filter(({ items }) => !items).length;
    const items = selectionCount(successful) - groups;
    const format = new Intl.NumberFormat(locale);
    const messages = [];
    if (items) {
      messages.push(
        (items === 1 ? copy.deletedItem : copy.deletedItems).replace(
          "{count}",
          format.format(items)
        )
      );
    }
    if (groups) {
      messages.push(
        (groups === 1 ? copy.deletedGroup : copy.deletedGroups).replace(
          "{count}",
          format.format(groups)
        )
      );
    }
    if (messages.length) showSnackbar(messages.join(" "));
  };

  return (
    <section
      className={`${styles.row} ${styles.rowInlineAction}`}
      aria-labelledby="setting-local-data-label"
    >
      <div className={styles.info}>
        <h2 id="setting-local-data-label" className={styles.label}>
          <span className={styles.mobileRowIcon} data-tone="lilac" aria-hidden="true">
            <Database size={16} />
          </span>
          <span>{t.settings.localDataLabel}</span>
        </h2>
        <p className={styles.description}>{copy.description}</p>
      </div>
      <div className={styles.controlGroup}>
        <button
          type="button"
          className={`${styles.actionButton} ${styles.mobileInlinePill}`}
          aria-haspopup="dialog"
          disabled={deleting}
          onClick={() => {
            dismissSnackbar();
            setEntries(undefined);
            setOpen(true);
          }}
        >
          <Database size={14} className={styles.desktopBtnIcon} aria-hidden="true" />
          <span className={styles.desktopBtnLabel}>{copy.open}</span>
          <span className={styles.mobileBtnLabel}>
            {locale === "id" ? "Kelola" : "Manage"}
          </span>
          <ChevronRight size={14} className={styles.mobileBtnIcon} aria-hidden="true" />
        </button>
      </div>

      <ModalDialog
        open={open}
        onClose={() => {
          setOpen(false);
          setSelected({});
          setFailedSelections([]);
        }}
        title={t.settings.localDataLabel}
        maxWidth={680}
        className={styles.dataModal}
        footer={
          sorted.length > 0 && (
            <>
              <button
                type="button"
                className={styles.actionButton}
                disabled={deleting}
                onClick={() =>
                  setSelected(
                    allSelected
                      ? {}
                      : selectionFrom(sorted.map(({ group }) => ({ group })))
                  )
                }
              >
                {allSelected ? copy.clearSelection : copy.selectAll}
              </button>
              <button
                type="button"
                className={`${styles.actionButton} ${styles.dangerButton}`}
                disabled={deleting || !selectedCount}
                onClick={() => setConfirmation(selectedEntries)}
              >
                <Trash2 size={14} aria-hidden="true" />
                {copy.deleteSelected}
                {selectedCount > 0 && ` (${selectedCount})`}
              </button>
            </>
          )
        }
      >
        <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} dialogOverlay />
        <p className={styles.description}>
          {copy.instructions}
          <Link href="/privacy" className={styles.inlineLink}>
            {t.settings.localDataPrivacyLink}
          </Link>
        </p>

        <div role="status" className={styles.dataFeedback}>
          {!entries && <p>{copy.loading}</p>}
          {entries?.length === 0 && <p>{copy.empty}</p>}
          {deleting && <p>{copy.deleting}</p>}
          {failedSelections.length > 0 && (
            <p className={styles.dataError}>
              {copy.deleteFailed.replace(
                "{groups}",
                failedSelections.map(({ group }) => labelFor(group)).join(", ")
              )}
            </p>
          )}
        </div>

        {sorted.length > 0 && (
          <ul className={styles.dataList}>
            {sorted.map(({ group, items, label, status }) => {
              const selection = selected[group.id];
              const hasItems = Boolean(items?.length);
              const partial =
                Array.isArray(selection) &&
                Boolean(items?.some(({ id }) => selection.includes(id)));
              return (
                <li className={styles.dataGroup} key={group.id}>
                  <label className={styles.dataOption}>
                    <input
                      type="checkbox"
                      aria-label={
                        hasItems ? copy.selectGroup.replace("{group}", label) : undefined
                      }
                      ref={(input) => {
                        if (input) input.indeterminate = partial;
                      }}
                      checked={selection === true}
                      disabled={deleting}
                      onChange={(event) => {
                        const { checked } = event.currentTarget;
                        setSelected((previous) => ({
                          ...previous,
                          [group.id]: checked ? true : [],
                        }));
                      }}
                    />
                    <span>
                      {label}
                      {status === "unavailable" && (
                        <small className={styles.dataUnavailable}>
                          {copy.unavailable}
                        </small>
                      )}
                    </span>
                  </label>
                  {hasItems && (
                    <details className={styles.dataItems}>
                      <summary className={styles.dataItemsToggle}>
                        <ChevronDown size={14} aria-hidden="true" />
                        {copy.showItems.replace("{count}", String(items?.length))}
                      </summary>
                      <ul className={styles.dataList}>
                        {items?.map((item) => (
                          <li key={item.id}>
                            <label className={styles.dataOption}>
                              <input
                                type="checkbox"
                                checked={
                                  selection === true ||
                                  Boolean(selection?.includes(item.id))
                                }
                                disabled={deleting}
                                onChange={(event) => {
                                  const { checked } = event.currentTarget;
                                  const ids =
                                    selection === true
                                      ? items.map(({ id }) => id)
                                      : (selection ?? []);
                                  setSelected((previous) => ({
                                    ...previous,
                                    [group.id]: checked
                                      ? [...ids, item.id]
                                      : ids.filter((id) => id !== item.id),
                                  }));
                                }}
                              />
                              <span>
                                {itemLabel(item)}
                                {item.updatedAt !== undefined && (
                                  <small className={styles.dataUnavailable}>
                                    {formatNoteTime(item.updatedAt, locale)}
                                  </small>
                                )}
                              </span>
                            </label>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </ModalDialog>

      <ConfirmDialog
        open={confirmation.length > 0}
        onClose={() => setConfirmation([])}
        onConfirm={handleDelete}
        eyebrow={t.settings.localDataLabel}
        title={copy.confirmTitle}
        description={copy.confirmDescription}
        confirmLabel={copy.deleteSelected}
      >
        <ul className={styles.dataConfirmList}>
          {confirmation.map(({ group, items }) => (
            <li key={group.id}>
              {items
                ? labelFor(group)
                : copy.selectGroup.replace("{group}", labelFor(group))}
              {items && group.itemDeletionNote && (
                <small className={styles.dataUnavailable}>
                  {copy.itemDeletionNotes[group.itemDeletionNote]}
                </small>
              )}
              {items && (
                <ul>
                  {items.map((item) => (
                    <li key={item.id}>{itemLabel(item)}</li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </ConfirmDialog>
      {!open && snackbar && <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />}
    </section>
  );
}
