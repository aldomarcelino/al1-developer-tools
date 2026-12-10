"use client";

import { trackToolUsed } from "@/lib/browser/analytics";

import styles from "../styles.module.css";

import { useNotice } from "@/hooks/use-notice";
import { useSnackbar } from "@/hooks/use-snackbar";
import { Checkbox } from "@/components/ui/checkbox";
import { RangeInput } from "@/components/ui/range-input";
import { Snackbar } from "@/components/ui/snackbar";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sliders,
  Sparkles,
} from "lucide-react";
import {
  CustomKeyOptions,
  generateCustomKey,
  generateKeySuite,
  KeyItem,
} from "@/features/uuid-generator/lib/keygen";
import { ToolHeader } from "@/components/cummon/tool-header";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { useI18n } from "@/lib/i18n/context";

const copyByLocale = {
  en: {
    initialNotice: "Cryptographically secure keys generated.",
    regenAllNotice: "Generated fresh batch of cryptographically secure keys.",
    regenSingleNotice: (title: string) => `Regenerated ${title}.`,
    copiedMsg: (label: string) => `Copied ${label} to clipboard.`,
    copyFailed: "Failed to copy key. Please try again.",
    generateNew: "Generate New Keys",
    showKeys: "Show Keys",
    maskKeys: "Mask Keys",
    customBuilder: "Custom Key Builder",
    lengthPrefix: "Length:",
    charsUnit: "chars",
    symbolsLabel: "Symbols (!@#$)",
    regenerate: "Regenerate",
    customKeyLabel: "Custom Key",
    copiedCustomAria: "Custom key copied",
    copyCustomAria: "Copy custom key",
    copiedTitle: "Copied!",
    allKeys: "All Keys",
    passwords: "Passwords & Phrases",
    cryptoKeys: "Cryptographic & Hex Secrets",
    tokens: "UUIDs & Tokens",
    numeric: "PINs & Numeric",
    clickToCopy: "Click to copy",
    regenThisTitle: "Regenerate this key",
    regenAria: (t: string) => `Regenerate ${t}`,
    copiedAria: (t: string) => `${t} copied`,
    copyAria: (t: string) => `Copy ${t}`,
    docsTitle: "Cryptographically Strong Keys & Secrets",
    docsDesc:
      "Generated using high-entropy entropy pools via the Web Cryptography API (CSPRNG). Never transmitted across networks or cached on servers.",
    csprngTitle: "Cryptographic Randomness (CSPRNG)",
    csprngDesc: (
      <>
        Uses hardware-backed entropy (<code>crypto.getRandomValues</code>) ensuring true
        unpredictability suitable for production secrets.
      </>
    ),
    privacyTitle: "100% Client-Side Privacy",
    privacyDesc:
      "All tokens, passwords, and cryptographic keys exist solely in your local browser memory and are destroyed when you close the tab.",
  },
  id: {
    initialNotice: "Key acak yang aman secara kriptografis siap digunakan.",
    regenAllNotice: "Seluruh key berhasil dibuat ulang dengan nilai acak baru.",
    regenSingleNotice: (title: string) => `${title} berhasil dibuat ulang.`,
    copiedMsg: (label: string) => `${label} berhasil disalin ke clipboard.`,
    copyFailed: "Gagal menyalin key. Silakan coba lagi.",
    generateNew: "Buat Key Baru",
    showKeys: "Tampilkan Key",
    maskKeys: "Sembunyikan Key",
    customBuilder: "Pembuat Key Kustom",
    lengthPrefix: "Panjang:",
    charsUnit: "karakter",
    symbolsLabel: "Simbol (!@#$)",
    regenerate: "Buat Ulang",
    customKeyLabel: "Key Kustom",
    copiedCustomAria: "Key kustom tersalin",
    copyCustomAria: "Salin key kustom",
    copiedTitle: "Tersalin!",
    allKeys: "Semua Key",
    passwords: "Kata Sandi & Frasa",
    cryptoKeys: "Key Kriptografi & Hex",
    tokens: "UUID & Token",
    numeric: "PIN & Angka",
    clickToCopy: "Klik untuk menyalin",
    regenThisTitle: "Buat ulang key ini",
    regenAria: (t: string) => `Buat ulang ${t}`,
    copiedAria: (t: string) => `${t} tersalin`,
    copyAria: (t: string) => `Salin ${t}`,
    docsTitle: "Key & Secret Acak Berstandar Kriptografi",
    docsDesc:
      "Dibuat langsung dari sumber entropi tinggi Web Cryptography API (CSPRNG). Tidak pernah dikirim ke jaringan atau disimpan di server.",
    csprngTitle: "Keacakan Kriptografis (CSPRNG)",
    csprngDesc: (
      <>
        Menggunakan entropi perangkat keras (<code>crypto.getRandomValues</code>) agar
        hasilnya benar-benar sulit ditebak dan aman untuk kebutuhan produksi.
      </>
    ),
    privacyTitle: "100% Privasi di Browser",
    privacyDesc:
      "Semua token, kata sandi, dan key hanya berada di memori browser Anda dan otomatis hilang saat tab ditutup.",
  },
} as const;

