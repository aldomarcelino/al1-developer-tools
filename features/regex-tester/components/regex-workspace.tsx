"use client";

import { TextField } from "@/components/ui/text-field";
import { trackToolUsed } from "@/lib/browser/analytics";

import { RegexPatternEditor } from "./regex-pattern-editor";
import { RegexMatchList } from "./regex-match-list";
import styles from "../styles.module.css";

import { useNotice } from "@/hooks/use-notice";
import { ActionButton } from "@/components/ui/action-button";

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Code2,
  Copy,
  Eye,
  Info,
  PenLine,
  Regex as RegexIcon,
  Replace,
  ListTree,
  Trash2,
} from "lucide-react";
import { patternLibrary, RegexFlags } from "@/features/regex-tester/lib/regex";
import { useRegexTest } from "../hooks/use-regex-test";
import { useI18n } from "@/lib/i18n/context";
import { ToolHeader } from "@/components/cummon/tool-header";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";

export function RegexWorkspace() {
  const { locale, t } = useI18n();
  const copy = t.regexTester;
  const templateCopy: Record<string, { name: string; description: string }> =
    copy.templates;
  const [selectedTemplate, setSelectedTemplate] = useState(patternLibrary[0].name);
  const [pattern, setPattern] = useState(patternLibrary[0].pattern);
  const [flags, setFlags] = useState<RegexFlags>(patternLibrary[0].flags);
  const [testString, setTestString] = useState(patternLibrary[0].sampleText);
  const [replaceString, setReplaceString] = useState("");
  const [viewMode, setViewMode] = useState<"edit" | "highlight">("highlight");
  const [activeTab, setActiveTab] = useState<"matches" | "replace">("matches");
  const [copied, setCopied] = useState(false);
  const [notice, setNoticeWithTimeout] = useNotice();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const testResult = useRegexTest(pattern, flags, testString, replaceString);
  const workerErrors: Record<string, string> = copy.workerErrors;
  const patternError =
    testResult.error &&
    (locale === "en"
      ? testResult.error
      : (workerErrors[testResult.error] ?? copy.patternError));

  const toggleFlag = (key: keyof RegexFlags) => {
    setFlags((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSelectTemplate = (tmpl: (typeof patternLibrary)[0]) => {
    setSelectedTemplate(tmpl.name);
    setPattern(tmpl.pattern);
    setFlags(tmpl.flags);
    setTestString(tmpl.sampleText);
    setNoticeWithTimeout(
      copy.loadedPattern.replace("{pattern}", templateCopy[tmpl.name].name)
    );
  };

  const handleCopyMatches = async () => {
    if (testResult.matches.length === 0) return;
    try {
      const matchTexts = testResult.matches.map((m) => m.text).join("\n");
      await navigator.clipboard.writeText(matchTexts);
      trackToolUsed("regex-tester");
      setCopied(true);
      setNoticeWithTimeout(copy.copiedMatches);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setNoticeWithTimeout(copy.copyMatchesFailed);
    }
  };

  const handleCopyReplacement = async () => {
    if (!testResult.replacementOutput) return;
    try {
      await navigator.clipboard.writeText(testResult.replacementOutput);
      trackToolUsed("regex-tester");
      setCopied(true);
      setNoticeWithTimeout(copy.copiedReplacement);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setNoticeWithTimeout(copy.copyReplacementFailed);
    }
  };

  // Build inline highlighted segments
  const highlightedNodes = useMemo(() => {
    if (!pattern || testResult.matches.length === 0 || !testResult.valid) {
      return [testString];
    }

    const segments: React.ReactNode[] = [];
    let lastIndex = 0;

    testResult.matches.forEach((m, idx) => {
      // Unmatched segment before
      if (m.index > lastIndex) {
        segments.push(testString.slice(lastIndex, m.index));
      }
      // Matched segment with mark
      segments.push(
        <mark
          key={idx}
          title={copy.matchTitle
            .replace("{number}", String(idx + 1))
            .replace("{index}", String(m.index))}
        >
          {m.text}
        </mark>
      );
      lastIndex = m.index + m.length;
    });

    // Remainder
    if (lastIndex < testString.length) {
      segments.push(testString.slice(lastIndex));
    }

    return segments;
  }, [testString, testResult, pattern, copy.matchTitle]);

  const lineCount = testString ? testString.split("\n").length : 0;

  return (
    <div className={`workspace-page page-width ${styles.scope}`}>
      {/* Reusable Tool Header (Breadcrumb & Heading) */}
      <ToolHeader title={copy.title} icon={<RegexIcon size={24} />} />

      {/* Quick Pattern Template Chips Bar */}
      <div className="regex-template-chips">
        <span className="sample-bar-label">{copy.examplesLabel}</span>
        {patternLibrary.map((tmpl) => (
          <button
            key={templateCopy[tmpl.name].name}
            type="button"
            className={`regex-chip-btn ${selectedTemplate === tmpl.name ? "active" : ""}`}
            onClick={() => handleSelectTemplate(tmpl)}
            title={templateCopy[tmpl.name].description}
          >
            {templateCopy[tmpl.name].name}
          </button>
        ))}
      </div>

      <RegexPatternEditor
        pattern={pattern}
        flags={flags}
        error={testResult.valid ? undefined : patternError}
        onPatternChange={(value) => {
          setPattern(value);
          if (value) trackToolUsed("regex-tester");
          setSelectedTemplate("");
        }}
        onToggleFlag={toggleFlag}
      />

      {/* Regex Studio Layout */}
      <div className="regex-studio-layout">
        {/* Panel 1: {copy.testText} & Live Visual Highlighter */}
        <div className="regex-pane-card">
          <div className="regex-pane-header">
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span className="pane-dot" />
              <span>{copy.testText}</span>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              {/* Toggle editing and highlight preview */}
              <SegmentedTabs<"highlight" | "edit">
                size="sm"
                value={viewMode}
                onChange={(val) => setViewMode(val)}
                options={[
                  {
                    value: "highlight",
                    label: (
                      <span
                        style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
                      >
                        <Eye size={12} /> {copy.highlight}
                      </span>
                    ),
                    title: copy.highlightTitle,
                  },
                  {
                    value: "edit",
                    label: (
                      <span
                        style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
                      >
                        <PenLine size={12} /> {copy.edit}
                      </span>
                    ),
                    title: copy.editTitle,
                  },
                ]}
              />

              <ActionButton
                type="button"
                variant="danger"
                size="sm"
                onClick={() => {
                  setTestString("");
                  setNoticeWithTimeout(copy.cleared);
                }}
                title={copy.clearTitle}
              >
                <Trash2 size={13} />
                {copy.clear}
              </ActionButton>
            </div>
          </div>

          <div
            style={{
              minHeight: "200px",
              height: "230px",
              display: "flex",
              flexDirection: "column",
            }}
          >
            {viewMode === "edit" ? (
              <textarea
                maxLength={1_000_000}
                value={testString}
                onChange={(e) => setTestString(e.target.value)}
                placeholder={copy.testPlaceholder}
                spellCheck={false}
                aria-label={copy.testLabel}
                style={{
                  width: "100%",
                  height: "100%",
                  padding: "16px",
                  border: "none",
                  outline: "none",
                  background: "transparent",
                  fontFamily: "var(--font-code)",
                  fontSize: "13px",
                  lineHeight: "1.7",
                  resize: "none",
                }}
              />
            ) : (
              <div
                className="regex-highlight-preview"
                role="button"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setViewMode("edit");
                  }
                }}
                onClick={() => setViewMode("edit")}
                title={copy.clickToEdit}
              >
                {highlightedNodes}
              </div>
            )}
          </div>

          <div className="editor-footer">
            <span>
              {copy.textStats
                .replace("{chars}", String(testString.length))
                .replace("{lines}", String(lineCount))}
            </span>
            <span>{copy.testText}</span>
          </div>
        </div>

        {/* Panel 2: Match inspector and capture groups */}
        <div className="regex-pane-card">
          <div className="regex-pane-header">
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <span className="pane-dot green" />
              {/* Tab Switcher: Matches vs Replace */}
              <SegmentedTabs<"matches" | "replace">
                size="sm"
                value={activeTab}
                onChange={(val) => setActiveTab(val)}
                options={[
                  {
                    value: "matches",
                    label: (
                      <span
                        style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
                      >
                        <Code2 size={12} /> {copy.inspect}
                      </span>
                    ),
                    badge: testResult.matchCount,
                  },
                  {
                    value: "replace",
                    label: (
                      <span
                        style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
                      >
                        <Replace size={12} /> {copy.substitution}
                      </span>
                    ),
                  },
                ]}
              />

              {testResult.valid && (
                <span
                  className={`regex-count-pill ${
                    testResult.matchCount > 0 ? "has-matches" : "no-matches"
                  }`}
                >
                  {testResult.matchCount}{" "}
                  {testResult.matchCount === 1 ? copy.match : copy.matches}
                </span>
              )}
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              {activeTab === "matches" ? (
                <button
                  type="button"
                  className="button"
                  onClick={handleCopyMatches}
                  disabled={testResult.matches.length === 0}

                  style={{
                    padding: "4px 12px",
                    fontSize: "12px",
                    minHeight: "28px",
                  }}
                >
                  {copied ? <Check size={13} /> : <Copy size={13} />}
                  {copied ? copy.copied : copy.copyMatches}
                </button>
              ) : (
                <button
                  type="button"
                  className="button primary"
                  onClick={handleCopyReplacement}
                  disabled={!testResult.replacementOutput}

                  style={{
                    padding: "4px 12px",
                    fontSize: "12px",
                    minHeight: "28px",
                  }}
                >
                  {copied ? <Check size={13} /> : <Copy size={13} />}
                  {copied ? copy.copied : copy.copyOutput}
                </button>
              )}
            </div>
          </div>

          {/* Replacement input bar when in replace mode */}
          {activeTab === "replace" && (
            <div
              style={{
                padding: "10px 16px",
                borderBottom: "1px solid var(--border)",
                background: "var(--soft)",
                display: "flex",
                alignItems: "center",
                gap: "12px",
              }}
            >
              <span
                style={{
                  fontSize: "12px",
                  fontWeight: 600,
                  color: "var(--muted)",
                }}
              >
                {copy.replacementField}
              </span>
              <TextField
                value={replaceString}
                aria-label={copy.replacementLabel}
                onChange={(e) => setReplaceString(e.target.value.slice(0, 1000))}
                maxLength={1000}
                autoComplete="off"
                placeholder={copy.replacementPlaceholder}
                spellCheck={false}
                style={{
                  flex: 1,
                  maxWidth: "420px",
                  background: "var(--surface)",
                  border: "1px solid var(--border)",
                  borderRadius: "7px",
                  padding: "6px 12px",
                  fontSize: "13px",
                  fontFamily: "var(--font-code)",
                  color: "var(--text)",
                  outline: "none",
                }}
                standalone
              />
            </div>
          )}

          {/* Content Area */}
          <div
            style={{
              minHeight: "250px",
              flex: 1,
              display: "flex",
              flexDirection: "column",
            }}
          >
            {activeTab === "matches" ? (
              testResult.matches.length > 0 ? (
                <RegexMatchList matches={testResult.matches} />
              ) : (
                <div className="regex-empty-matches">
                  {pattern ? copy.noMatches : copy.noPattern}
                </div>
              )
            ) : (
              <textarea
                value={testResult.replacementOutput || ""}
                readOnly
                placeholder={copy.replacementPreview}
                spellCheck={false}
                aria-label={copy.replacementPreviewLabel}
                style={{
                  width: "100%",
                  height: "100%",
                  minHeight: "250px",
                  padding: "16px",
                  border: "none",
                  outline: "none",
                  background: "transparent",
                  fontFamily: "var(--font-code)",
                  fontSize: "13px",
                  lineHeight: "1.7",
                  resize: "none",
                }}
              />
            )}
          </div>

          <div className="editor-footer">
            <span suppressHydrationWarning>
              {mounted ? `${testResult.executionTimeMs}ms` : "< 1ms"} {copy.executionTime}{" "}
              · {testResult.matchCount} {copy.occurrences}
            </span>
            <span>{activeTab === "matches" ? copy.inspector : copy.replacement}</span>
          </div>
        </div>
      </div>

      {/* Feedback banner */}
      {notice && (
        <div className="feedback success" role="status">
          <Info size={15} />
          <span>{notice}</span>
        </div>
      )}

      {/* Documentation Section (without eyebrow) */}
      <section className="workspace-docs">
        <div>
          <h2>{copy.docsHeading}</h2>
          <p>{copy.docsSummary}</p>
        </div>

        <div className="docs-details">
          <p>
            <ListTree size={18} />
            <span>
              <strong>{copy.groupHeading}</strong>
              {copy.groupSummary}
            </span>
          </p>
          <p>
            <Replace size={18} />
            <span>
              <strong>{copy.replaceHeading}</strong>
              {copy.replaceSummary}
            </span>
          </p>
        </div>
      </section>
    </div>
  );
}
