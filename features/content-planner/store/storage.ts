import {
  DEFAULT_WORKFLOW_STATUSES,
  DEFAULT_WORKFLOW_STATUSES_ID,
} from "../constants/index.ts";
import { FORMAT_DEFINITIONS } from "../data/format-templates.ts";
import {
  buildPresetPillars,
  WORKSPACE_PRESETS,
  type WorkspacePresetId,
} from "../data/presets.ts";
import { addDaysIso, formatIsoDate } from "../services/scheduling-intelligence.ts";
import type {
  ContentFormat,
  ContentItem,
  ContentPlannerStoreData,
  ContentWorkspace,
  IdeaItem,
  PlatformId,
  ProductionTask,
} from "../types";

const DB_NAME = "ramupod-content-planner";
const DB_VERSION = 1;
const STORE_KV = "kv";
const STORE_ASSETS = "assets";
const STATE_KEY = "planner-state-v1";
const LS_FALLBACK_KEY = "ramupod-content-planner-state-v1";

export interface StoredAssetRecord {
  id: string;
  workspaceId: string;
  contentId: string;
  blob: Blob;
  mimeType: string;
  bytes: number;
  createdAt: string;
}

export interface StorageStats {
  stateBytes: number;
  assetBytes: number;
  assetCount: number;
  browserQuotaBytes: number | null;
  browserUsageBytes: number | null;
  usingIndexedDb: boolean;
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_KV)) {
          db.createObjectStore(STORE_KV);
        }
        if (!db.objectStoreNames.contains(STORE_ASSETS)) {
          const assetStore = db.createObjectStore(STORE_ASSETS, { keyPath: "id" });
          assetStore.createIndex("workspaceId", "workspaceId", { unique: false });
          assetStore.createIndex("contentId", "contentId", { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadStoreData(): Promise<ContentPlannerStoreData | null> {
  const db = await openDb();
  if (db) {
    try {
      const data = await new Promise<ContentPlannerStoreData | null>((resolve) => {
        const tx = db.transaction(STORE_KV, "readonly");
        const store = tx.objectStore(STORE_KV);
        const req = store.get(STATE_KEY);
        req.onsuccess = () => resolve((req.result as ContentPlannerStoreData) ?? null);
        req.onerror = () => resolve(null);
      });
      if (data) return data;
    } catch {
      // Fall back to localStorage
    }
  }

  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(LS_FALLBACK_KEY);
      if (raw) {
        return JSON.parse(raw) as ContentPlannerStoreData;
      }
    } catch {
      return null;
    }
  }
  return null;
}

export async function saveStoreData(
  data: ContentPlannerStoreData
): Promise<{ ok: boolean; quotaError?: boolean }> {
  const db = await openDb();
  if (db) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_KV, "readwrite");
        tx.objectStore(STORE_KV).put(data, STATE_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // Continue to localStorage fallback
    }
  }

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(data));
    } catch (err) {
      const isQuota =
        err instanceof DOMException &&
        (err.name === "QuotaExceededError" || err.code === 22);
      if (!db) {
        return { ok: false, quotaError: isQuota };
      }
    }
  }

  return { ok: true };
}

