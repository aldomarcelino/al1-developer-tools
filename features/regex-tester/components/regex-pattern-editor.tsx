"use client";
import { TextField } from "@/components/ui/text-field";
import { useI18n } from "@/lib/i18n/context";
import { useRef } from "react";
import { AlertCircle } from "lucide-react";
import { flagsToString, type RegexFlags } from "../lib/regex";
const quickTokens = [
  "\\d",
  "\\w",
  "\\s",
  "^",
  "$",
  "+",
  "*",
  "?",
  "[a-z]",
  "(?:)",
  "(?<name>)",
] as const;

export function RegexPatternEditor({
  pattern,
  flags,
  error,
  onPatternChange,
  onToggleFlag,
}: {
  pattern: string;
  flags: RegexFlags;
  error?: string;
  onPatternChange: (pattern: string) => void;
  onToggleFlag: (key: keyof RegexFlags) => void;
}) {
  const { t } = useI18n();
  const copy = t.regexTester;
  const patternInputRef = useRef<HTMLInputElement>(null);
  const flagStr = flagsToString(flags);
  const handleInsertToken = (token: string) => {
    if (!patternInputRef.current) {
      onPatternChange(pattern + token);
      return;
    }
    const start = patternInputRef.current.selectionStart ?? pattern.length;
    const end = patternInputRef.current.selectionEnd ?? pattern.length;
    const updated = pattern.slice(0, start) + token + pattern.slice(end);
    onPatternChange(updated);
    setTimeout(() => {
      patternInputRef.current?.focus();
      patternInputRef.current?.setSelectionRange(
        start + token.length,
        start + token.length
      );
    }, 10);
  };

  return (
    <>
      {" "}
      {/* Hero Pattern Card */}
      <div className="regex-hero-card">
        <div className="regex-hero-header">
          <span
            style={{
              fontSize: "12px",
              fontWeight: 700,
              letterSpacing: "0.5px",
              color: "var(--muted)",
            }}
          >
            {copy.patternLabel}
          </span>
          <span
            style={{
              fontSize: "12px",
              color: "var(--muted)",
              fontFamily: "var(--font-code)",
            }}
          >
            {copy.flagLabel} /{flagStr}/
          </span>
        </div>

        <div className={`regex-input-box ${Boolean(error) ? "has-error" : ""}`}>
          <span className="regex-slash">/</span>
          <TextField
            ref={patternInputRef}
            className="regex-hero-input"
            value={pattern}
            onChange={(e) => {
              onPatternChange(e.target.value.slice(0, 1000));
            }}
            maxLength={1000}
            autoComplete="off"
            placeholder={copy.patternPlaceholder}
            spellCheck={false}
            aria-label={copy.patternAria}
            standalone
          />
          <span className="regex-slash">/</span>

          {/* Interactive Flags Pillbar */}
          <div className="regex-flags-pillbar">
            <button
              type="button"
              className={`regex-flag-pill ${flags.global ? "active" : ""}`}
              onClick={() => onToggleFlag("global")}
              title={copy.global}
            >
              g
            </button>
            <button
              type="button"
              className={`regex-flag-pill ${flags.ignoreCase ? "active" : ""}`}
              onClick={() => onToggleFlag("ignoreCase")}
              title={copy.ignoreCase}
            >
              i
            </button>
            <button
              type="button"
              className={`regex-flag-pill ${flags.multiline ? "active" : ""}`}
              onClick={() => onToggleFlag("multiline")}
              title={copy.multiline}
            >
              m
            </button>
            <button
              type="button"
              className={`regex-flag-pill ${flags.dotAll ? "active" : ""}`}
              onClick={() => onToggleFlag("dotAll")}
              title={copy.dotAll}
            >
              s
            </button>
            <button
              type="button"
              className={`regex-flag-pill ${flags.unicode ? "active" : ""}`}
              onClick={() => onToggleFlag("unicode")}
              title={copy.unicode}
            >
              u
            </button>
          </div>
        </div>

        {Boolean(error) && (
          <div className="regex-error-text" role="status">
            <AlertCircle size={14} />
            <span>{error}</span>
          </div>
        )}

        {/* Cheat-sheet Quick Insertion Chips */}
        <div className="regex-quick-tokens">
          <span className="regex-token-label">{copy.tokensLabel}</span>
          {quickTokens.map((token) => (
            <button
              key={token}
              type="button"
              className="regex-token-btn"
              onClick={() => handleInsertToken(token)}
              title={copy.tokens[token]}
            >
              {token}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
