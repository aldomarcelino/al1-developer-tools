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

export function KeygenWorkspace() {
  const [keys, setKeys] = useState<KeyItem[]>([]);
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [masked, setMasked] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();
  const [notice, setNoticeWithTimeout] = useNotice(
    "Cryptographically secure keys generated."
  );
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
    setNoticeWithTimeout("Generated fresh batch of cryptographically secure keys.");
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
      setNoticeWithTimeout(`Regenerated ${title}.`);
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
      showSnackbar(`Copied ${label} to clipboard.`);
      copyTimer.current = setTimeout(() => setCopiedId(null), 2000);
    } catch {
      showSnackbar("Failed to copy key. Please try again.", "error");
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
            Generate New Keys
          </button>

          <button type="button" className="button" onClick={() => setMasked(!masked)}>
            {masked ? <Eye size={14} /> : <EyeOff size={14} />}
            {masked ? "Show Keys" : "Mask Keys"}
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
            Custom Key Builder
          </span>
          <span style={{ fontSize: "12px", color: "var(--muted)" }}>
            Length: <strong>{customOptions.length}</strong> chars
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
            <span>Symbols (!@#$)</span>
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
            Regenerate
          </button>
        </div>

        <div className="keygen-custom-output-box">
          <span className="keygen-custom-val">
            {masked ? "•".repeat(customKey.length || 20) : customKey}
          </span>
          <button
            type="button"
            className={`keygen-copy-pill ${copiedId === "custom" ? "copied" : ""}`}
            onClick={() => handleCopy(customKey, "custom", "Custom Key")}
            aria-label={copiedId === "custom" ? "Custom key copied" : "Copy custom key"}
            title={copiedId === "custom" ? "Copied!" : "Copy custom key"}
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
            { value: "all", label: "All Keys", badge: keys.length },
            { value: "passwords", label: "Passwords & Phrases" },
            { value: "keys", label: "Cryptographic & Hex Secrets" },
            { value: "tokens", label: "UUIDs & Tokens" },
            { value: "numeric", label: "PINs & Numeric" },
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
              title="Click to copy"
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
                  title="Regenerate this key"
                  aria-label={`Regenerate ${item.title}`}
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
                    copiedId === item.id ? `${item.title} copied` : `Copy ${item.title}`
                  }
                  title={copiedId === item.id ? "Copied!" : `Copy ${item.title}`}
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
          <h2>Cryptographically Strong Keys & Secrets</h2>
          <p>
            Generated using high-entropy entropy pools via the Web Cryptography API
            (CSPRNG). Never transmitted across networks or cached on servers.
          </p>
        </div>

        <div className="docs-details">
          <p>
            <ShieldCheck size={18} />
            <span>
              <strong>Cryptographic Randomness (CSPRNG)</strong>
              Uses hardware-backed entropy (<code>crypto.getRandomValues</code>) ensuring
              true unpredictability suitable for production secrets.
            </span>
          </p>
          <p>
            <Lock size={18} />
            <span>
              <strong>100% Client-Side Privacy</strong>
              All tokens, passwords, and cryptographic keys exist solely in your local
              browser memory and are destroyed when you close the tab.
            </span>
          </p>
        </div>
      </section>
    </div>
  );
}
