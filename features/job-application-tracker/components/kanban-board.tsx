"use client";

import { useMemo, useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragCancelEvent,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Archive,
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit3,
  MoreHorizontal,
  Plus,
  Trash2,
} from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { CustomSelect } from "@/components/ui/custom-select";
import type { Dictionary } from "@/lib/i18n/dictionaries";

type TrackerCopy = Dictionary["jobApplicationTracker"];
import {
  diffCalendarDays,
  getNextActionForApplication,
  parseLocalDate,
} from "../lib/attention";
import { getCompanyAvatarColor, getCompanyInitials } from "../lib/model";
import {
  APPLICATION_STAGES,
  TERMINAL_STAGES,
  type ApplicationStage,
  type JobApplication,
  type RecruitmentEvent,
} from "../types";
import styles from "../tracker.module.css";

interface KanbanBoardProps {
  applications: JobApplication[];
  events: RecruitmentEvent[];
  attentionAppIds: Set<string>;
  collapsedStages: ApplicationStage[];
  hideTerminalStages: boolean;
  copy: TrackerCopy;
  locale: Locale;
  onToggleCollapseStage: (stage: ApplicationStage) => void;
  onMoveStage: (applicationId: string, toStage: ApplicationStage) => void;
  onReorderStage: (stage: ApplicationStage, orderedIds: string[]) => void;
  onOpenApplication: (applicationId: string) => void;
  onQuickAddInStage: (stage: ApplicationStage) => void;
  onEditApplication: (app: JobApplication) => void;
  onDuplicateApplication: (applicationId: string) => void;
  onArchiveApplication: (applicationId: string, archived: boolean) => void;
  onDeleteApplication: (app: JobApplication) => void;
}

function formatAppliedAgo(dateStr: string | undefined, copy: TrackerCopy): string | null {
  if (!dateStr) return null;
  const days = diffCalendarDays(parseLocalDate(dateStr), new Date());
  if (days <= 0) return `${copy.board.appliedAgo} ${copy.board.today}`;
  if (days === 1) return `${copy.board.appliedAgo} ${copy.board.dayAgo}`;
  return `${copy.board.appliedAgo} ${copy.board.daysAgo.replace("{days}", String(days))}`;
}

interface CardProps {
  app: JobApplication;
  events: RecruitmentEvent[];
  isAttention: boolean;
  copy: TrackerCopy;
  locale: Locale;
  onOpen: () => void;
  onMoveStage: (toStage: ApplicationStage) => void;
  onEdit: () => void;
  onDuplicate: () => void;
  onArchive: () => void;
  onDelete: () => void;
  isOverlay?: boolean;
}

