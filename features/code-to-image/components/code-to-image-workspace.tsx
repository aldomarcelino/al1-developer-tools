"use client";

import { ColorPicker } from "@/components/ui/color-picker";
import { useToolText } from "@/hooks/use-tool-file";
import { InlineTitleInput } from "@/components/ui/inline-title-input";
import { BRAND_COLORS } from "../../../lib/brand-colors.ts";
import { trackToolUsed } from "@/lib/browser/analytics";

import React, { useState, useMemo, useRef, useCallback, useEffect } from "react";
import {
  Code2,
  Copy,
  Check,
  Download,
  ScanSearch,
  RotateCcw,
  Palette,
  FileCode,
  Image as ImageIcon,
  Hash,
  WrapText,
  Ban,
  Pipette,
  ChevronDown,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { CustomSelect } from "@/components/ui/custom-select";
import { SegmentedTabs, type TabOption } from "@/components/ui/segmented-tabs";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { useI18n } from "@/lib/i18n/context";
import { tokenizeCode, type SupportedLanguage } from "@/lib/code-tokenizer";
import {
  CodeToImageSettings,
  DEFAULT_SETTINGS,
  BACKGROUND_PRESETS,
  THEMES,
  LANGUAGE_OPTIONS,
  CODE_TEMPLATES,
  AspectRatio,
  WindowStyle,
  ShadowOption,
  ThemeId,
  BackgroundId,
} from "../lib/code-to-image-types.ts";
import { getTokenColor, autoDetectLanguage } from "../lib/code-highlighter.ts";
import {
  exportCodeToPng,
  exportCodeToSvg,
  exportCodeToWebp,
  copyCodeImageToClipboard,
} from "../lib/code-to-image-export.ts";
import styles from "../code-to-image.module.css";

export function CodeToImageWorkspace() {
  const { t } = useI18n();
  const c = t.codeToImage;
  const [settings, setSettings] = useState<CodeToImageSettings>(DEFAULT_SETTINGS);
  const [exportScale, setExportScale] = useState<1 | 2 | 3>(2);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [isCopied, setIsCopied] = useState<boolean>(false);
  const [isDownloadMenuOpen, setIsDownloadMenuOpen] = useState<boolean>(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const downloadDropdownRef = useRef<HTMLDivElement>(null);

  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  // Close download dropdown on outside click or escape
  useEffect(() => {
    if (!isDownloadMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        downloadDropdownRef.current &&
        !downloadDropdownRef.current.contains(e.target as Node)
      ) {
        setIsDownloadMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsDownloadMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isDownloadMenuOpen]);

  // Active theme and background preset
  const activeTheme = useMemo(
    () => THEMES[settings.theme] || THEMES["one-dark"],
    [settings.theme]
  );
  const activeBg = useMemo(
    () => BACKGROUND_PRESETS[settings.background] || BACKGROUND_PRESETS.palette,
    [settings.background]
  );

  // Tokenize code for live in-image syntax highlighting
  const tokenLines = useMemo(() => {
    return tokenizeCode(settings.code, settings.language);
  }, [settings.code, settings.language]);

  // Line count
  const lineCount = tokenLines.length;

  // Auto wrap setting (default true)
  const isAutoWrap = settings.autoWrap !== false;

  // Sync textarea height on code change, wrap change, or font size change
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [settings.code, settings.fontSize, isAutoWrap]);

  // Handle Tab key and indentation inside in-image editor
  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const textarea = textareaRef.current;
      if (!textarea) return;

      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const val = textarea.value;

      const updated = val.substring(0, start) + "  " + val.substring(end);
      setSettings((prev) => ({ ...prev, code: updated }));

      requestAnimationFrame(() => {
        textarea.selectionStart = textarea.selectionEnd = start + 2;
      });
    }
  }, []);

  // Update a single setting
  const updateSetting = useCallback(
    <K extends keyof CodeToImageSettings>(key: K, value: CodeToImageSettings[K]) => {
      setSettings((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  // In-image code editing
  const handleCodeChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newCode = e.target.value;
    setSettings((prev) => ({ ...prev, code: newCode }));
  }, []);

  // Load a preset template
  const handleLoadTemplate = useCallback(
    (
      templateKey: string,
      tmpl: { title: string; language: SupportedLanguage; code: string }
    ) => {
      setSettings((prev) => ({
        ...prev,
        code: tmpl.code,
        language: tmpl.language,
        title: tmpl.title,
      }));
      showSnackbar(c.loadedTemplate.replace("{t}", tmpl.title));
    },
    [showSnackbar, c]
  );

  // Auto detect language
  const handleAutoDetect = useCallback(() => {
    const detected = autoDetectLanguage(settings.code);
    if (detected) {
      updateSetting("language", detected);
      showSnackbar(c.detectedLang.replace("{lang}", detected.toUpperCase()));
    }
  }, [settings.code, updateSetting, showSnackbar, c]);

  // Reset to default
  const handleReset = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    showSnackbar(c.resetDone);
  }, [showSnackbar, c]);

  // Copy PNG image to clipboard
  const handleCopyImage = useCallback(async () => {
    if (isExporting) return;
    setIsExporting(true);
    dismissSnackbar();
    try {
      await copyCodeImageToClipboard(settings, exportScale);
      trackToolUsed("code-to-image");
      setIsCopied(true);
      showSnackbar(c.copiedImg);
      setTimeout(() => setIsCopied(false), 2500);
    } catch (err) {
      const msg = err instanceof Error ? err.message : c.copyImgErr;
      showSnackbar(msg, "error");
    } finally {
      setIsExporting(false);
    }
  }, [settings, exportScale, isExporting, dismissSnackbar, showSnackbar, c]);

  // Download PNG
  const handleDownloadPng = useCallback(async () => {
    if (isExporting) return;
    setIsExporting(true);
    dismissSnackbar();
    try {
      await exportCodeToPng(settings, exportScale);
      trackToolUsed("code-to-image");
      showSnackbar(c.pngDown.replace("{s}", String(exportScale)));
    } catch (err) {
      const msg = err instanceof Error ? err.message : c.pngErr;
      showSnackbar(msg, "error");
    } finally {
      setIsExporting(false);
    }
  }, [settings, exportScale, isExporting, dismissSnackbar, showSnackbar, c]);

  // Download SVG
  const handleDownloadSvg = useCallback(() => {
    dismissSnackbar();
    try {
      exportCodeToSvg(settings);
      showSnackbar(c.svgDown);
    } catch (err) {
      const msg = err instanceof Error ? err.message : c.svgErr;
      showSnackbar(msg, "error");
    }
  }, [settings, dismissSnackbar, showSnackbar, c]);

  // Download WebP
  const handleDownloadWebp = useCallback(async () => {
    if (isExporting) return;
    setIsExporting(true);
    dismissSnackbar();
    try {
      await exportCodeToWebp(settings, exportScale);
      trackToolUsed("code-to-image");
      showSnackbar(c.webpDown);
    } catch (err) {
      const msg = err instanceof Error ? err.message : c.webpErr;
      showSnackbar(msg, "error");
    } finally {
      setIsExporting(false);
    }
  }, [settings, exportScale, isExporting, dismissSnackbar, showSnackbar, c]);

  // Map shadow setting to CSS class
  const shadowClass = useMemo(() => {
    switch (settings.shadow) {
      case "none":
        return styles.shadowNone;
      case "soft":
        return styles.shadowSoft;
      case "medium":
        return styles.shadowMedium;
      case "dramatic":
        return styles.shadowDramatic;
      case "glow":
        return styles.shadowGlow;
      default:
        return styles.shadowMedium;
    }
  }, [settings.shadow]);

  // Background styling for the canvas card
  const backgroundCardStyle = useMemo(() => {
    if (settings.background === "transparent") {
      return {};
    }
    if (settings.background === "custom") {
      return {
        background: settings.customBackground || BRAND_COLORS.success,
      };
    }
    return {
      background: activeBg.css,
    };
  }, [settings.background, settings.customBackground, activeBg]);

  // Aspect ratio styling
  const aspectRatioStyle = useMemo(() => {
    if (settings.aspectRatio === "16:9") return { aspectRatio: "16 / 9" };
    if (settings.aspectRatio === "1:1") return { aspectRatio: "1 / 1" };
    if (settings.aspectRatio === "4:5") return { aspectRatio: "4 / 5" };
    return { aspectRatio: "auto" };
  }, [settings.aspectRatio]);

  // Textarea padding to align with line numbers
  const textareaPaddingLeft = settings.showLineNumbers ? 58 : 20;

  // Options for CustomSelect components
  const languageOptions = useMemo(
    () =>
      LANGUAGE_OPTIONS.map((lang) => ({
        value: lang.value,
        label: lang.label,
      })),
    []
  );

  const themeOptions = useMemo(
    () =>
      Object.entries(THEMES).map(([key, theme]) => ({
        value: key,
        label: `${theme.name} (${theme.isDark ? c.darkLabel : c.lightLabel})`,
      })),
    [c.darkLabel, c.lightLabel]
  );

  const aspectRatioOptions = useMemo(
    () => [...c.aspectRatioOptions],
    [c.aspectRatioOptions]
  );

  const shadowOptions = useMemo(() => [...c.shadowOptions], [c.shadowOptions]);

  // Tab options for SegmentedTabs
  const paddingOptions: TabOption<string>[] = useMemo(
    () => [
      { value: "16", label: "16" },
      { value: "32", label: "32" },
      { value: "64", label: "64" },
      { value: "96", label: "96" },
    ],
    []
  );

  const windowStyleOptions: TabOption<WindowStyle>[] = useMemo(
    () =>
      c.windowStyleOptions.map((opt) => ({
        value: opt.value as WindowStyle,
        label: opt.label,
      })),
    [c.windowStyleOptions]
  );

  const scaleOptions: TabOption<string>[] = useMemo(
    () => [
      { value: "1", label: "1x" },
      { value: "2", label: "2x" },
      { value: "3", label: "3x" },
    ],
    []
  );

  useToolText("code-to-image", (text) => updateSetting("code", text));

  return (
    <div className={`workspace-page page-width ${styles.scope}`}>
      <ToolHeader
        toolSlug="code-to-image"
        title="Code to Image"
        icon={<Code2 size={24} />}
      />

      <div className={styles.container}>
        {/* Top Control Bar */}
        <div className={styles.toolbarContainer}>
          <div className={styles.toolbarRow}>
            {/* Left Controls: CustomSelect, SegmentedTabs, and toggles */}
            <div className={styles.controlsGroup}>
              {/* Language CustomSelect */}
              <div className={styles.controlItem}>
                <CustomSelect
                  variant="basic"
                  ariaLabel={c.codeLangAria}
                  value={settings.language}
                  onChange={(val) => updateSetting("language", val as SupportedLanguage)}
                  options={languageOptions}
                />
              </div>

              {/* Theme CustomSelect */}
              <div className={styles.controlItem}>
                <CustomSelect
                  variant="basic"
                  ariaLabel={c.editorThemeAria}
                  value={settings.theme}
                  onChange={(val) => updateSetting("theme", val as ThemeId)}
                  options={themeOptions}
                />
              </div>

              {/* Padding SegmentedTabs */}
              <div className={styles.controlItem}>
                <label>{c.paddingLabel}</label>
                <SegmentedTabs
                  size="sm"
                  value={String(settings.padding)}
                  onChange={(val) => updateSetting("padding", Number(val))}
                  options={paddingOptions}
                  ariaLabel={c.paddingAria}
                />
              </div>

              {/* Window Style SegmentedTabs */}
              <div className={styles.controlItem}>
                <label>{c.windowLabel}</label>
                <SegmentedTabs<WindowStyle>
                  size="sm"
                  value={settings.windowStyle}
                  onChange={(val) => updateSetting("windowStyle", val)}
                  options={windowStyleOptions}
                  ariaLabel={c.windowAria}
                />
              </div>
            </div>

            {/* Right Controls: Line Numbers, Auto Wrap, Aspect Ratio */}
            <div className={styles.controlsGroupRight}>
              {/* Line Numbers Toggle */}
              <ActionButton
                variant="secondary"
                size="sm"
                active={settings.showLineNumbers}
                aria-pressed={settings.showLineNumbers}
                onClick={() =>
                  updateSetting("showLineNumbers", !settings.showLineNumbers)
                }
                title={c.toggleLinesTitle}
              >
                <Hash size={14} />
                <span>{c.linesLabel}</span>
              </ActionButton>

              {/* Auto Wrap / Auto New Line Toggle */}
              <ActionButton
                variant="secondary"
                size="sm"
                active={isAutoWrap}
                aria-pressed={isAutoWrap}
                onClick={() => updateSetting("autoWrap", !isAutoWrap)}
                title={c.toggleWrapTitle}
              >
                <WrapText size={14} />
                <span>{c.autoWrapLabel}</span>
              </ActionButton>

              {/* Aspect Ratio CustomSelect */}
              <div className={styles.controlItem}>
                <CustomSelect
                  variant="basic"
                  ariaLabel={c.aspectRatioAria}
                  value={settings.aspectRatio}
                  onChange={(val) => updateSetting("aspectRatio", val as AspectRatio)}
                  options={aspectRatioOptions}
                />
              </div>
            </div>
          </div>

          {/* Actions Bar: Shadow select on left, [reset, copy, download] on right (justify-content: space-between) */}
          <div className={styles.actionsRow}>
            {/* Drop Shadow CustomSelect */}
            <div className={styles.controlItem}>
              <CustomSelect
                variant="basic"
                ariaLabel={c.shadowAria}
                value={settings.shadow}
                onChange={(val) => updateSetting("shadow", val as ShadowOption)}
                options={shadowOptions}
              />
            </div>

            {/* Action Buttons Cluster: [reset, copy, download] */}
            <div className={styles.actionButtonsCluster}>
              {/* 1. Reset to Default Button */}
              <ActionButton
                variant="ghost"
                size="md"
                onClick={handleReset}
                title={c.resetTitle}
                iconOnly
              >
                <RotateCcw size={15} />
              </ActionButton>

              {/* 2. Secondary Copy Image Button */}
              <ActionButton
                variant="secondary"
                size="md"
                onClick={handleCopyImage}
                disabled={isExporting}
                title={c.copyImgTitle}
              >
                {isCopied ? <Check size={16} /> : <Copy size={16} />}
                <span>{isCopied ? c.copiedBtn : c.copyImgBtn}</span>
              </ActionButton>

              {/* 3. Primary Download Button with Format Dropdown Popover */}
              <div ref={downloadDropdownRef} className={styles.downloadDropdownWrapper}>
                <ActionButton
                  variant="primary"
                  size="md"
                  onClick={() => setIsDownloadMenuOpen((prev) => !prev)}
                  disabled={isExporting}
                  title={c.downloadTitle}
                  aria-expanded={isDownloadMenuOpen}
                  aria-haspopup="menu"
                >
                  <Download size={15} />
                  <span>{c.downloadBtn}</span>
                  <ChevronDown
                    size={14}
                    style={{
                      transform: isDownloadMenuOpen ? "rotate(180deg)" : "none",
                      transition: "transform 0.15s ease",
                    }}
                  />
                </ActionButton>

                {isDownloadMenuOpen && (
                  <div
                    className={styles.downloadMenu}
                    role="menu"
                    aria-label={c.downloadMenuAria}
                  >
                    {/* PNG Option */}
                    <div
                      className={styles.downloadMenuItem}
                      onClick={() => {
                        setIsDownloadMenuOpen(false);
                        handleDownloadPng();
                      }}
                      role="menuitem"
                      tabIndex={0}
                    >
                      <div className={styles.downloadMenuHeader}>
                        <div className={styles.downloadMenuTitle}>
                          <ImageIcon size={15} />
                          <span>{c.pngTitle}</span>
                        </div>
                        <span
                          style={{ fontSize: 11, color: "var(--green)", fontWeight: 700 }}
                        >
                          {exportScale}x
                        </span>
                      </div>
                      <div className={styles.downloadMenuDesc}>{c.pngDesc}</div>
                      <div
                        className={styles.resolutionRow}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span
                          style={{ fontSize: 11, color: "var(--muted)", marginRight: 4 }}
                        >
                          {c.scaleLabel}
                        </span>
                        {([1, 2, 3] as const).map((s) => (
                          <button
                            key={s}
                            type="button"
                            className={`${styles.resPill} ${exportScale === s ? styles.resPillActive : ""}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setExportScale(s);
                            }}
                          >
                            {s}x {s === 2 ? "(Retina)" : s === 3 ? "(Ultra)" : ""}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* SVG Option */}
                    <button
                      type="button"
                      className={styles.downloadMenuItem}
                      onClick={() => {
                        setIsDownloadMenuOpen(false);
                        handleDownloadSvg();
                      }}
                      role="menuitem"
                    >
                      <div className={styles.downloadMenuHeader}>
                        <div className={styles.downloadMenuTitle}>
                          <FileCode size={15} />
                          <span>{c.svgTitle}</span>
                        </div>
                      </div>
                      <div className={styles.downloadMenuDesc}>{c.svgDesc}</div>
                    </button>

                    {/* WebP Option */}
                    <button
                      type="button"
                      className={styles.downloadMenuItem}
                      onClick={() => {
                        setIsDownloadMenuOpen(false);
                        handleDownloadWebp();
                      }}
                      role="menuitem"
                    >
                      <div className={styles.downloadMenuHeader}>
                        <div className={styles.downloadMenuTitle}>
                          <ImageIcon size={15} />
                          <span>{c.webpTitle}</span>
                        </div>
                        <span style={{ fontSize: 11, color: "var(--muted)" }}>
                          {exportScale}x
                        </span>
                      </div>
                      <div className={styles.downloadMenuDesc}>{c.webpDesc}</div>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Sub-toolbar row: Background Swatches & Templates */}
          <div className={styles.templatesBar}>
            <div className={styles.backgroundSection}>
              <Palette size={14} />
              <span>{c.bgLabel}</span>
              <div
                className={styles.swatchesRow}
                role="radiogroup"
                aria-label={c.bgPresetAria}
              >
                {/* Standard Preset Swatches */}
                {Object.values(BACKGROUND_PRESETS)
                  .filter((bg) => bg.id !== "custom" && bg.id !== "transparent")
                  .map((bg) => {
                    const isSelected = settings.background === bg.id;
                    const swatchBg = bg.css || "transparent";
                    return (
                      <button
                        key={bg.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        title={bg.name}
                        className={`${styles.swatchButton} ${isSelected ? styles.swatchButtonActive : ""}`}
                        style={{ background: swatchBg }}
                        onClick={() => updateSetting("background", bg.id as BackgroundId)}
                      >
                        {isSelected && (
                          <Check
                            size={12}
                            strokeWidth={3}
                            className={styles.swatchCheck}
                          />
                        )}
                      </button>
                    );
                  })}

                {/* No Background (Transparent) Swatch */}
                <button
                  type="button"
                  role="radio"
                  aria-checked={settings.background === "transparent"}
                  title={c.noBgTitle}
                  className={`${styles.swatchButton} ${styles.swatchTransparent} ${
                    settings.background === "transparent" ? styles.swatchButtonActive : ""
                  }`}
                  onClick={() => updateSetting("background", "transparent")}
                >
                  {settings.background === "transparent" ? (
                    <Check size={12} strokeWidth={3} className={styles.swatchCheckDark} />
                  ) : (
                    <Ban size={12} className={styles.swatchTransparentIcon} />
                  )}
                </button>

                {/* Custom Color Palette Picker */}
                <div
                  className={`${styles.swatchButton} ${styles.swatchCustom} ${
                    settings.background === "custom" ? styles.swatchButtonActive : ""
                  }`}
                  style={{
                    background: settings.customBackground || BRAND_COLORS.success,
                  }}
                  title={c.customBgTitle.replace(
                    "{hex}",
                    settings.customBackground || BRAND_COLORS.success
                  )}
                >
                  <ColorPicker
                    value={settings.customBackground || BRAND_COLORS.success}
                    onChange={(hex) => {
                      updateSetting("background", "custom");
                      updateSetting("customBackground", hex);
                    }}
                    className={styles.customColorInput}
                    aria-label={c.pickBgAria}
                  />
                  {settings.background === "custom" ? (
                    <Check size={12} strokeWidth={3} className={styles.swatchCheck} />
                  ) : (
                    <Pipette size={12} className={styles.swatchCustomIcon} />
                  )}
                </div>
              </div>
            </div>

            <div className={styles.templatesGroup}>
              <span>{c.templatesLabel}</span>
              {Object.entries(CODE_TEMPLATES).map(([key, tmpl]) => (
                <ActionButton
                  key={key}
                  variant="secondary"
                  size="sm"
                  onClick={() => handleLoadTemplate(key, tmpl)}
                  title={c.loadTemplateTitle.replace("{t}", tmpl.title)}
                >
                  {key.toUpperCase()}
                </ActionButton>
              ))}

              <ActionButton
                variant="secondary"
                size="sm"
                onClick={handleAutoDetect}
                title={c.detectLangTitle}
              >
                <ScanSearch size={12} />
                {c.detectLangBtn}
              </ActionButton>
            </div>
          </div>
        </div>

        {/* Centerpiece Canvas Area (Edit directly in the image card!) */}
        <div className={styles.canvasWorkspace}>
          <div
            className={`${styles.exportCardWrapper} ${settings.background === "transparent" ? styles.exportCardTransparent : ""}`}
            style={{
              padding: `${settings.padding}px`,
              borderRadius: `${settings.borderRadius + 8}px`,
              ...backgroundCardStyle,
              ...aspectRatioStyle,
            }}
          >
            {/* The Window Card */}
            <div
              className={`${styles.windowCard} ${shadowClass}`}
              style={{
                borderRadius: `${settings.borderRadius}px`,
                backgroundColor: activeTheme.background,
                borderColor: activeTheme.headerBorder,
              }}
            >
              {/* Window Header */}
              {settings.windowStyle !== "none" && (
                <div
                  className={styles.windowHeader}
                  style={{
                    backgroundColor: activeTheme.headerBackground,
                    borderBottomColor: activeTheme.headerBorder,
                  }}
                >
                  {/* Window Controls */}
                  {settings.windowStyle === "macos" && (
                    <div className={styles.macosButtons}>
                      <span className={`${styles.macDot} ${styles.macClose}`} />
                      <span className={`${styles.macDot} ${styles.macMin}`} />
                      <span className={`${styles.macDot} ${styles.macMax}`} />
                    </div>
                  )}

                  {settings.windowStyle === "minimal" && (
                    <div className={styles.minimalButtons}>
                      <span
                        className={styles.minimalDot}
                        style={{ backgroundColor: activeTheme.comment }}
                      />
                      <span
                        className={styles.minimalDot}
                        style={{ backgroundColor: activeTheme.comment }}
                      />
                      <span
                        className={styles.minimalDot}
                        style={{ backgroundColor: activeTheme.comment }}
                      />
                    </div>
                  )}

                  {settings.windowStyle === "windows" && <div style={{ width: 44 }} />}

                  {/* Inline Editable Window Title (Click directly to rename!) */}
                  <InlineTitleInput
                    value={settings.title}
                    onChange={(e) => updateSetting("title", e.target.value)}
                    placeholder={c.untitled}
                    className={styles.windowTitleInput}
                    style={{
                      color: activeTheme.comment,
                      fontFamily: "var(--font-code), 'JetBrains Mono', monospace",
                    }}
                    title={c.renameTitle}
                    aria-label={c.fileTitleAria}
                    size="sm"
                  />

                  {/* Right side controls/badge */}
                  {settings.windowStyle === "windows" ? (
                    <div
                      className={styles.windowsButtons}
                      style={{ color: activeTheme.comment }}
                    >
                      <span>─</span>
                      <span>□</span>
                      <span>✕</span>
                    </div>
                  ) : (
                    <div
                      style={{
                        fontSize: 11,
                        opacity: 0.5,
                        color: activeTheme.comment,
                        fontFamily: "var(--font-code), 'JetBrains Mono', monospace",
                      }}
                    >
                      {settings.language}
                    </div>
                  )}
                </div>
              )}

              {/* Window Body: Line Numbers + Code Editor Overlay with Auto New Line */}
              <div
                className={styles.windowBody}
                style={{ backgroundColor: activeTheme.background }}
              >
                {/* Direct Code Editor Area */}
                <div className={styles.codeEditorWrapper}>
                  {/* Real-time Syntax Highlight Layer */}
                  <pre
                    className={`${styles.syntaxPre} ${isAutoWrap ? styles.preWrapped : styles.preNoWrap}`}
                    style={{
                      fontSize: `${settings.fontSize}px`,
                      color: activeTheme.foreground,
                    }}
                    aria-hidden="true"
                  >
                    {tokenLines.map((lineTokens, lineIdx) => (
                      <div key={lineIdx} className={styles.codeLine}>
                        {/* Line number aligned at the top of each logical line */}
                        {settings.showLineNumbers && (
                          <span
                            className={styles.lineNumGutter}
                            style={{
                              color: activeTheme.lineNumber,
                              fontSize: `${settings.fontSize}px`,
                            }}
                          >
                            {settings.startLineNumber + lineIdx}
                          </span>
                        )}

                        {/* Content of the line, auto-wrapping if long */}
                        <span className={styles.lineContent}>
                          {lineTokens.length === 0 ||
                          (lineTokens.length === 1 && lineTokens[0].value === "") ? (
                            <span>&#8203;</span>
                          ) : (
                            lineTokens.map((tok, tokIdx) => (
                              <span
                                key={tokIdx}
                                style={{ color: getTokenColor(tok, activeTheme) }}
                              >
                                {tok.value}
                              </span>
                            ))
                          )}
                        </span>
                      </div>
                    ))}
                  </pre>

                  {/* Synchronized Transparent Interactive Textarea (type directly on the code!) */}
                  <textarea
                    ref={textareaRef}
                    value={settings.code}
                    onChange={handleCodeChange}
                    onKeyDown={handleKeyDown}
                    className={`${styles.interactiveTextarea} ${isAutoWrap ? styles.preWrapped : styles.preNoWrap}`}
                    style={{
                      fontSize: `${settings.fontSize}px`,
                      caretColor: activeTheme.foreground,
                      paddingLeft: `${textareaPaddingLeft}px`,
                    }}
                    placeholder={c.codePlaceholder}
                    spellCheck={false}
                    autoCapitalize="off"
                    autoComplete="off"
                    autoCorrect="off"
                    aria-label={c.codeEditorAria}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer controls & inline tip Alert */}
        <div className={styles.canvasFooterHelp}>
          <div className={styles.footerControlsGroup}>
            <span>{c.resolutionLabel}</span>
            <SegmentedTabs
              size="xs"
              value={String(exportScale)}
              onChange={(val) => setExportScale(Number(val) as 1 | 2 | 3)}
              options={scaleOptions}
              ariaLabel={c.resolutionLabel}
            />
          </div>
          <span>
            {c.statsSummary
              .replace("{lines}", String(lineCount))
              .replace("{chars}", String(settings.code.length))}
          </span>
        </div>

        <Alert variant="info">
          <strong>{c.tipDirect}</strong> {c.tipBody1}{" "}
          <kbd className={styles.kbdKey}>Tab</kbd> {c.tipBody2}
        </Alert>
      </div>

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