export function KeygenWorkspace() {
  const { locale } = useI18n();
  const c = copyByLocale[locale];
  const [keys, setKeys] = useState<KeyItem[]>([]);
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [masked, setMasked] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();
  const [notice, setNoticeWithTimeout] = useNotice(c.initialNotice);
  const [isGeneratingAll, setIsGeneratingAll] = useState(false);
  const [isGeneratingCustom, setIsGeneratingCustom] = useState(false);
  const [spinningId, setSpinningId] = useState<string | null>(null);

  // Custom key generator state
  const [customOptions, setCustomOptions] = useState<CustomKeyOptions>({
    length: 20,
    uppercase: true,
    lowercase: true,
    numbers: true,
    symbols: true,
  });
  const [customKey, setCustomKey] = useState("");

  useEffect(() => () => clearTimeout(copyTimer.current), []);

  // Initialize keys on mount to avoid SSR randomness mismatch
  useEffect(() => {
    setKeys(generateKeySuite());
    setCustomKey(
      generateCustomKey({
        length: 20,
        uppercase: true,
        lowercase: true,
        numbers: true,
        symbols: true,
      })
    );
  }, []);

  const handleRegenerateAll = () => {
    setIsGeneratingAll(true);
    setKeys(generateKeySuite());
    setCustomKey(generateCustomKey(customOptions));
    trackToolUsed("uuid-generator");
    setNoticeWithTimeout(c.regenAllNotice);
    setTimeout(() => setIsGeneratingAll(false), 550);
  };

  const handleRegenerateCustom = (opts = customOptions) => {
    setIsGeneratingCustom(true);
    setCustomKey(generateCustomKey(opts));
    trackToolUsed("uuid-generator");
    setTimeout(() => setIsGeneratingCustom(false), 550);
  };

  const handleRegenerateSingle = (id: string, title: string) => {
    setSpinningId(id);
    const freshSuite = generateKeySuite();
    const target = freshSuite.find((k) => k.id === id);
    if (target) {
      setKeys((prev) => prev.map((k) => (k.id === id ? target : k)));
      setNoticeWithTimeout(c.regenSingleNotice(title));
      trackToolUsed("uuid-generator");
    }
    setTimeout(() => setSpinningId(null), 550);
  };

  const handleCopy = async (text: string, id: string, label: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      trackToolUsed("uuid-generator");
      clearTimeout(copyTimer.current);
      setCopiedId(id);
      showSnackbar(c.copiedMsg(label));
      copyTimer.current = setTimeout(() => setCopiedId(null), 2000);
    } catch {
      showSnackbar(c.copyFailed, "error");
    }
  };

  const filteredKeys = useMemo(() => {
    if (activeCategory === "all") return keys;
    return keys.filter((k) => k.category === activeCategory);
  }, [keys, activeCategory]);

  return (
    <div className={`workspace-page page-width ${styles.scope}`}>
      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
      {/* Reusable Tool Header (Breadcrumb & Heading) */}
      <ToolHeader toolSlug="uuid-generator" title="Random Keygen" icon={<KeyRound size={24} />} />

      {/* Top Generator Control Bar */}
      <div className="keygen-control-card">
        <div className="keygen-control-left">
          <button type="button" className="button primary" onClick={handleRegenerateAll}>
            <RefreshCw size={14} className={isGeneratingAll ? "spin-icon" : ""} />
            {c.generateNew}
          </button>

          <button type="button" className="button" onClick={() => setMasked(!masked)}>
            {masked ? <Eye size={14} /> : <EyeOff size={14} />}
            {masked ? c.showKeys : c.maskKeys}
          </button>
        </div>

        <span
          style={{
            fontSize: "12px",
            color: "var(--muted)",
            display: "flex",
            alignItems: "center",
            gap: "6px",
          }}
        >
          <Sparkles size={14} />
          <span>Web Cryptography API (CSPRNG)</span>
        </span>
      </div>

      {/* Custom Key Generator Builder */}
      <div className="keygen-custom-card">
        <div className="keygen-custom-header">
          <span style={{ display: "flex", alignItems: "center", gap: "7px" }}>
            <Sliders size={14} />
            {c.customBuilder}
          </span>
          <span style={{ fontSize: "12px", color: "var(--muted)" }}>
            {c.lengthPrefix} <strong>{customOptions.length}</strong> {c.charsUnit}
          </span>
        </div>

        <div className="keygen-custom-options">
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <RangeInput
              min={8}
              max={64}
              value={customOptions.length}
              onChange={(e) => {
                const len = Number(e.target.value);
                const opts = { ...customOptions, length: len };
                setCustomOptions(opts);
                handleRegenerateCustom(opts);
              }}
              style={{ width: "120px", accentColor: "var(--accent)" }}
            />
          </div>

          <label>
            <Checkbox
              checked={customOptions.uppercase}
              onChange={(e) => {
                const opts = { ...customOptions, uppercase: e.target.checked };
                setCustomOptions(opts);
                handleRegenerateCustom(opts);
              }}
            />
            <span>A-Z</span>
          </label>

          <label>
            <Checkbox
              checked={customOptions.lowercase}
              onChange={(e) => {
                const opts = { ...customOptions, lowercase: e.target.checked };
                setCustomOptions(opts);
                handleRegenerateCustom(opts);
              }}
            />
            <span>a-z</span>
          </label>

          <label>
            <Checkbox
              checked={customOptions.numbers}
              onChange={(e) => {
                const opts = { ...customOptions, numbers: e.target.checked };
                setCustomOptions(opts);
                handleRegenerateCustom(opts);
              }}
            />
            <span>0-9</span>
          </label>

          <label>
            <Checkbox
              checked={customOptions.symbols}
              onChange={(e) => {
                const opts = { ...customOptions, symbols: e.target.checked };
                setCustomOptions(opts);
                handleRegenerateCustom(opts);
              }}
            />
            <span>{c.symbolsLabel}</span>
          </label>

          <button
            type="button"
            className="button"
            onClick={() => handleRegenerateCustom()}
            style={{
              padding: "3px 10px",
              fontSize: "11px",
              minHeight: "26px",
              marginLeft: "auto",
            }}
          >
            <RefreshCw size={12} className={isGeneratingCustom ? "spin-icon" : ""} />
            {c.regenerate}
          </button>
        </div>

        <div className="keygen-custom-output-box">
          <span className="keygen-custom-val">
            {masked ? "•".repeat(customKey.length || 20) : customKey}
          </span>
          <button
            type="button"
            className={`keygen-copy-pill ${copiedId === "custom" ? "copied" : ""}`}
            onClick={() => handleCopy(customKey, "custom", c.customKeyLabel)}
            aria-label={copiedId === "custom" ? c.copiedCustomAria : c.copyCustomAria}
            title={copiedId === "custom" ? c.copiedTitle : c.copyCustomAria}
          >
            {copiedId === "custom" ? (
              <Check size={12} aria-hidden="true" />
            ) : (
              <Copy size={12} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Category Tabs */}
      <div style={{ marginBottom: "1rem", overflowX: "auto", paddingBottom: "2px" }}>
        <SegmentedTabs<string>
          value={activeCategory}
          onChange={(val) => setActiveCategory(val)}
          options={[
            { value: "all", label: c.allKeys, badge: keys.length },
            { value: "passwords", label: c.passwords },
            { value: "keys", label: c.cryptoKeys },
            { value: "tokens", label: c.tokens },
            { value: "numeric", label: c.numeric },
          ]}
        />
      </div>

      {/* Key Items List */}
      <div className="keygen-list">
        {filteredKeys.map((item) => (
          <div key={item.id} className="keygen-item-card">
            <div className="keygen-item-top">
              <span className="keygen-item-title">{item.title}</span>
              <span className="keygen-item-desc">{item.description}</span>
            </div>

            <div
              className="keygen-item-val-box"
              onClick={() => handleCopy(item.value, item.id, item.title)}
              title={c.clickToCopy}
            >
              <span className="keygen-item-val">
                {masked ? "•".repeat(item.value.length) : item.value}
              </span>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  flexShrink: 0,
                }}
              >
                <button
                  type="button"
                  className="keygen-action-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRegenerateSingle(item.id, item.title);
                  }}
                  title={c.regenThisTitle}
                  aria-label={c.regenAria(item.title)}
                >
                  <RefreshCw
                    size={12}
                    className={spinningId === item.id ? "spin-icon" : ""}
                  />
                </button>
                <button
                  type="button"
                  className={`keygen-copy-pill ${copiedId === item.id ? "copied" : ""}`}
                  aria-label={
                    copiedId === item.id ? c.copiedAria(item.title) : c.copyAria(item.title)
                  }
                  title={copiedId === item.id ? c.copiedTitle : c.copyAria(item.title)}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCopy(item.value, item.id, item.title);
                  }}
                >
                  {copiedId === item.id ? (
                    <Check size={12} aria-hidden="true" />
                  ) : (
                    <Copy size={12} aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Feedback banner */}
      {notice && (
        <div role="status" className="feedback success" style={{ marginTop: "18px" }}>
          <Info size={15} />
          <span>{notice}</span>
        </div>
      )}

      {/* Documentation Section (without eyebrow) */}
      <section className="workspace-docs" style={{ marginTop: "24px" }}>
        <div>
          <h2>{c.docsTitle}</h2>
          <p>{c.docsDesc}</p>
        </div>

        <div className="docs-details">
          <p>
            <ShieldCheck size={18} />
            <span>
              <strong>{c.csprngTitle}</strong>
              {c.csprngDesc}
            </span>
          </p>
          <p>
            <Lock size={18} />
            <span>
              <strong>{c.privacyTitle}</strong>
              {c.privacyDesc}
            </span>
          </p>
        </div>
      </section>
    </div>
  );
}