function ApplicationCard({
  app,
  events,
  isAttention,
  copy,
  locale,
  onOpen,
  onMoveStage,
  onEdit,
  onDuplicate,
  onArchive,
  onDelete,
  isOverlay = false,
}: CardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({
      id: app.id,
      data: { stage: app.stage },
      disabled: isOverlay,
    });

  const style = isOverlay
    ? undefined
    : {
        transform: CSS.Transform.toString(transform),
        transition,
      };

  const nextEvent = getNextActionForApplication(app, events);
  const appliedText = formatAppliedAgo(app.appliedDate, copy);
  const daysInStage = Math.max(
    0,
    diffCalendarDays(parseLocalDate(app.stageUpdatedAt), new Date())
  );
  const metaParts = [
    app.workArrangement ? copy.workArrangements[app.workArrangement] : undefined,
    app.employmentType ? copy.employmentTypes[app.employmentType] : undefined,
    app.location,
  ].filter(Boolean);

  const initials = getCompanyInitials(app.companyName);
  const avatarBg = getCompanyAvatarColor(app.companyName);

  const formatEventShort = (evt: RecruitmentEvent) => {
    const d = parseLocalDate(evt.deadline || evt.dateTime);
    const datePart = Number.isNaN(d.getTime())
      ? ""
      : new Intl.DateTimeFormat(locale === "id" ? "id-ID" : "en-US", {
          weekday: "short",
          month: "short",
          day: "numeric",
        }).format(d);
    return `${copy.board.nextEvent}: ${evt.title}${datePart ? ` · ${datePart}` : ""}`;
  };

  return (
    <article
      ref={setNodeRef}
      style={style}
      className={`${styles.card} ${isDragging ? styles.cardDragging : ""} ${
        isOverlay ? styles.cardOverlay : ""
      }`}
      aria-label={`${app.companyName} · ${app.jobTitle}`}
      {...(isOverlay ? {} : attributes)}
      {...(isOverlay ? {} : listeners)}
    >
      <div className={styles.cardHeader}>
        <div className={styles.cardCompanyRow}>
          <span
            className={styles.avatar}
            style={{ background: avatarBg }}
            aria-hidden="true"
          >
            {initials}
          </span>
          <div className={styles.cardTitles}>
            <span className={styles.cardCompany}>{app.companyName}</span>
            <span className={styles.cardRole}>{app.jobTitle}</span>
          </div>
        </div>

        <div
          style={{ display: "flex", alignItems: "center", position: "relative" }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className={styles.cardActionBtn}
            aria-label={copy.detail.cardActionsAria}
            aria-expanded={menuOpen}
            tabIndex={isOverlay ? -1 : undefined}
            onClick={isOverlay ? undefined : () => setMenuOpen((o) => !o)}
          >
            <MoreHorizontal size={15} />
          </button>

          {!isOverlay && menuOpen && (
            <div
              role="menu"
              style={{
                position: "absolute",
                right: 0,
                top: "100%",
                zIndex: 20,
                minWidth: 150,
                padding: 6,
                borderRadius: 12,
                border: "1px solid var(--outline)",
                background: "var(--surface)",
                boxShadow: "var(--shadow-md)",
                display: "flex",
                flexDirection: "column",
                gap: 2,
              }}
            >
              <button
                type="button"
                role="menuitem"
                className={styles.miniBtn}
                style={{ border: "none", justifyContent: "flex-start" }}
                onClick={() => {
                  setMenuOpen(false);
                  onEdit();
                }}
              >
                <Edit3 size={12} /> {copy.board.edit}
              </button>
              <button
                type="button"
                role="menuitem"
                className={styles.miniBtn}
                style={{ border: "none", justifyContent: "flex-start" }}
                onClick={() => {
                  setMenuOpen(false);
                  onDuplicate();
                }}
              >
                <Copy size={12} /> {copy.board.duplicate}
              </button>
              <button
                type="button"
                role="menuitem"
                className={styles.miniBtn}
                style={{ border: "none", justifyContent: "flex-start" }}
                onClick={() => {
                  setMenuOpen(false);
                  onArchive();
                }}
              >
                <Archive size={12} />{" "}
                {app.archived ? copy.board.unarchive : copy.board.archive}
              </button>
              <button
                type="button"
                role="menuitem"
                className={styles.miniBtn}
                style={{
                  border: "none",
                  justifyContent: "flex-start",
                  color: "var(--error)",
                }}
                onClick={() => {
                  setMenuOpen(false);
                  onDelete();
                }}
              >
                <Trash2 size={12} /> {copy.board.delete}
              </button>
            </div>
          )}
        </div>
      </div>

      <button type="button" className={styles.cardBodyBtn} onClick={onOpen}>
        {metaParts.length > 0 && (
          <div className={styles.cardMetaLine}>{metaParts.join(" · ")}</div>
        )}

        <div className={styles.cardMetaLine}>
          {[appliedText, copy.board.inStage.replace("{days}", String(daysInStage))]
            .filter(Boolean)
            .join(" · ")}
        </div>

        {nextEvent && (
          <div className={styles.cardNextLine}>{formatEventShort(nextEvent)}</div>
        )}

        {isAttention && !nextEvent && (
          <div className={styles.cardOverdueLine}>{copy.stats.attention}</div>
        )}

        {app.tags.length > 0 && (
          <div className={styles.cardTags}>
            {app.tags.slice(0, 3).map((tag) => (
              <span key={tag} className={styles.tagPill}>
                {tag}
              </span>
            ))}
          </div>
        )}
      </button>

      <div className={styles.cardFooter} onPointerDown={(e) => e.stopPropagation()}>
        <span className={`${styles.priorityBadge} ${styles[`priority_${app.priority}`]}`}>
          {copy.priorities[app.priority]}
        </span>
        <CustomSelect
          ariaLabel={`${copy.board.moveToStage} (${app.companyName})`}
          value={app.stage}
          onChange={(val) => onMoveStage(val as ApplicationStage)}
          options={APPLICATION_STAGES.map((stage) => ({
            value: stage,
            label: copy.stages[stage],
          }))}
        />
      </div>
    </article>
  );
}

interface ColumnProps {
  stage: ApplicationStage;
  apps: JobApplication[];
  events: RecruitmentEvent[];
  attentionAppIds: Set<string>;
  collapsed: boolean;
  isDropTarget?: boolean;
  copy: TrackerCopy;
  locale: Locale;
  onToggleCollapse: () => void;
  onQuickAdd: () => void;
  onMoveStage: (applicationId: string, toStage: ApplicationStage) => void;
  onOpenApplication: (applicationId: string) => void;
  onEditApplication: (app: JobApplication) => void;
  onDuplicateApplication: (applicationId: string) => void;
  onArchiveApplication: (applicationId: string, archived: boolean) => void;
  onDeleteApplication: (app: JobApplication) => void;
}

function StageColumn({
  stage,
  apps,
  events,
  attentionAppIds,
  collapsed,
  isDropTarget = false,
  copy,
  locale,
  onToggleCollapse,
  onQuickAdd,
  onMoveStage,
  onOpenApplication,
  onEditApplication,
  onDuplicateApplication,
  onArchiveApplication,
  onDeleteApplication,
}: ColumnProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: `col_${stage}`,
    data: { stage },
  });

  const showDropOver = isOver || isDropTarget;

  if (collapsed) {
    return (
      <section
        ref={setNodeRef}
        className={`${styles.column} ${styles.columnCollapsed} ${
          showDropOver ? styles.columnDropOver : ""
        }`}
        aria-label={copy.stages[stage]}
      >
        <button
          type="button"
          className={styles.miniBtn}
          onClick={onToggleCollapse}
          aria-label={copy.board.expandStage}
          title={`${copy.stages[stage]} (${apps.length})`}
        >
          <ChevronRight size={14} />
        </button>
        <span className={styles.columnCount}>{apps.length}</span>
        <span
          className={`${styles.stageBadge} ${styles[`stage_${stage}`]}`}
          style={{
            writingMode: "vertical-rl",
            transform: "rotate(180deg)",
            padding: "8px 4px",
          }}
        >
          {copy.stages[stage]}
        </span>
      </section>
    );
  }

  return (
    <section
      ref={setNodeRef}
      className={`${styles.column} ${showDropOver ? styles.columnDropOver : ""}`}
      aria-label={copy.stages[stage]}
    >
      <header className={styles.columnHeader}>
        <div className={styles.columnTitleWrap}>
          <span className={`${styles.stageBadge} ${styles[`stage_${stage}`]}`}>
            <span className={styles.stageDot} />
            {copy.stages[stage]}
          </span>
          <span className={styles.columnCount}>{apps.length}</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
          <button
            type="button"
            className={styles.miniBtn}
            onClick={onQuickAdd}
            aria-label={`${copy.board.addToStage} ${copy.stages[stage]}`}
          >
            <Plus size={12} />
          </button>
          <button
            type="button"
            className={styles.miniBtn}
            onClick={onToggleCollapse}
            aria-label={copy.board.collapseStage}
          >
            <ChevronLeft size={12} />
          </button>
        </div>
      </header>

      <SortableContext
        items={apps.map((a) => a.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className={styles.columnCards}>
          {apps.length === 0 ? (
            <div className={styles.columnEmpty}>{copy.board.emptyColumn}</div>
          ) : (
            apps.map((app) => (
              <ApplicationCard
                key={app.id}
                app={app}
                events={events}
                isAttention={attentionAppIds.has(app.id)}
                copy={copy}
                locale={locale}
                onOpen={() => onOpenApplication(app.id)}
                onMoveStage={(toStage) => onMoveStage(app.id, toStage)}
                onEdit={() => onEditApplication(app)}
                onDuplicate={() => onDuplicateApplication(app.id)}
                onArchive={() => onArchiveApplication(app.id, !app.archived)}
                onDelete={() => onDeleteApplication(app)}
              />
            ))
          )}
        </div>
      </SortableContext>
    </section>
  );
}

type StageColumns = Record<ApplicationStage, JobApplication[]>;

function buildStageColumns(applications: JobApplication[]): StageColumns {
  const columns = {} as StageColumns;
  for (const stage of APPLICATION_STAGES) {
    columns[stage] = [];
  }
  for (const app of applications) {
    columns[app.stage].push(app);
  }
  for (const stage of APPLICATION_STAGES) {
    columns[stage].sort((a, b) => a.order - b.order);
  }
  return columns;
}

function findContainerStage(
  columns: StageColumns,
  id: string
): ApplicationStage | undefined {
  if (id.startsWith("col_")) {
    const stage = id.slice(4) as ApplicationStage;
    return stage in columns ? stage : undefined;
  }
  return APPLICATION_STAGES.find((stage) =>
    columns[stage].some((item) => item.id === id)
  );
}

export function KanbanBoard({
  applications,
  events,
  attentionAppIds,
  collapsedStages,
  hideTerminalStages,
  copy,
  locale,
  onToggleCollapseStage,
  onMoveStage,
  onReorderStage,
  onOpenApplication,
  onQuickAddInStage,
  onEditApplication,
  onDuplicateApplication,
  onArchiveApplication,
  onDeleteApplication,
}: KanbanBoardProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [dragColumns, setDragColumns] = useState<StageColumns | null>(null);
  const [overStage, setOverStage] = useState<ApplicationStage | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const visibleStages = APPLICATION_STAGES.filter(
    (s) => !hideTerminalStages || !TERMINAL_STAGES.includes(s)
  );

  const baseColumns = useMemo(() => buildStageColumns(applications), [applications]);
  const activeColumns = dragColumns ?? baseColumns;

  const handleDragStart = (event: DragStartEvent) => {
    const id = String(event.active.id);
    setActiveId(id);
    setDragColumns(buildStageColumns(applications));
    setOverStage(findContainerStage(baseColumns, id) ?? null);
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over) {
      if (overStage !== null) setOverStage(null);
      return;
    }

    const activeItemId = String(active.id);
    const overItemId = String(over.id);
    const cols = dragColumns ?? baseColumns;
    const activeContainer = findContainerStage(cols, activeItemId);
    const overContainer = findContainerStage(cols, overItemId);

    if (!activeContainer || !overContainer) return;

    if (overStage !== overContainer) {
      setOverStage(overContainer);
    }

    if (activeContainer === overContainer) {
      if (!overItemId.startsWith("col_") && activeItemId !== overItemId) {
        const items = cols[activeContainer];
        const oldIndex = items.findIndex((item) => item.id === activeItemId);
        const newIndex = items.findIndex((item) => item.id === overItemId);
        if (oldIndex !== -1 && newIndex !== -1 && oldIndex !== newIndex) {
          setDragColumns({
            ...cols,
            [activeContainer]: arrayMove(items, oldIndex, newIndex),
          });
        }
      }
      return;
    }

    const activeItems = cols[activeContainer];
    const overItems = cols[overContainer];
    const activeIndex = activeItems.findIndex((item) => item.id === activeItemId);
    if (activeIndex === -1) return;

    const overIndex = overItemId.startsWith("col_")
      ? overItems.length
      : overItems.findIndex((item) => item.id === overItemId);

    const isBelowOverItem =
      !overItemId.startsWith("col_") &&
      Boolean(active.rect.current.translated) &&
      active.rect.current.translated!.top > over.rect.top + over.rect.height / 2;

    const modifier = isBelowOverItem ? 1 : 0;
    const newIndex =
      overIndex >= 0
        ? Math.min(overIndex + modifier, overItems.length)
        : overItems.length;

    const movingItem = activeItems[activeIndex];
    const nextActiveItems = activeItems.filter((item) => item.id !== activeItemId);
    const nextOverItems = [
      ...overItems.slice(0, newIndex),
      movingItem,
      ...overItems.slice(newIndex),
    ];

    setDragColumns({
      ...cols,
      [activeContainer]: nextActiveItems,
      [overContainer]: nextOverItems,
    });
  };

  const resetDragState = () => {
    setActiveId(null);
    setDragColumns(null);
    setOverStage(null);
  };

  const handleDragCancel = (_event: DragCancelEvent) => {
    resetDragState();
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const cols = dragColumns ?? baseColumns;
    resetDragState();

    const { active, over } = event;
    if (!over) return;

    const activeItemId = String(active.id);
    const activeApp = applications.find((a) => a.id === activeItemId);
    if (!activeApp) return;

    const targetStage =
      findContainerStage(cols, activeItemId) ?? findContainerStage(cols, String(over.id));

    if (!targetStage) return;

    if (activeApp.stage !== targetStage) {
      onMoveStage(activeApp.id, targetStage);
      return;
    }

    const baseIds = baseColumns[targetStage].map((a) => a.id);
    const nextIds = cols[targetStage].map((a) => a.id);
    const orderChanged =
      baseIds.length === nextIds.length && baseIds.some((id, idx) => id !== nextIds[idx]);

    if (orderChanged) {
      onReorderStage(targetStage, nextIds);
    }
  };

  const activeApp = activeId ? applications.find((a) => a.id === activeId) : undefined;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      <div className={styles.boardScroll}>
        {visibleStages.map((stage) => (
          <StageColumn
            key={stage}
            stage={stage}
            apps={activeColumns[stage]}
            events={events}
            attentionAppIds={attentionAppIds}
            collapsed={collapsedStages.includes(stage)}
            isDropTarget={Boolean(
              activeApp && overStage === stage && activeApp.stage !== stage
            )}
            copy={copy}
            locale={locale}
            onToggleCollapse={() => onToggleCollapseStage(stage)}
            onQuickAdd={() => onQuickAddInStage(stage)}
            onMoveStage={onMoveStage}
            onOpenApplication={onOpenApplication}
            onEditApplication={onEditApplication}
            onDuplicateApplication={onDuplicateApplication}
            onArchiveApplication={onArchiveApplication}
            onDeleteApplication={onDeleteApplication}
          />
        ))}
      </div>

      <DragOverlay>
        {activeApp ? (
          <ApplicationCard
            app={activeApp}
            events={events}
            isAttention={attentionAppIds.has(activeApp.id)}
            copy={copy}
            locale={locale}
            onOpen={() => {}}
            onMoveStage={() => {}}
            onEdit={() => {}}
            onDuplicate={() => {}}
            onArchive={() => {}}
            onDelete={() => {}}
            isOverlay
          />
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
