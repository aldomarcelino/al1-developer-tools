"use client";

import { TextField } from "@/components/ui/text-field";
import { trackToolUsed } from "@/lib/browser/analytics";

import styles from "../styles.module.css";

import { useNotice } from "@/hooks/use-notice";

import { useEffect, useMemo, useState } from "react";
import {
  Calendar,
  Check,
  Clock,
  Copy,
  Globe,
  Info,
  Pause,
  Play,
  RotateCcw,
  ScanSearch,
  Zap,
} from "lucide-react";
import {
  parseDateStringToTimestamp,
  parseTimestamp,
  TimestampUnit,
} from "@/features/timestamp-converter/lib/timestamp";
import { ToolHeader } from "@/components/cummon/tool-header";
import { CustomSelect } from "@/components/ui/custom-select";
import { useI18n } from "@/lib/i18n/context";

export function TimestampWorkspace() {
  const { t } = useI18n();
  const c = t.timestampConverter;
  const [nowSec, setNowSec] = useState<number | null>(null);
  const [clockPaused, setClockPaused] = useState(false);
  const [resetTurns, setResetTurns] = useState(0);

  // Card 1: Timestamp to Date state
  const [tsInput, setTsInput] = useState("");
  const [unitMode, setUnitMode] = useState<"auto" | TimestampUnit>("auto");

  // Card 2: Date to Timestamp state
  const [dateInput, setDateInput] = useState("");

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [notice, setNoticeWithTimeout] = useNotice(c.initialNotice);

  // The cached server render cannot know the browser's current time or timezone.
  // Initialize both conversions from the same instant after hydration.
  useEffect(() => {
    const now = new Date();
    const seconds = Math.floor(now.getTime() / 1000);
    setNowSec(seconds);
    setTsInput(String(seconds));
    setDateInput(now.toISOString());
  }, []);

  // Live clock ticker
  useEffect(() => {
    if (clockPaused) return;
    const interval = setInterval(() => {
      setNowSec(Math.floor(Date.now() / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [clockPaused]);

  const handleCopy = async (text: string, key: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      trackToolUsed("timestamp-converter");
      setCopiedKey(key);
      setNoticeWithTimeout(c.copiedNotice.replace("{key}", key));
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      setNoticeWithTimeout(c.copyFailed);
    }
  };

  // Convert Timestamp -> Date
  const tsResult = useMemo(() => {
    const forced = unitMode === "auto" ? undefined : unitMode;
    return parseTimestamp(tsInput, forced);
  }, [tsInput, unitMode]);

  // Convert Date -> Timestamp
  const dateResult = useMemo(() => {
    return parseDateStringToTimestamp(dateInput);
  }, [dateInput]);

  // Relative Jump helper
  const handleJump = (offsetSeconds: number) => {
    const current = Number(tsInput) || Math.floor(Date.now() / 1000);
    const updated = current + offsetSeconds;
    setTsInput(String(updated));
    trackToolUsed("timestamp-converter");
    setNoticeWithTimeout(c.jumpApplied);
  };

  const handleSetNow = () => {
    setResetTurns((turns) => turns + 1);
    const now = new Date();
    const currentNow = Math.floor(now.getTime() / 1000);
    setTsInput(String(currentNow));
    setDateInput(now.toISOString());
    setNoticeWithTimeout(c.resetNotice);
  };

  return (
    <div className={`workspace-page page-width ${styles.scope}`}>
      {/* Reusable Tool Header (Breadcrumb & Heading) */}
      <ToolHeader toolSlug="timestamp-converter" title="Timestamp Converter" icon={<Clock size={24} />} />

      {/* Hero Live Epoch Card */}
      <div className="timestamp-live-clock-card">
        <div className="timestamp-live-clock-left">
          <span className="timestamp-pulsing-dot" />
          <div>
            <div className="timestamp-live-subtext">{c.currentEpoch}</div>
            <div className="timestamp-live-value">{nowSec ?? "-"}</div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <button
            type="button"
            className="button"
            onClick={() => setClockPaused(!clockPaused)}
          >
            {clockPaused ? <Play size={14} /> : <Pause size={14} />}
            {clockPaused ? c.resume : c.pause}
          </button>
          <button
            type="button"
            className="button primary"
            disabled={nowSec === null}
            onClick={() => handleCopy(String(nowSec), "current epoch")}
          >
            {copiedKey === "current epoch" ? <Check size={14} /> : <Copy size={14} />}
            {copiedKey === "current epoch" ? c.copied : c.copyEpoch}
          </button>
        </div>
      </div>

      {/* Quick Relative Jump Pills */}
      <div className="timestamp-jump-pills">
        <span
          style={{
            fontSize: "11px",
            fontWeight: 700,
            color: "var(--muted)",
            marginRight: "4px",
          }}
        >
          {c.quickJump}
        </span>
        <button type="button" className="timestamp-jump-pill" onClick={handleSetNow}>
          {c.now}
        </button>
        <button
          type="button"
          className="timestamp-jump-pill"
          onClick={() => handleJump(3600)}
        >
          {c.plus1h}
        </button>
        <button
          type="button"
          className="timestamp-jump-pill"
          onClick={() => handleJump(86400)}
        >
          {c.plus1d}
        </button>
        <button
          type="button"
          className="timestamp-jump-pill"
          onClick={() => handleJump(604800)}
        >
          {c.plus1w}
        </button>
        <button
          type="button"
          className="timestamp-jump-pill"
          onClick={() => handleJump(2592000)}
        >
          {c.plus1m}
        </button>
        <button
          type="button"
          className="timestamp-jump-pill"
          onClick={() => handleJump(31536000)}
        >
          {c.plus1y}
        </button>
        <button
          type="button"
          className="timestamp-jump-pill"
          onClick={() => handleJump(-3600)}
        >
          {c.minus1h}
        </button>
        <button
          type="button"
          className="timestamp-jump-pill"
          onClick={() => handleJump(-86400)}
        >
          {c.minus1d}
        </button>
      </div>

      {/* Two Column Converter Grid */}
      <div className="timestamp-converter-grid">
        {/* Card 1: Timestamp to Date */}
        <div className="timestamp-card">
          <div className="timestamp-card-header">
            <span>{c.tsToDate}</span>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <CustomSelect
                label={c.unitLabel}
                value={unitMode}
                onChange={(val) => setUnitMode(val as "auto" | TimestampUnit)}
                options={[...c.unitOptions]}
              />
            </div>
          </div>

          <div className="timestamp-card-body">
            <div>
              <label
                style={{
                  fontSize: "11px",
                  fontWeight: 700,
                  color: "var(--muted)",
                  display: "block",
                  marginBottom: "6px",
                }}
              >
                {c.enterUnix}
              </label>
              <TextField
                className="timestamp-big-input"
                value={tsInput}
                onChange={(e) => {
                  const sanitized = e.target.value.replace(/[^0-9.-]/g, "").slice(0, 24);
                  setTsInput(sanitized);
                  if (sanitized) trackToolUsed("timestamp-converter");
                }}
                maxLength={24}
                autoComplete="off"
                placeholder={c.tsPlaceholder}
                spellCheck={false}
                standalone
                aria-label={c.tsPlaceholder}
              />
            </div>

            {tsResult.valid ? (
              <div className="timestamp-results-list">
                <div className="timestamp-result-row">
                  <span className="timestamp-result-label">
                    <Globe size={13} />
                    GMT / UTC
                  </span>
                  <span className="timestamp-result-val">
                    {tsResult.utcString}
                    <button
                      type="button"
                      className="timestamp-copy-inline-btn"
                      onClick={() => handleCopy(tsResult.utcString, "UTC")}
                      title={c.copyUtcTitle}
                    >
                      {copiedKey === "UTC" ? <Check size={12} /> : <Copy size={12} />}
                    </button>
                  </span>
                </div>

                <div className="timestamp-result-row">
                  <span className="timestamp-result-label">
                    <Clock size={13} />
                    {c.localTime.replace("{tz}", tsResult.timezoneOffset)}
                  </span>
                  <span className="timestamp-result-val">
                    {tsResult.localString}
                    <button
                      type="button"
                      className="timestamp-copy-inline-btn"
                      onClick={() => handleCopy(tsResult.localString, "Local Time")}
                      title={c.copyLocalTitle}
                    >
                      {copiedKey === "Local Time" ? (
                        <Check size={12} />
                      ) : (
                        <Copy size={12} />
                      )}
                    </button>
                  </span>
                </div>

                <div className="timestamp-result-row">
                  <span className="timestamp-result-label">
                    <Zap size={13} />
                    ISO 8601
                  </span>
                  <span className="timestamp-result-val">
                    {tsResult.iso8601}
                    <button
                      type="button"
                      className="timestamp-copy-inline-btn"
                      onClick={() => handleCopy(tsResult.iso8601, "ISO 8601")}
                      title={c.copyIsoTitle}
                    >
                      {copiedKey === "ISO 8601" ? (
                        <Check size={12} />
                      ) : (
                        <Copy size={12} />
                      )}
                    </button>
                  </span>
                </div>

                <div className="timestamp-result-row">
                  <span className="timestamp-result-label">
                    <Calendar size={13} />
                    {c.relativeTime}
                  </span>
                  <span
                    className="timestamp-result-val"
                    style={{ fontWeight: 600, color: "var(--accent)" }}
                  >
                    {tsResult.relativeTime}
                  </span>
                </div>

                <div className="timestamp-result-row">
                  <span className="timestamp-result-label">{c.calDetails}</span>
                  <span className="timestamp-result-val">
                    {c.calFormat
                      .replace("{dow}", tsResult.dayOfWeek)
                      .replace("{doy}", String(tsResult.dayOfYear))
                      .replace("{week}", String(tsResult.weekNumber)) +
                      (tsResult.isLeapYear ? c.leapYearSuffix : "")}
                  </span>
                </div>
              </div>
            ) : (
              <div style={{ color: "var(--error)", fontSize: "12px", padding: "12px 0" }}>
                {tsResult.error}
              </div>
            )}
          </div>
        </div>

        {/* Card 2: Date to Timestamp */}
        <div className="timestamp-card">
          <div className="timestamp-card-header">
            <span>{c.dateToTs}</span>
            <button
              type="button"
              className="button"
              onClick={handleSetNow}

              style={{ padding: "4px 10px", fontSize: "11px", minHeight: "26px" }}
            >
              <span
                className="timestamp-reset-icon"
                style={{ transform: `rotate(${-360 * resetTurns}deg)` }}
                aria-hidden="true"
              >
                <RotateCcw size={12} />
              </span>
              {c.reset}
            </button>
          </div>

          <div className="timestamp-card-body">
            <div>
              <label
                style={{
                  fontSize: "11px",
                  fontWeight: 700,
                  color: "var(--muted)",
                  display: "block",
                  marginBottom: "6px",
                }}
              >
                {c.enterDate}
              </label>
              <TextField
                className="timestamp-big-input"
                value={dateInput}
                onChange={(event) => {
                  setDateInput(event.target.value.slice(0, 64));
                  if (event.target.value) trackToolUsed("timestamp-converter");
                }}
                maxLength={64}
                autoComplete="off"
                placeholder={c.datePlaceholder}
                spellCheck={false}
                standalone
                aria-label={c.datePlaceholder}
              />
            </div>

            {dateResult.valid ? (
              <div className="timestamp-results-list">
                <div className="timestamp-result-row">
                  <span className="timestamp-result-label">
                    {c.epochSec}
                  </span>
                  <span className="timestamp-result-val" style={{ fontWeight: 700 }}>
                    {dateResult.unixSeconds}
                    <button
                      type="button"
                      className="timestamp-copy-inline-btn"
                      onClick={() =>
                        handleCopy(String(dateResult.unixSeconds), "Epoch Seconds")
                      }
                      title={c.copySecTitle}
                    >
                      {copiedKey === "Epoch Seconds" ? (
                        <Check size={12} />
                      ) : (
                        <Copy size={12} />
                      )}
                    </button>
                  </span>
                </div>

                <div className="timestamp-result-row">
                  <span className="timestamp-result-label">
                    {c.epochMs}
                  </span>
                  <span className="timestamp-result-val">
                    {dateResult.unixMilliseconds}
                    <button
                      type="button"
                      className="timestamp-copy-inline-btn"
                      onClick={() =>
                        handleCopy(
                          String(dateResult.unixMilliseconds),
                          "Epoch Milliseconds"
                        )
                      }
                      title={c.copyMsTitle}
                    >
                      {copiedKey === "Epoch Milliseconds" ? (
                        <Check size={12} />
                      ) : (
                        <Copy size={12} />
                      )}
                    </button>
                  </span>
                </div>

                <div className="timestamp-result-row">
                  <span className="timestamp-result-label">{c.isoNorm}</span>
                  <span className="timestamp-result-val">
                    {dateResult.iso8601}
                    <button
                      type="button"
                      className="timestamp-copy-inline-btn"
                      onClick={() => handleCopy(dateResult.iso8601, "Normalized ISO")}
                      title={c.copyIsoNormTitle}
                    >
                      {copiedKey === "Normalized ISO" ? (
                        <Check size={12} />
                      ) : (
                        <Copy size={12} />
                      )}
                    </button>
                  </span>
                </div>

                <div className="timestamp-result-row">
                  <span className="timestamp-result-label">{c.relative}</span>
                  <span
                    className="timestamp-result-val"
                    style={{ fontWeight: 600, color: "var(--accent)" }}
                  >
                    {dateResult.relativeTime}
                  </span>
                </div>
              </div>
            ) : (
              <div style={{ color: "var(--error)", fontSize: "12px", padding: "12px 0" }}>
                {dateResult.error}
              </div>
            )}
          </div>
        </div>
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
            <ScanSearch size={18} />
            <span>
              <strong>{c.autoTitle}</strong>
              {c.autoDesc}
            </span>
          </p>
          <p>
            <Clock size={18} />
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
