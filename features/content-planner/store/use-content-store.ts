"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSnackbar } from "@/hooks/use-snackbar";
import type { WorkspacePresetId } from "../data/presets";
import type {
  ContentAsset,
  ContentCampaign,
  ContentFormat,
  ContentItem,
  ContentPillar,
  ContentPlannerStoreData,
  ContentTemplate,
  ContentWorkspace,
  IdeaBucket,
  IdeaItem,
  PerformanceSnapshot,
  PlatformId,
  PublishingGoal,
  WeeklyReview,
  WorkflowStatus,
} from "../types";
import {
  createSampleWorkspace,
  createWorkspaceFromPreset,
  deleteAssetBlob,
  deleteContentAssets,
  deleteWorkspaceAssets,
  getStorageStats,
  loadStoreData,
  makeDefaultChecklist,
  saveAssetBlob,
  saveStoreData,
  type StorageStats,
} from "./storage";

const INITIAL_STORE: ContentPlannerStoreData = {
  version: 1,
  activeWorkspaceId: null,
  workspaces: [],
};

export function useContentPlannerStore(locale: "en" | "id") {
  const [store, setStore] = useState<ContentPlannerStoreData>(INITIAL_STORE);
  const [hydrated, setHydrated] = useState(false);
  const [quotaWarning, setQuotaWarning] = useState(false);
  const [storageStats, setStorageStats] = useState<StorageStats | null>(null);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const undoRef = useRef<ContentPlannerStoreData | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  // Hydrate from IndexedDB / localStorage on mount
  useEffect(() => {
    let mounted = true;
    loadStoreData().then((loaded) => {
      if (!mounted) return;
      if (loaded && Array.isArray(loaded.workspaces)) {
        setStore(loaded);
      }
      setHydrated(true);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Debounced automatic persistence
  useEffect(() => {
    if (!hydrated) return;
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      saveStoreData(store).then((res) => {
        if (res.quotaError) {
          setQuotaWarning(true);
        }
      });
    }, 280);
    return () => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, [store, hydrated]);

  const refreshStorageStats = useCallback(async () => {
    const stats = await getStorageStats(store);
    setStorageStats(stats);
  }, [store]);

  useEffect(() => {
    if (hydrated) {
      refreshStorageStats();
    }
  }, [hydrated, refreshStorageStats]);

  const activeWorkspace = useMemo(
    () =>
      store.workspaces.find((w) => w.id === store.activeWorkspaceId) ??
      store.workspaces.find((w) => !w.archived) ??
      store.workspaces[0] ??
      null,
    [store]
  );

  const commitStore = useCallback(
    (
      updater: (prev: ContentPlannerStoreData) => ContentPlannerStoreData,
      notice?: string
    ) => {
      setStore((prev) => {
        undoRef.current = prev;
        return updater(prev);
      });
      if (notice) showSnackbar(notice);
    },
    [showSnackbar]
  );

  const undoLastChange = useCallback(() => {
    if (!undoRef.current) return;
    const prevSnapshot = undoRef.current;
    undoRef.current = null;
    setStore(prevSnapshot);
    dismissSnackbar();
  }, [dismissSnackbar]);

  const mutateActiveWorkspace = useCallback(
    (updater: (ws: ContentWorkspace) => ContentWorkspace, notice?: string) => {
      commitStore((prev) => {
        const targetId =
          prev.activeWorkspaceId ??
          prev.workspaces.find((w) => !w.archived)?.id ??
          prev.workspaces[0]?.id;
        if (!targetId) return prev;
        const now = new Date().toISOString();
        return {
          ...prev,
          workspaces: prev.workspaces.map((ws) =>
            ws.id === targetId ? { ...updater(ws), updatedAt: now } : ws
          ),
        };
      }, notice);
    },
    [commitStore]
  );

  // Workspace CRUD
  const createWorkspace = useCallback(
    (params: {
      presetId: WorkspacePresetId;
      name?: string;
      description?: string;
      brandName?: string;
      targetAudience?: string;
      objectives?: string;
      activePlatforms?: PlatformId[];
      publishingFrequencyPerWeek?: number;
      preferredDays?: number[];
      timeZone?: string;
    }): ContentWorkspace => {
      const ws = createWorkspaceFromPreset({ ...params, locale });
      commitStore((prev) => ({
        ...prev,
        activeWorkspaceId: ws.id,
        workspaces: [ws, ...prev.workspaces],
      }));
      return ws;
    },
    [commitStore, locale]
  );

  const loadSampleWorkspace = useCallback((): ContentWorkspace => {
    const sample = createSampleWorkspace(locale);
    commitStore((prev) => ({
      ...prev,
      activeWorkspaceId: sample.id,
      workspaces: [sample, ...prev.workspaces],
    }));
    return sample;
  }, [commitStore, locale]);

  const selectWorkspace = useCallback(
    (workspaceId: string) => {
      commitStore((prev) => ({ ...prev, activeWorkspaceId: workspaceId }));
    },
    [commitStore]
  );

  const updateWorkspaceSettings = useCallback(
    (patch: Partial<ContentWorkspace>, notice?: string) => {
      mutateActiveWorkspace((ws) => ({ ...ws, ...patch }), notice);
    },
    [mutateActiveWorkspace]
  );

  const duplicateWorkspace = useCallback(
    (workspaceId: string, suffix: string) => {
      const source = store.workspaces.find((w) => w.id === workspaceId);
      if (!source) return;
      const copyId = `ws-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const now = new Date().toISOString();
      const copy: ContentWorkspace = {
        ...JSON.parse(JSON.stringify(source)),
        id: copyId,
        name: `${source.name} (${suffix})`,
        createdAt: now,
        updatedAt: now,
      };
      commitStore((prev) => ({
        ...prev,
        activeWorkspaceId: copyId,
        workspaces: [copy, ...prev.workspaces],
      }));
    },
    [store.workspaces, commitStore]
  );

  const toggleArchiveWorkspace = useCallback(
    (workspaceId: string) => {
      commitStore((prev) => ({
        ...prev,
        workspaces: prev.workspaces.map((w) =>
          w.id === workspaceId ? { ...w, archived: !w.archived } : w
        ),
      }));
    },
    [commitStore]
  );

  const deleteWorkspace = useCallback(
    async (workspaceId: string) => {
      await deleteWorkspaceAssets(workspaceId);
      commitStore((prev) => {
        const remaining = prev.workspaces.filter((w) => w.id !== workspaceId);
        const nextActive =
          prev.activeWorkspaceId === workspaceId
            ? (remaining[0]?.id ?? null)
            : prev.activeWorkspaceId;
        return {
          ...prev,
          activeWorkspaceId: nextActive,
          workspaces: remaining,
        };
      });
    },
    [commitStore]
  );

  // Content Item CRUD (single shared list driving Calendar, Board, Library, Overview, Analytics)
  const addContentItem = useCallback(
    (
      partial: Partial<ContentItem> & {
        title: string;
        platform: PlatformId;
        format: ContentFormat;
      },
      notice?: string
    ): ContentItem | null => {
      if (!activeWorkspace) return null;
      const now = new Date().toISOString();
      const id = `cnt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const defaultStatus =
        activeWorkspace.statuses.find((s) => s.category === "in_progress")?.id ??
        activeWorkspace.statuses[0]?.id ??
        "drafting";

      const newItem: ContentItem = {
        id,
        workspaceId: activeWorkspace.id,
        title: partial.title,
        platform: partial.platform,
        format: partial.format,
        statusId: partial.statusId ?? defaultStatus,
        pillarId: partial.pillarId ?? activeWorkspace.pillars[0]?.id ?? null,
        campaignId: partial.campaignId ?? null,
        parentContentId: partial.parentContentId ?? null,
        sourceIdeaId: partial.sourceIdeaId ?? null,
        plannedDate: partial.plannedDate ?? null,
        plannedTime: partial.plannedTime ?? null,
        draftDeadline: partial.draftDeadline ?? null,
        productionDeadline: partial.productionDeadline ?? null,
        reviewDeadline: partial.reviewDeadline ?? null,
        actualPublishedDate: partial.actualPublishedDate ?? null,
        publishedUrl: partial.publishedUrl ?? "",
        priority: partial.priority ?? "medium",
        estimatedEffort: partial.estimatedEffort ?? "medium",
        estimatedMinutes: partial.estimatedMinutes ?? 45,
        targetAudience: partial.targetAudience ?? activeWorkspace.targetAudience,
        objective: partial.objective ?? "",
        tags: partial.tags ?? [],
        evergreen: partial.evergreen ?? false,
        evergreenReviewMonths: partial.evergreenReviewMonths ?? 6,
        archived: false,
        sections: partial.sections ?? {},
        scenes: partial.scenes ?? [],
        checklist: partial.checklist ?? makeDefaultChecklist(partial.format, locale, id),
        assets: partial.assets ?? [],
        snapshots: partial.snapshots ?? [],
        researchNotes: partial.researchNotes ?? "",
        sourceLinks: partial.sourceLinks ?? "",
        visualDirection: partial.visualDirection ?? "",
        productionNotes: partial.productionNotes ?? "",
        postPubNotes: partial.postPubNotes ?? "",
        createdAt: now,
        updatedAt: now,
      };

      mutateActiveWorkspace((ws) => ({ ...ws, items: [newItem, ...ws.items] }), notice);
      return newItem;
    },
    [activeWorkspace, locale, mutateActiveWorkspace]
  );

  const addManyContentItems = useCallback(
    (items: ContentItem[], notice?: string) => {
      if (items.length === 0) return;
      mutateActiveWorkspace((ws) => ({ ...ws, items: [...items, ...ws.items] }), notice);
    },
    [mutateActiveWorkspace]
  );

  const updateContentItem = useCallback(
    (itemId: string, patch: Partial<ContentItem>, notice?: string) => {
      const now = new Date().toISOString();
      mutateActiveWorkspace(
        (ws) => ({
          ...ws,
          items: ws.items.map((item) =>
            item.id === itemId ? { ...item, ...patch, updatedAt: now } : item
          ),
        }),
        notice
      );
    },
    [mutateActiveWorkspace]
  );

  const duplicateContentItem = useCallback(
    (itemId: string, suffix: string, refreshDates = false): ContentItem | null => {
      if (!activeWorkspace) return null;
      const source = activeWorkspace.items.find((i) => i.id === itemId);
      if (!source) return null;
      const now = new Date().toISOString();
      const id = `cnt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const draftStatus =
        activeWorkspace.statuses.find((s) => s.category === "in_progress")?.id ??
        source.statusId;

      const copy: ContentItem = {
        ...JSON.parse(JSON.stringify(source)),
        id,
        title: `${source.title} (${suffix})`,
        statusId: refreshDates ? draftStatus : source.statusId,
        plannedDate: refreshDates ? null : source.plannedDate,
        actualPublishedDate: refreshDates ? null : source.actualPublishedDate,
        publishedUrl: refreshDates ? "" : source.publishedUrl,
        snapshots: refreshDates ? [] : source.snapshots,
        assets: [],
        createdAt: now,
        updatedAt: now,
      };
      mutateActiveWorkspace((ws) => ({ ...ws, items: [copy, ...ws.items] }));
      return copy;
    },
    [activeWorkspace, mutateActiveWorkspace]
  );

  const deleteContentItem = useCallback(
    async (itemId: string, notice?: string) => {
      await deleteContentAssets(itemId);
      // Clear parent references to prevent orphaned relationship links
      mutateActiveWorkspace(
        (ws) => ({
          ...ws,
          items: ws.items
            .filter((i) => i.id !== itemId)
            .map((i) =>
              i.parentContentId === itemId ? { ...i, parentContentId: null } : i
            ),
          ideas: ws.ideas.map((idea) =>
            idea.convertedContentId === itemId
              ? { ...idea, convertedContentId: null }
              : idea
          ),
        }),
        notice
      );
    },
    [mutateActiveWorkspace]
  );

  const addSnapshotToItem = useCallback(
    (itemId: string, snapshot: Omit<PerformanceSnapshot, "id">, notice?: string) => {
      const snap: PerformanceSnapshot = {
        ...snapshot,
        id: `snap-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      };
      mutateActiveWorkspace(
        (ws) => ({
          ...ws,
          items: ws.items.map((item) =>
            item.id === itemId
              ? {
                  ...item,
                  snapshots: [...item.snapshots, snap],
                  updatedAt: new Date().toISOString(),
                }
              : item
          ),
        }),
        notice
      );
    },
    [mutateActiveWorkspace]
  );

  // Local image/doc attachments in IndexedDB
  const attachFileAsset = useCallback(
    async (itemId: string, file: File): Promise<ContentAsset | null> => {
      if (!activeWorkspace) return null;
      const assetId = `ast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const now = new Date().toISOString();
      const saved = await saveAssetBlob({
        id: assetId,
        workspaceId: activeWorkspace.id,
        contentId: itemId,
        blob: file,
        mimeType: file.type,
        bytes: file.size,
        createdAt: now,
      });
      if (!saved) return null;
      const asset: ContentAsset = {
        id: assetId,
        kind: file.type.startsWith("image/") ? "image" : "doc",
        title: file.name,
        urlOrBlobId: assetId,
        mimeType: file.type,
        bytes: file.size,
        createdAt: now,
      };
      mutateActiveWorkspace((ws) => ({
        ...ws,
        items: ws.items.map((i) =>
          i.id === itemId ? { ...i, assets: [...i.assets, asset], updatedAt: now } : i
        ),
      }));
      refreshStorageStats();
      return asset;
    },
    [activeWorkspace, mutateActiveWorkspace, refreshStorageStats]
  );

  const attachLinkAsset = useCallback(
    (itemId: string, title: string, url: string) => {
      const now = new Date().toISOString();
      const asset: ContentAsset = {
        id: `ast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kind: "link",
        title: title.trim() || url,
        urlOrBlobId: url.trim(),
        createdAt: now,
      };
      mutateActiveWorkspace((ws) => ({
        ...ws,
        items: ws.items.map((i) =>
          i.id === itemId ? { ...i, assets: [...i.assets, asset], updatedAt: now } : i
        ),
      }));
    },
    [mutateActiveWorkspace]
  );

  const removeAsset = useCallback(
    async (itemId: string, asset: ContentAsset) => {
      if (asset.kind !== "link") {
        await deleteAssetBlob(asset.urlOrBlobId);
      }
      mutateActiveWorkspace((ws) => ({
        ...ws,
        items: ws.items.map((i) =>
          i.id === itemId
            ? {
                ...i,
                assets: i.assets.filter((a) => a.id !== asset.id),
                updatedAt: new Date().toISOString(),
              }
            : i
        ),
      }));
      refreshStorageStats();
    },
    [mutateActiveWorkspace, refreshStorageStats]
  );

  // Idea Bank CRUD
  const addIdea = useCallback(
    (
      partial: Partial<IdeaItem> & { title: string },
      notice?: string
    ): IdeaItem | null => {
      if (!activeWorkspace) return null;
      const now = new Date().toISOString();
      const idea: IdeaItem = {
        id: `idea-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        workspaceId: activeWorkspace.id,
        title: partial.title,
        description: partial.description ?? "",
        hook: partial.hook ?? "",
        pillarId: partial.pillarId ?? null,
        targetAudience: partial.targetAudience ?? activeWorkspace.targetAudience,
        platforms: partial.platforms ?? activeWorkspace.activePlatforms.slice(0, 1),
        format: partial.format ?? "linkedin_text",
        referenceUrl: partial.referenceUrl ?? "",
        inspirationNotes: partial.inspirationNotes ?? "",
        priority: partial.priority ?? "medium",
        estimatedEffort: partial.estimatedEffort ?? "medium",
        expectedValue: partial.expectedValue ?? "",
        tags: partial.tags ?? [],
        bucket: partial.bucket ?? "inbox",
        favorite: partial.favorite ?? false,
        scores: partial.scores ?? {
          relevance: 3,
          impact: 3,
          timeliness: 3,
          effort: 3,
          confidence: 3,
        },
        convertedContentId: null,
        createdAt: now,
        updatedAt: now,
      };
      mutateActiveWorkspace((ws) => ({ ...ws, ideas: [idea, ...ws.ideas] }), notice);
      return idea;
    },
    [activeWorkspace, mutateActiveWorkspace]
  );

  const updateIdea = useCallback(
    (ideaId: string, patch: Partial<IdeaItem>) => {
      const now = new Date().toISOString();
      mutateActiveWorkspace((ws) => ({
        ...ws,
        ideas: ws.ideas.map((d) =>
          d.id === ideaId ? { ...d, ...patch, updatedAt: now } : d
        ),
      }));
    },
    [mutateActiveWorkspace]
  );

  const deleteIdea = useCallback(
    (ideaId: string) => {
      mutateActiveWorkspace((ws) => ({
        ...ws,
        ideas: ws.ideas.filter((d) => d.id !== ideaId),
        items: ws.items.map((i) =>
          i.sourceIdeaId === ideaId ? { ...i, sourceIdeaId: null } : i
        ),
      }));
    },
    [mutateActiveWorkspace]
  );

  const convertIdeaToContent = useCallback(
    (
      ideaId: string,
      overridePlatform?: PlatformId,
      overrideFormat?: ContentFormat
    ): ContentItem | null => {
      if (!activeWorkspace) return null;
      const idea = activeWorkspace.ideas.find((d) => d.id === ideaId);
      if (!idea) return null;
      const platform =
        overridePlatform ??
        idea.platforms[0] ??
        activeWorkspace.activePlatforms[0] ??
        "linkedin";
      const format = overrideFormat ?? idea.format;

      const created = addContentItem({
        title: idea.title,
        platform,
        format,
        pillarId: idea.pillarId,
        sourceIdeaId: idea.id,
        priority: idea.priority,
        estimatedEffort: idea.estimatedEffort,
        targetAudience: idea.targetAudience,
        tags: idea.tags,
        researchNotes: idea.inspirationNotes,
        sourceLinks: idea.referenceUrl,
        sections: {
          hook: idea.hook,
          insight: idea.description,
        },
      });
      if (created) {
        updateIdea(idea.id, {
          bucket: "in_production" as IdeaBucket,
          convertedContentId: created.id,
        });
      }
      return created;
    },
    [activeWorkspace, addContentItem, updateIdea]
  );

  // Pillars, Campaigns, Statuses, Templates, Goals, Weekly Review
  const savePillar = useCallback(
    (pillar: ContentPillar) => {
      mutateActiveWorkspace((ws) => {
        const exists = ws.pillars.some((p) => p.id === pillar.id);
        return {
          ...ws,
          pillars: exists
            ? ws.pillars.map((p) => (p.id === pillar.id ? pillar : p))
            : [...ws.pillars, pillar],
        };
      });
    },
    [mutateActiveWorkspace]
  );

  const deletePillar = useCallback(
    (pillarId: string) => {
      // Clear pillarId on items/ideas so no dangling reference exists
      mutateActiveWorkspace((ws) => ({
        ...ws,
        pillars: ws.pillars.filter((p) => p.id !== pillarId),
        items: ws.items.map((i) =>
          i.pillarId === pillarId ? { ...i, pillarId: null } : i
        ),
        ideas: ws.ideas.map((d) =>
          d.pillarId === pillarId ? { ...d, pillarId: null } : d
        ),
      }));
    },
    [mutateActiveWorkspace]
  );

  const saveCampaign = useCallback(
    (campaign: ContentCampaign) => {
      mutateActiveWorkspace((ws) => {
        const exists = ws.campaigns.some((c) => c.id === campaign.id);
        return {
          ...ws,
          campaigns: exists
            ? ws.campaigns.map((c) => (c.id === campaign.id ? campaign : c))
            : [...ws.campaigns, campaign],
        };
      });
    },
    [mutateActiveWorkspace]
  );

  const deleteCampaign = useCallback(
    (campaignId: string) => {
      mutateActiveWorkspace((ws) => ({
        ...ws,
        campaigns: ws.campaigns.filter((c) => c.id !== campaignId),
        items: ws.items.map((i) =>
          i.campaignId === campaignId ? { ...i, campaignId: null } : i
        ),
      }));
    },
    [mutateActiveWorkspace]
  );

  const updateStatuses = useCallback(
    (statuses: WorkflowStatus[]) => {
      mutateActiveWorkspace((ws) => {
        const fallbackStatusId = statuses[0]?.id ?? "ideas";
        const validIds = new Set(statuses.map((s) => s.id));
        return {
          ...ws,
          statuses,
          items: ws.items.map((i) =>
            validIds.has(i.statusId) ? i : { ...i, statusId: fallbackStatusId }
          ),
        };
      });
    },
    [mutateActiveWorkspace]
  );

  const saveCustomTemplate = useCallback(
    (tpl: ContentTemplate) => {
      mutateActiveWorkspace((ws) => {
        const exists = ws.customTemplates.some((t) => t.id === tpl.id);
        return {
          ...ws,
          customTemplates: exists
            ? ws.customTemplates.map((t) => (t.id === tpl.id ? tpl : t))
            : [...ws.customTemplates, tpl],
        };
      });
    },
    [mutateActiveWorkspace]
  );

  const saveGoal = useCallback(
    (goal: PublishingGoal) => {
      mutateActiveWorkspace((ws) => {
        const exists = ws.goals.some((g) => g.id === goal.id);
        return {
          ...ws,
          goals: exists
            ? ws.goals.map((g) => (g.id === goal.id ? goal : g))
            : [...ws.goals, goal],
        };
      });
    },
    [mutateActiveWorkspace]
  );

  const deleteGoal = useCallback(
    (goalId: string) => {
      mutateActiveWorkspace((ws) => ({
        ...ws,
        goals: ws.goals.filter((g) => g.id !== goalId),
      }));
    },
    [mutateActiveWorkspace]
  );

  const saveWeeklyReview = useCallback(
    (review: WeeklyReview) => {
      mutateActiveWorkspace((ws) => ({
        ...ws,
        weeklyReviews: {
          ...ws.weeklyReviews,
          [review.weekStart]: review,
        },
      }));
    },
    [mutateActiveWorkspace]
  );

  const importWorkspaces = useCallback(
    (imported: ContentWorkspace[], mode: "merge" | "replace") => {
      commitStore((prev) => {
        if (mode === "replace") {
          return {
            version: 1,
            activeWorkspaceId: imported[0]?.id ?? null,
            workspaces: imported,
          };
        }
        const existingIds = new Set(prev.workspaces.map((w) => w.id));
        const normalized = imported.map((w) =>
          existingIds.has(w.id)
            ? { ...w, id: `${w.id}-imp-${Date.now().toString(36)}` }
            : w
        );
        return {
          version: 1,
          activeWorkspaceId: normalized[0]?.id ?? prev.activeWorkspaceId,
          workspaces: [...normalized, ...prev.workspaces],
        };
      });
    },
    [commitStore]
  );

  return {
    store,
    hydrated,
    activeWorkspace,
    quotaWarning,
    storageStats,
    snackbar,
    dismissSnackbar,
    undoLastChange,
    createWorkspace,
    loadSampleWorkspace,
    selectWorkspace,
    updateWorkspaceSettings,
    duplicateWorkspace,
    toggleArchiveWorkspace,
    deleteWorkspace,
    addContentItem,
    addManyContentItems,
    updateContentItem,
    duplicateContentItem,
    deleteContentItem,
    addSnapshotToItem,
    attachFileAsset,
    attachLinkAsset,
    removeAsset,
    addIdea,
    updateIdea,
    deleteIdea,
    convertIdeaToContent,
    savePillar,
    deletePillar,
    saveCampaign,
    deleteCampaign,
    updateStatuses,
    saveCustomTemplate,
    saveGoal,
    deleteGoal,
    saveWeeklyReview,
    importWorkspaces,
    refreshStorageStats,
  };
}