export async function saveAssetBlob(record: StoredAssetRecord): Promise<boolean> {
  const db = await openDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_ASSETS, "readwrite");
      tx.objectStore(STORE_ASSETS).put(record);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function getAssetBlob(assetId: string): Promise<Blob | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_ASSETS, "readonly");
      const req = tx.objectStore(STORE_ASSETS).get(assetId);
      req.onsuccess = () => {
        const rec = req.result as StoredAssetRecord | undefined;
        resolve(rec?.blob ?? null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function deleteAssetBlob(assetId: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_ASSETS, "readwrite");
      tx.objectStore(STORE_ASSETS).delete(assetId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function deleteContentAssets(contentId: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_ASSETS, "readwrite");
      const idx = tx.objectStore(STORE_ASSETS).index("contentId");
      const req = idx.openCursor(IDBKeyRange.only(contentId));
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          cursor.delete();
          cursor.continue();
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function deleteWorkspaceAssets(workspaceId: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_ASSETS, "readwrite");
      const idx = tx.objectStore(STORE_ASSETS).index("workspaceId");
      const req = idx.openCursor(IDBKeyRange.only(workspaceId));
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          cursor.delete();
          cursor.continue();
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function getStorageStats(
  data: ContentPlannerStoreData
): Promise<StorageStats> {
  const serialized = JSON.stringify(data);
  const stateBytes = new Blob([serialized]).size;
  let assetBytes = 0;
  let assetCount = 0;
  const db = await openDb();

  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_ASSETS, "readonly");
        const req = tx.objectStore(STORE_ASSETS).getAll();
        req.onsuccess = () => {
          const all = (req.result as StoredAssetRecord[]) ?? [];
          assetCount = all.length;
          assetBytes = all.reduce((sum, item) => sum + (item.bytes || 0), 0);
          resolve();
        };
        req.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  let browserQuotaBytes: number | null = null;
  let browserUsageBytes: number | null = null;
  if (typeof navigator !== "undefined" && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      browserQuotaBytes = est.quota ?? null;
      browserUsageBytes = est.usage ?? null;
    } catch {
      // Unsupported
    }
  }

  return {
    stateBytes,
    assetBytes,
    assetCount,
    browserQuotaBytes,
    browserUsageBytes,
    usingIndexedDb: Boolean(db),
  };
}

export function makeDefaultChecklist(
  format: ContentFormat,
  locale: "en" | "id",
  prefix: string
): ProductionTask[] {
  const def = FORMAT_DEFINITIONS[format];
  const lines = locale === "id" ? def.checklist.id : def.checklist.en;
  return lines.map((title, idx) => ({
    id: `${prefix}-t-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    title,
    done: false,
  }));
}

export function createWorkspaceFromPreset(params: {
  presetId: WorkspacePresetId;
  locale: "en" | "id";
  name?: string;
  description?: string;
  brandName?: string;
  targetAudience?: string;
  objectives?: string;
  activePlatforms?: PlatformId[];
  publishingFrequencyPerWeek?: number;
  preferredDays?: number[];
  timeZone?: string;
}): ContentWorkspace {
  const preset =
    WORKSPACE_PRESETS.find((p) => p.id === params.presetId) ?? WORKSPACE_PRESETS[0];
  const id = `ws-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const nowIso = new Date().toISOString();
  const detectedTz =
    typeof Intl !== "undefined"
      ? Intl.DateTimeFormat().resolvedOptions().timeZone
      : "UTC";

  const statuses = (
    params.locale === "id" ? DEFAULT_WORKFLOW_STATUSES_ID : DEFAULT_WORKFLOW_STATUSES
  ).map((s) => ({ ...s }));

  return {
    id,
    name: params.name?.trim() || preset.name[params.locale],
    description: params.description?.trim() || preset.description[params.locale],
    brandName: params.brandName?.trim() || "",
    targetAudience: params.targetAudience?.trim() || "",
    objectives: params.objectives?.trim() || "",
    activePlatforms:
      params.activePlatforms && params.activePlatforms.length > 0
        ? params.activePlatforms
        : [...preset.platforms],
    publishingFrequencyPerWeek:
      params.publishingFrequencyPerWeek ?? preset.frequencyPerWeek,
    preferredDays:
      params.preferredDays && params.preferredDays.length > 0
        ? params.preferredDays
        : [...preset.preferredDays],
    timeZone: params.timeZone || detectedTz || "UTC",
    statuses,
    pillars: buildPresetPillars(preset, params.locale),
    campaigns: [],
    items: [],
    ideas: [],
    customTemplates: [],
    goals: [
      {
        id: `goal-${Date.now()}-freq`,
        title:
          params.locale === "id"
            ? `Terbitkan ${params.publishingFrequencyPerWeek ?? preset.frequencyPerWeek} konten per minggu`
            : `Publish ${params.publishingFrequencyPerWeek ?? preset.frequencyPerWeek} posts per week`,
        kind: "activity",
        period: "weekly",
        platform: "all",
        targetCount: params.publishingFrequencyPerWeek ?? preset.frequencyPerWeek,
      },
    ],
    weeklyReviews: {},
    archived: false,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function createSampleWorkspace(locale: "en" | "id"): ContentWorkspace {
  const isId = locale === "id";
  const todayIso = formatIsoDate(new Date());
  const ws = createWorkspaceFromPreset({
    presetId: "personal_branding",
    locale,
    name: isId ? "Konten Kreator & Portfolio" : "Creator & Personal Brand",
    brandName: isId ? "Aldo Studio" : "Alex Creator",
    targetAudience: isId
      ? "Developer muda, desainer produk, dan kreator independen"
      : "Early-career engineers, product builders, and indie creators",
    objectives: isId
      ? "Membangun konsistensi publikasi 3x seminggu sambil menguji format carousel vs video pendek."
      : "Maintain 3x weekly publishing cadence while comparing carousel depth vs short video reach.",
    activePlatforms: ["linkedin", "tiktok", "instagram", "x"],
    publishingFrequencyPerWeek: 3,
    preferredDays: [1, 3, 5],
  });

  const campaignId = "camp-sample-launch";
  ws.campaigns = [
    {
      id: campaignId,
      name: isId ? "Seri Workflow Produktif Q4" : "Build in Public Sprint",
      objective: isId
        ? "Mendokumentasikan proses pembuatan produk dan pelajaran nyata di lapangan."
        : "Document practical lessons from shipping local-first creator tools.",
      startDate: addDaysIso(todayIso, -7),
      endDate: addDaysIso(todayIso, 21),
      targetAudience: ws.targetAudience,
      keyMessage: isId
        ? "Sistem kecil yang konsisten mengalahkan perencanaan berlebihan."
        : "Simple repeatable workflows beat sporadic sprints.",
      platforms: ["linkedin", "tiktok", "instagram"],
      publishingTarget: 6,
      notes: isId
        ? "Setiap post utama direpurpose menjadi video pendek 45 detik."
        : "Turn each flagship text post into a 45-second short clip.",
    },
  ];

  const p0 = ws.pillars[0]?.id ?? null;
  const p1 = ws.pillars[1]?.id ?? null;
  const p2 = ws.pillars[2]?.id ?? null;
  const p3 = ws.pillars[3]?.id ?? null;
  const nowIso = new Date().toISOString();

  const sourceId = "cnt-sample-1";
  const derivativeTiktokId = "cnt-sample-2";
  const derivativeIgId = "cnt-sample-3";

  const items: ContentItem[] = [
    {
      id: sourceId,
      workspaceId: ws.id,
      title: isId
        ? "5 kesalahan frontend saat merancang editor cepat"
        : "5 frontend bottlenecks that make editors feel sluggish",
      platform: "linkedin",
      format: "linkedin_carousel",
      statusId: "published",
      pillarId: p0,
      campaignId,
      parentContentId: null,
      sourceIdeaId: null,
      plannedDate: addDaysIso(todayIso, -5),
      plannedTime: "08:30",
      draftDeadline: addDaysIso(todayIso, -8),
      productionDeadline: addDaysIso(todayIso, -6),
      reviewDeadline: addDaysIso(todayIso, -6),
      actualPublishedDate: addDaysIso(todayIso, -5),
      publishedUrl: "https://linkedin.com/posts/example-1",
      priority: "high",
      estimatedEffort: "medium",
      estimatedMinutes: 75,
      targetAudience: ws.targetAudience,
      objective: "Drive saves & portfolio profile visits",
      tags: ["frontend", "performance", "ux"],
      evergreen: true,
      evergreenReviewMonths: 4,
      archived: false,
      sections: {
        cover: isId
          ? "Kenapa editor web sering terasa lambat (dan 5 cara memperbaikinya)"
          : "5 frontend mistakes that quietly slow down your editor",
        slides: isId
          ? "Slide 1: Cover\nSlide 2: Autosave tanpa debounce\nSlide 3: Render ulang daftar panjang\nSlide 4: State kalender dan kanban terpisah\nSlide 5: Ringkasan checklist"
          : "Slide 1: Hook\nSlide 2: Un-debounced storage writes\nSlide 3: Re-rendering full grids on drag\nSlide 4: Duplicated state across views\nSlide 5: Actionable summary",
        takeaway: isId
          ? "Gunakan satu sumber data dan debounce penyimpanan ke IndexedDB."
          : "Keep one canonical store and debounce local persistence.",
        cta: isId
          ? "Mana bottleneck yang paling sering kamu temui di proyek minggu ini?"
          : "Which of these slowed down a project you shipped recently?",
        caption: isId
          ? "Catatan teknis singkat dari proses membangun editor lokal minggu lalu."
          : "Quick breakdown from optimizing our browser-first workspace last week.",
        visual: "High-contrast minimalist carousel with orange highlight callouts",
      },
      scenes: [],
      checklist: makeDefaultChecklist("linkedin_carousel", locale, sourceId).map((t) => ({
        ...t,
        done: true,
      })),
      assets: [],
      snapshots: [
        {
          id: "snap-1a",
          recordedAt: addDaysIso(todayIso, -4),
          label: "24h",
          impressions: 2450,
          reach: 1820,
          likes: 84,
          comments: 16,
          shares: 9,
          saves: 42,
          clicks: 38,
          followersGained: 11,
        },
        {
          id: "snap-1b",
          recordedAt: addDaysIso(todayIso, -1),
          label: "7d",
          impressions: 4820,
          reach: 3410,
          likes: 146,
          comments: 29,
          shares: 18,
          saves: 94,
          clicks: 76,
          followersGained: 24,
        },
      ],
      researchNotes: isId
        ? "Pengukuran dilakukan sebelum dan sesudah memindahkan draft ke IndexedDB."
        : "Measured frame timings before and after separating transient drag state.",
      sourceLinks: "https://web.dev/articles/inp",
      visualDirection: "Orange cover badge + monospace labels",
      productionNotes: "",
      postPubNotes: isId
        ? "Banyak komentar menanyakan soal struktur penyimpanan lokal."
        : "Save rate jumped when slide 4 showed the single-store diagram.",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: derivativeTiktokId,
      workspaceId: ws.id,
      title: isId
        ? "Bikin editor web responsif dalam 45 detik (TikTok)"
        : "Why your web editor lags on keystrokes (TikTok Short)",
      platform: "tiktok",
      format: "short_video",
      statusId: "production",
      pillarId: p0,
      campaignId,
      parentContentId: sourceId,
      sourceIdeaId: null,
      plannedDate: addDaysIso(todayIso, 1),
      plannedTime: "18:00",
      draftDeadline: todayIso,
      productionDeadline: todayIso,
      reviewDeadline: addDaysIso(todayIso, 1),
      actualPublishedDate: null,
      publishedUrl: "",
      priority: "high",
      estimatedEffort: "medium",
      estimatedMinutes: 60,
      targetAudience: ws.targetAudience,
      objective: "Repurpose LinkedIn carousel into quick visual walkthrough",
      tags: ["frontend", "short-video"],
      evergreen: false,
      evergreenReviewMonths: 6,
      archived: false,
      sections: {
        hook: isId
          ? "Kalau web app kamu terasa lemot tiap kali ngetik, cek dua hal ini dulu."
          : "If your app feels laggy every time a user types, check these two things first.",
        cta: isId
          ? "Simpan video ini buat bahan audit besok."
          : "Save this checklist for your next UI audit.",
        caption: isId
          ? "Adaptasi singkat dari catatan performa frontend minggu ini."
          : "Quick visual recap of our frontend responsiveness notes.",
      },
      scenes: [
        {
          id: "sc-1",
          sceneNumber: 1,
          durationSeconds: 4,
          voiceOver: isId
            ? "Aplikasi kamu lemot pas mengetik? Ini penyebab terseringnya."
            : "Typing feels laggy in your React app? Here is the usual culprit.",
          visual: "Close-up screen showing cursor delay",
          onScreenText: isId ? "2 Biang Kerok Lag" : "2 Hidden Lag Traps",
          done: true,
        },
        {
          id: "sc-2",
          sceneNumber: 2,
          durationSeconds: 20,
          voiceOver: isId
            ? "Pertama, simpan otomatis tanpa debounce bikin storage nulis tiap tombol ditekan."
            : "First, writing local storage on every keystroke blocks the main thread.",
          visual: "Code diff highlight",
          onScreenText: "Debounce + IndexedDB",
          done: false,
        },
        {
          id: "sc-3",
          sceneNumber: 3,
          durationSeconds: 8,
          voiceOver: isId
            ? "Pisahkan state sementara dari data utama supaya responsif."
            : "Keep ephemeral UI state isolated from saved workspace data.",
          visual: "Smooth before/after recording",
          onScreenText: isId ? "Coba Terapkan" : "Apply Today",
          done: false,
        },
      ],
      checklist: makeDefaultChecklist("short_video", locale, derivativeTiktokId),
      assets: [],
      snapshots: [],
      researchNotes: "",
      sourceLinks: "",
      visualDirection: "Vertical 9:16 screen + talking head overlay",
      productionNotes: isId
        ? "Rekam pakai mic klip meja."
        : "Record VO cleanly before screen capture.",
      postPubNotes: "",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: derivativeIgId,
      workspaceId: ws.id,
      title: isId
        ? "Checklist Optimasi Input & Autosave (IG)"
        : "Autosave & Input Speed Checklist (IG)",
      platform: "instagram",
      format: "ig_image",
      statusId: "scheduled",
      pillarId: p0,
      campaignId,
      parentContentId: sourceId,
      sourceIdeaId: null,
      plannedDate: addDaysIso(todayIso, 3),
      plannedTime: "18:30",
      draftDeadline: addDaysIso(todayIso, 1),
      productionDeadline: addDaysIso(todayIso, 2),
      reviewDeadline: addDaysIso(todayIso, 2),
      actualPublishedDate: null,
      publishedUrl: "",
      priority: "medium",
      estimatedEffort: "low",
      estimatedMinutes: 35,
      targetAudience: ws.targetAudience,
      objective: "Quick saveable visual cheat sheet",
      tags: ["checklist", "instagram"],
      evergreen: true,
      evergreenReviewMonths: 6,
      archived: false,
      sections: {
        concept: "4-box geometric card summarizing debounce & state isolation",
        headline: isId ? "Checklist Editor Responsif" : "Responsive Editor Checklist",
        caption: isId
          ? "Ringkasan 1 gambar yang mudah disimpan saat membangun form atau kalender interaktif."
          : "One-glance checklist for keeping interactive browsers snappy.",
        hashtags: "#frontend #webdev #uidesign",
        cta: isId ? "Simpan buat referensi sprint." : "Bookmark for your next build.",
      },
      scenes: [],
      checklist: makeDefaultChecklist("ig_image", locale, derivativeIgId).map(
        (t, idx) => ({
          ...t,
          done: idx < 4,
        })
      ),
      assets: [],
      snapshots: [],
      researchNotes: "",
      sourceLinks: "",
      visualDirection: "Use Lime accent on dark ink frame",
      productionNotes: "",
      postPubNotes: "",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "cnt-sample-4",
      workspaceId: ws.id,
      title: isId
        ? "Belajar merilis proyek sampingan di akhir pekan tanpa burnout"
        : "Shipping a weekend tool without burning out on Monday",
      platform: "linkedin",
      format: "linkedin_text",
      statusId: "published",
      pillarId: p2,
      campaignId: null,
      parentContentId: null,
      sourceIdeaId: null,
      plannedDate: addDaysIso(todayIso, -2),
      plannedTime: "08:30",
      draftDeadline: null,
      productionDeadline: null,
      reviewDeadline: null,
      actualPublishedDate: addDaysIso(todayIso, -2),
      publishedUrl: "https://linkedin.com/posts/example-2",
      priority: "medium",
      estimatedEffort: "low",
      estimatedMinutes: 30,
      targetAudience: ws.targetAudience,
      objective: "Build authentic personal connection",
      tags: ["habits", "indiehacker"],
      evergreen: false,
      evergreenReviewMonths: 6,
      archived: false,
      sections: {
        hook: isId
          ? "Dulu setiap proyek akhir pekan saya mandek karena ingin semua fitur beres di hari Minggu."
          : "My weekend side projects used to stall because I wanted every feature finished by Sunday night.",
        context: isId
          ? "Begitu scope melebar, rasa capek bikin hari Senin terasa berat."
          : "Once scope crept past essentials, exhaustion carried straight into Monday.",
        insight: isId
          ? "Sekarang saya kunci aturan: Sabtu untuk fondasi data, Minggu pagi hanya satu alur utama yang benar-benar bisa dipakai."
          : "Now I lock one rule: Saturday is data shape, Sunday morning is one working end-to-end flow.",
        cta: isId
          ? "Batasan apa yang paling membantu kamu menuntaskan proyek pribadi?"
          : "What boundary helps you actually finish side projects?",
      },
      scenes: [],
      checklist: makeDefaultChecklist("linkedin_text", locale, "cnt-sample-4").map(
        (t) => ({ ...t, done: true })
      ),
      assets: [],
      snapshots: [
        {
          id: "snap-4a",
          recordedAt: addDaysIso(todayIso, -1),
          label: "24h",
          impressions: 1640,
          reach: 1210,
          likes: 62,
          comments: 14,
          shares: 5,
          saves: 19,
          clicks: 12,
          followersGained: 6,
        },
      ],
      researchNotes: "",
      sourceLinks: "",
      visualDirection: "",
      productionNotes: "",
      postPubNotes: "",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "cnt-sample-5",
      workspaceId: ws.id,
      title: isId
        ? "Bedah alur Content Planner tanpa bergantung ke cloud"
        : "Designing a local-first content OS inside the browser",
      platform: "x",
      format: "x_thread",
      statusId: "drafting",
      pillarId: p1,
      campaignId,
      parentContentId: null,
      sourceIdeaId: null,
      plannedDate: addDaysIso(todayIso, 5),
      plannedTime: "12:00",
      draftDeadline: addDaysIso(todayIso, 3),
      productionDeadline: addDaysIso(todayIso, 4),
      reviewDeadline: addDaysIso(todayIso, 4),
      actualPublishedDate: null,
      publishedUrl: "",
      priority: "medium",
      estimatedEffort: "medium",
      estimatedMinutes: 45,
      targetAudience: ws.targetAudience,
      objective: "Showcase architecture behind local tools",
      tags: ["architecture", "indexeddb"],
      evergreen: false,
      evergreenReviewMonths: 6,
      archived: false,
      sections: {
        opening: isId
          ? "Kenapa kalender, papan kanban, dan analitik sebaiknya tetap berjalan 100% di browser:"
          : "Why your editorial calendar, Kanban board, and drafts work better local-first:",
        supporting: isId
          ? "1/ Tidak ada login wajib.\n2/ Draf sensitif tidak dikirim ke server.\n3/ Ekspor JSON dan ICS tetap memberi kendali penuh."
          : "1/ Zero login friction.\n2/ Drafts stay off third-party servers.\n3/ JSON + ICS exports keep your data portable.",
        takeaway: isId
          ? "Satu model data di IndexedDB bisa menggerakkan kalender dan kanban sekaligus."
          : "One IndexedDB data model keeps calendar and production board in sync.",
      },
      scenes: [],
      checklist: makeDefaultChecklist("x_thread", locale, "cnt-sample-5"),
      assets: [],
      snapshots: [],
      researchNotes: "",
      sourceLinks: "",
      visualDirection: "",
      productionNotes: "",
      postPubNotes: "",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "cnt-sample-6",
      workspaceId: ws.id,
      title: isId
        ? "Pertanyaan komunitas tentang konsistensi upload"
        : "Answering reader Q&A on weekly publishing rhythms",
      platform: "linkedin",
      format: "linkedin_text",
      statusId: "ready",
      pillarId: p3,
      campaignId: null,
      parentContentId: null,
      sourceIdeaId: null,
      plannedDate: null,
      plannedTime: null,
      draftDeadline: null,
      productionDeadline: null,
      reviewDeadline: null,
      actualPublishedDate: null,
      publishedUrl: "",
      priority: "low",
      estimatedEffort: "low",
      estimatedMinutes: 25,
      targetAudience: ws.targetAudience,
      objective: "Community dialogue",
      tags: ["qa", "workflow"],
      evergreen: false,
      evergreenReviewMonths: 6,
      archived: false,
      sections: {
        hook: isId
          ? "Banyak yang mengira konsisten posting butuh waktu 2 jam setiap hari."
          : "People often assume consistent posting takes two hours every morning.",
        insight: isId
          ? "Kuncinya adalah memisahkan hari riset ide, hari penulisan draf, dan hari penjadwalan."
          : "Separating idea capture days from drafting days removes daily blank-page friction.",
      },
      scenes: [],
      checklist: makeDefaultChecklist("linkedin_text", locale, "cnt-sample-6").map(
        (t, idx) => ({ ...t, done: idx < 5 })
      ),
      assets: [],
      snapshots: [],
      researchNotes: "",
      sourceLinks: "",
      visualDirection: "",
      productionNotes: "",
      postPubNotes: "",
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const ideas: IdeaItem[] = [
    {
      id: "idea-1",
      workspaceId: ws.id,
      title: isId
        ? "Perbandingan carousel edukasi vs post cerita pribadi di bulan pertama"
        : "30-day breakdown: Educational carousels vs personal story posts",
      description: isId
        ? "Bandingkan rasio simpan (saves) dan komentar dari metrik snapshot yang sudah dicatat."
        : "Compare recorded saves and comment depth across both formats using workspace snapshots.",
      hook: isId
        ? "Saya mencatat setiap metrik konten sebulan penuh, ini pola yang benar-benar muncul."
        : "I logged manual post snapshots for 30 days. Here is what actually changed engagement.",
      pillarId: p1,
      targetAudience: ws.targetAudience,
      platforms: ["linkedin", "instagram"],
      format: "linkedin_carousel",
      referenceUrl: "",
      inspirationNotes: isId
        ? "Pakai grafik sederhana 2 kolom."
        : "Show simple side-by-side table.",
      priority: "high",
      estimatedEffort: "low",
      expectedValue: "High saves",
      tags: ["analytics", "case-study"],
      bucket: "shortlisted",
      favorite: true,
      scores: { relevance: 5, impact: 5, timeliness: 4, effort: 2, confidence: 4 },
      convertedContentId: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "idea-2",
      workspaceId: ws.id,
      title: isId
        ? "Template struktur hook 3 baris untuk pembaca sibuk"
        : "3-line hook templates for technical posts without clickbait",
      description: isId
        ? "Kumpulan pembuka jujur berbasis masalah nyata, angka terukur, dan pelajaran tim."
        : "Practical opening formulas grounded in real engineering problems instead of hype.",
      hook: isId
        ? "Tidak perlu kalimat lebay agar tulisan teknis dibaca sampai selesai."
        : "You do not need dramatic hooks to make technical writing readable.",
      pillarId: p0,
      targetAudience: ws.targetAudience,
      platforms: ["linkedin", "x"],
      format: "linkedin_text",
      referenceUrl: "",
      inspirationNotes: "",
      priority: "medium",
      estimatedEffort: "low",
      expectedValue: "Quick win",
      tags: ["writing", "hooks"],
      bucket: "shortlisted",
      favorite: false,
      scores: { relevance: 5, impact: 4, timeliness: 4, effort: 1, confidence: 5 },
      convertedContentId: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "idea-3",
      workspaceId: ws.id,
      title: isId
        ? "Tur di balik layar sistem checklist produksi video pendek"
        : "Behind the scenes: My 6-step short video production checklist",
      description: isId
        ? "Tunjukkan cara berpindah dari naskah mentah sampai ekspor subtitle tanpa keteteran."
        : "Walk through scripting hooks, batching voice-overs, and final review.",
      hook: isId
        ? "Alasan utama video pendek sering batal tayang biasanya bukan soal kamera."
        : "Most short-form videos stall before filming because the script lacks a visual plan.",
      pillarId: p2,
      targetAudience: ws.targetAudience,
      platforms: ["tiktok", "instagram"],
      format: "short_video",
      referenceUrl: "",
      inspirationNotes: "",
      priority: "medium",
      estimatedEffort: "medium",
      expectedValue: "Builds authority",
      tags: ["video", "checklist"],
      bucket: "saved",
      favorite: false,
      scores: { relevance: 4, impact: 4, timeliness: 3, effort: 3, confidence: 4 },
      convertedContentId: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: "idea-4",
      workspaceId: ws.id,
      title: isId
        ? "Kenapa catatan riset pribadi lebih berharga dari tren sesaat"
        : "Why personal engineering logs age better than daily news recaps",
      description: isId
        ? "Bahas cara mengubah log bug atau catatan diskusi tim menjadi bank ide jangka panjang."
        : "How turning weekly problem logs into content creates evergreen value.",
      hook: "",
      pillarId: p3,
      targetAudience: ws.targetAudience,
      platforms: ["linkedin", "blog"],
      format: "educational",
      referenceUrl: "",
      inspirationNotes: "",
      priority: "low",
      estimatedEffort: "high",
      expectedValue: "Long-tail search",
      tags: ["evergreen", "notes"],
      bucket: "inbox",
      favorite: false,
      scores: { relevance: 4, impact: 3, timeliness: 2, effort: 4, confidence: 3 },
      convertedContentId: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  ws.items = items;
  ws.ideas = ideas;
  ws.goals = [
    {
      id: "goal-freq-sample",
      title: isId
        ? "Publikasi 3 konten terjadwal per minggu"
        : "Publish 3 planned posts per week",
      kind: "activity",
      period: "weekly",
      platform: "all",
      targetCount: 3,
    },
    {
      id: "goal-linkedin-sample",
      title: isId
        ? "Capai 5.000 pengikut LinkedIn (target hasil, perlu pelacakan manual)"
        : "Reach 5,000 LinkedIn followers (outcome target)",
      kind: "outcome",
      period: "monthly",
      platform: "linkedin",
      targetCount: 5000,
      currentOutcomeValue: 1840,
    },
  ];

  return ws;
}
