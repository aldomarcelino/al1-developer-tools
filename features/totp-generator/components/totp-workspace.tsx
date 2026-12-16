"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import {
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  Link2,
  QrCode,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { NumberInput } from "@/components/ui/number-input";
import { SegmentedTabs, type TabOption } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { StatTile } from "@/components/ui/stat-tile";
import { TextField } from "@/components/ui/text-field";
import { useSnackbar } from "@/hooks/use-snackbar";
import { BRAND_COLORS } from "@/lib/brand-colors";
import { trackToolUsed } from "@/lib/browser/analytics";
import { useI18n } from "@/lib/i18n/context";
import {
  buildOtpAuthUri,
  generateRandomBase32Secret,
  generateTotpSnapshot,
  parseOtpAuthUri,
  type TotpParams,
} from "../lib/totp";
import s from "../styles.module.css";

const ALGORITHM_OPTIONS: readonly TabOption<TotpParams["algorithm"]>[] = [
  { value: "SHA-1", label: "SHA-1" },
  { value: "SHA-256", label: "SHA-256" },
  { value: "SHA-512", label: "SHA-512" },
];

const PERIOD_PRESETS = [30, 60] as const;

function formatCode(raw: string): string {
  if (raw.length === 6) return `${raw.slice(0, 3)} ${raw.slice(3)}`;
  if (raw.length === 8) return `${raw.slice(0, 4)} ${raw.slice(4)}`;
  return raw;
}

export function TotpWorkspace() {
  const { t } = useI18n();
  const copy = t.totpGenerator;
  const periodId = useId();

  const [params, setParams] = useState<TotpParams>({
    secret: "JBSWY3DPEHPK3PXP",
    issuer: "Ramupod",
    account: "demo@ramupod.com",
    algorithm: "SHA-1",
    digits: 6,
    period: 30,
  });
  const [uriInput, setUriInput] = useState("");
  const [secretMasked, setSecretMasked] = useState(false);
  const [isSpinning, setIsSpinning] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const [code, setCode] = useState("------");
  const [nextCode, setNextCode] = useState("------");
  const [remaining, setRemaining] = useState(30);
  const [effectivePeriod, setEffectivePeriod] = useState(30);
  const [counter, setCounter] = useState<number | null>(null);
  const [keyBits, setKeyBits] = useState<number | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const digitOptions = useMemo<readonly TabOption<"6" | "8">[]>(
    () => [
      { value: "6", label: copy.digitsOption.replace("{n}", "6") },
      { value: "8", label: copy.digitsOption.replace("{n}", "8") },
    ],
    [copy.digitsOption]
  );

  const otpAuthUri = useMemo(
    () => (params.secret.trim() ? buildOtpAuthUri(params) : ""),
    [params]
  );

  useEffect(() => () => clearTimeout(copyTimerRef.current), []);

  useEffect(() => {
    let active = true;
    const update = async () => {
      try {
        const res = await generateTotpSnapshot(params);
        if (!active) return;
        setCode(res.code);
        setNextCode(res.nextCode);
        setRemaining(res.remainingSeconds);
        setEffectivePeriod(res.period);
        setCounter(res.counter);
        setKeyBits(res.keyBits);
        setError(null);
      } catch (err) {
        if (!active) return;
        const placeholder = "-".repeat(params.digits);
        setCode(placeholder);
        setNextCode(placeholder);
        setCounter(null);
        setKeyBits(null);
        setError(err instanceof Error ? err.message : copy.invalidSecret);
      }
    };
    void update();
    const timer = window.setInterval(() => void update(), 250);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [params, copy.invalidSecret]);

  useEffect(() => {
    let active = true;
    if (!otpAuthUri || error) {
      setQrDataUrl("");
      return;
    }
    QRCode.toDataURL(otpAuthUri, {
      width: 240,
      margin: 1,
      color: { dark: BRAND_COLORS.ink, light: BRAND_COLORS.white },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [otpAuthUri, error]);

  const handleCopy = async (text: string, key: string, message: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      trackToolUsed("totp-generator");
      clearTimeout(copyTimerRef.current);
      setCopiedKey(key);
      showSnackbar(message, "success");
      copyTimerRef.current = setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      showSnackbar(copy.copyFailed, "error");
    }
  };

  const handleGenerateRandom = () => {
    setIsSpinning(true);
    setParams((p) => ({ ...p, secret: generateRandomBase32Secret(20) }));
    trackToolUsed("totp-generator");
    window.setTimeout(() => setIsSpinning(false), 450);
  };

  const handleImportUri = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = parseOtpAuthUri(uriInput);
    if (!parsed || !parsed.secret) {
      showSnackbar(copy.invalidUri, "error");
      return;
    }
    setParams((prev) => ({
      ...prev,
      secret: parsed.secret ?? prev.secret,
      issuer: parsed.issuer ?? prev.issuer,
      account: parsed.account ?? prev.account,
      algorithm: parsed.algorithm ?? prev.algorithm,
      digits: parsed.digits ?? prev.digits,
      period: parsed.period ?? prev.period,
    }));
    setUriInput("");
    trackToolUsed("totp-generator");
    showSnackbar(copy.importedUri, "success");
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const slug = (params.issuer || "totp")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const link = document.createElement("a");
    link.href = qrDataUrl;
    link.download = `${slug || "totp"}-2fa-qr.png`;
    link.click();
    trackToolUsed("totp-generator");
    showSnackbar(copy.qrDownloaded, "success");
  };

  const progressRatio = Math.max(
    0,
    Math.min(1, remaining / Math.max(1, effectivePeriod))
  );
  const isExpiringSoon = !error && remaining <= 5;
  const ringRadius = 18;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - progressRatio);

  return (
    <div className={`workspace-page page-width ${s.workspace}`}>
      <ToolHeader
        title={copy.title}
        toolSlug="totp-generator"
        icon={<ShieldCheck size={22} />}
      />

      <div className={s.bentoGrid}>
        {/* Left Column: Configuration & URI Import */}
        <div className={s.columnStack}>
          <section className={s.card} aria-labelledby="totp-config-heading">
            <div className={s.cardHeader}>
              <div className={s.cardTitleGroup}>
                <span className={`${s.headerBadge} ${s.badgeMint}`} aria-hidden="true">
                  <SlidersHorizontal size={14} />
                </span>
                <h2 id="totp-config-heading" className={s.cardTitle}>
                  {copy.configHeading}
                </h2>
              </div>
              <span className={s.metaPill}>HMAC · {params.algorithm}</span>
            </div>

            <div className={s.secretRow}>
              <TextField
                id="totp-secret"
                label={copy.base32Secret}
                mono
                type={secretMasked ? "password" : "text"}
                value={params.secret}
                placeholder={copy.secretPlaceholder}
                autoCorrect="off"
                autoCapitalize="characters"
                spellCheck={false}
                fieldClassName={s.secretField}
                error={error ? undefined : null}
                aria-invalid={error ? true : undefined}
                onChange={(e) => setParams((p) => ({ ...p, secret: e.target.value }))}
              />
              <div className={s.secretActions}>
                <ActionButton
                  variant="secondary"
                  iconOnly
                  active={secretMasked}
                  aria-pressed={secretMasked}
                  tooltip={secretMasked ? copy.showSecret : copy.hideSecret}
                  onClick={() => setSecretMasked((v) => !v)}
                >
                  {secretMasked ? <Eye size={16} /> : <EyeOff size={16} />}
                </ActionButton>
                <ActionButton
                  variant="secondary"
                  iconOnly
                  disabled={!params.secret.trim()}
                  success={copiedKey === "secret"}
                  tooltip={copy.copySecret}
                  onClick={() =>
                    void handleCopy(params.secret.trim(), "secret", copy.secretCopied)
                  }
                >
                  {copiedKey === "secret" ? <Check size={16} /> : <Copy size={16} />}
                </ActionButton>
                <ActionButton variant="secondary" onClick={handleGenerateRandom}>
                  <RefreshCw size={15} className={isSpinning ? s.spinIcon : undefined} />
                  {copy.random}
                </ActionButton>
              </div>
            </div>

            {error ? <Alert variant="error">{error}</Alert> : null}

            <div className={s.twoCol}>
              <TextField
                id="totp-issuer"
                label={copy.issuer}
                value={params.issuer}
                autoCorrect="off"
                spellCheck={false}
                onChange={(e) => setParams((p) => ({ ...p, issuer: e.target.value }))}
              />
              <TextField
                id="totp-account"
                label={copy.account}
                value={params.account}
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                onChange={(e) => setParams((p) => ({ ...p, account: e.target.value }))}
              />
            </div>

            <div className={s.paramsGrid}>
              <div className={s.controlGroup}>
                <span className={s.controlLabel}>{copy.algorithm}</span>
                <SegmentedTabs
                  value={params.algorithm}
                  onChange={(algorithm) => setParams((p) => ({ ...p, algorithm }))}
                  options={ALGORITHM_OPTIONS}
                  size="sm"
                  ariaLabel={copy.algorithm}
                />
              </div>

              <div className={s.controlGroup}>
                <span className={s.controlLabel}>{copy.digits}</span>
                <SegmentedTabs
                  value={String(params.digits) as "6" | "8"}
                  onChange={(val) =>
                    setParams((p) => ({ ...p, digits: Number(val) as 6 | 8 }))
                  }
                  options={digitOptions}
                  size="sm"
                  ariaLabel={copy.digits}
                />
              </div>

              <div className={s.controlGroup}>
                <label className={s.controlLabel} htmlFor={periodId}>
                  {copy.periodSec}
                </label>
                <div className={s.periodRow}>
                  <NumberInput
                    id={periodId}
                    min={10}
                    max={120}
                    inputMode="numeric"
                    className={s.periodInput}
                    value={params.period}
                    onChange={(e) =>
                      setParams((p) => ({
                        ...p,
                        period: Math.max(10, Math.min(120, Number(e.target.value) || 30)),
                      }))
                    }
                  />
                  <div className={s.presetGroup} role="group" aria-label={copy.periodSec}>
                    {PERIOD_PRESETS.map((sec) => (
                      <ActionButton
                        key={sec}
                        variant="secondary"
                        size="sm"
                        active={params.period === sec}
                        onClick={() => setParams((p) => ({ ...p, period: sec }))}
                      >
                        {sec}s
                      </ActionButton>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className={s.statsStrip}>
              <StatTile
                tone="mint"
                label={copy.statEntropy}
                value={keyBits ? copy.bitsUnit.replace("{n}", String(keyBits)) : "-"}
              />
              <StatTile
                tone="lilac"
                label={copy.statCounter}
                value={counter !== null ? `T=${counter}` : "-"}
              />
              <StatTile
                tone="orange"
                label={copy.statSpec}
                value={`${params.algorithm} · ${params.digits}d · ${effectivePeriod}s`}
              />
            </div>
          </section>

          <section className={s.card} aria-labelledby="totp-import-heading">
            <div className={s.cardHeader}>
              <div className={s.cardTitleGroup}>
                <span className={`${s.headerBadge} ${s.badgeLilac}`} aria-hidden="true">
                  <Link2 size={14} />
                </span>
                <h2 id="totp-import-heading" className={s.cardTitle}>
                  {copy.importUri}
                </h2>
              </div>
            </div>

            <form className={s.importForm} onSubmit={handleImportUri}>
              <TextField
                id="otpauth-import"
                label={copy.importUri}
                hideLabel
                mono
                placeholder={copy.importPlaceholder}
                value={uriInput}
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="done"
                fieldClassName={s.importField}
                onChange={(e) => setUriInput(e.target.value)}
              />
              <ActionButton type="submit" variant="secondary">
                {copy.importBtn}
              </ActionButton>
            </form>
          </section>
        </div>

        {/* Right Column: Live TOTP Hero & Authenticator QR Setup */}
        <div className={s.columnStack}>
          <section
            className={`${s.heroCard} ${isExpiringSoon ? s.heroCardUrgent : ""}`}
            aria-label={copy.currentCode.replace("{sec}", String(remaining))}
          >
            <div className={s.heroTopBar}>
              <span className={s.livePill}>
                <span
                  className={`${s.liveDot} ${isExpiringSoon ? s.liveDotUrgent : ""}`}
                  aria-hidden="true"
                />
                {isExpiringSoon ? copy.expiringSoon : copy.liveBadge}
              </span>

              <div className={s.countdownRingWrap} title={`${remaining}s`}>
                <svg
                  className={s.countdownSvg}
                  viewBox="0 0 44 44"
                  width={44}
                  height={44}
                  aria-hidden="true"
                >
                  <circle className={s.ringTrack} cx="22" cy="22" r={ringRadius} />
                  <circle
                    className={`${s.ringProgress} ${isExpiringSoon ? s.ringProgressUrgent : ""}`}
                    cx="22"
                    cy="22"
                    r={ringRadius}
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringDashOffset}
                  />
                </svg>
                <span className={s.countdownNumber}>{remaining}s</span>
              </div>
            </div>

            <button
              type="button"
              className={s.codeButton}
              disabled={Boolean(error)}
              onClick={() => void handleCopy(code, "code", copy.codeCopied)}
              aria-label={`${copy.copyCode}: ${formatCode(code)}`}
            >
              <span className={s.codeDigits}>{formatCode(code)}</span>
            </button>

            <div
              className={s.progressTrack}
              role="progressbar"
              aria-label={copy.currentCode.replace("{sec}", String(remaining))}
              aria-valuemin={0}
              aria-valuemax={effectivePeriod}
              aria-valuenow={remaining}
            >
              <div
                className={`${s.progressFill} ${isExpiringSoon ? s.progressFillUrgent : ""}`}
                style={{ width: `${Math.round(progressRatio * 100)}%` }}
              />
            </div>

            <div className={s.heroFooter}>
              <ActionButton
                variant="primary"
                disabled={Boolean(error)}
                success={copiedKey === "code"}
                onClick={() => void handleCopy(code, "code", copy.codeCopied)}
              >
                {copiedKey === "code" ? <Check size={15} /> : <Copy size={15} />}
                {copiedKey === "code" ? copy.copied : copy.copyCode}
              </ActionButton>

              <button
                type="button"
                className={s.nextCodeChip}
                disabled={Boolean(error)}
                onClick={() => void handleCopy(nextCode, "next", copy.nextCodeCopied)}
              >
                <span className={s.nextCodeLabel}>{copy.nextCodeLabel}</span>
                <span className={s.nextCodeValue}>{formatCode(nextCode)}</span>
                {copiedKey === "next" ? (
                  <Check size={13} aria-hidden="true" />
                ) : (
                  <Copy size={13} aria-hidden="true" />
                )}
              </button>
            </div>
          </section>

          <section className={s.card} aria-labelledby="totp-qr-heading">
            <div className={s.cardHeader}>
              <div className={s.cardTitleGroup}>
                <span className={`${s.headerBadge} ${s.badgeOrange}`} aria-hidden="true">
                  <QrCode size={14} />
                </span>
                <h2 id="totp-qr-heading" className={s.cardTitle}>
                  {copy.qrHeading}
                </h2>
              </div>

              <ActionButton
                variant="secondary"
                size="sm"
                disabled={!qrDataUrl}
                onClick={handleDownloadQr}
              >
                <Download size={14} />
                {copy.downloadQr}
              </ActionButton>
            </div>

            <div className={s.qrLayout}>
              <div className={s.qrFrame}>
                {qrDataUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img src={qrDataUrl} alt={copy.qrAlt} width={156} height={156} />
                ) : (
                  <div className={s.qrEmpty} aria-hidden="true">
                    <QrCode size={36} />
                  </div>
                )}
              </div>

              <div className={s.qrDetails}>
                <div className={s.identityPill}>
                  <span className={s.identityIssuer}>{params.issuer || "Ramupod"}</span>
                  <span className={s.identityAccount}>{params.account || "user"}</span>
                </div>
                <p className={s.qrCaption}>{copy.qrCaption}</p>

                <div className={s.uriBox}>
                  <span className={s.uriLabel}>{copy.uriLabel}</span>
                  <code className={s.uriValue}>{otpAuthUri || "-"}</code>
                  <ActionButton
                    variant="secondary"
                    size="sm"
                    disabled={!otpAuthUri || Boolean(error)}
                    success={copiedKey === "uri"}
                    onClick={() => void handleCopy(otpAuthUri, "uri", copy.uriCopied)}
                  >
                    {copiedKey === "uri" ? <Check size={14} /> : <Copy size={14} />}
                    {copiedKey === "uri" ? copy.copied : copy.copyUri}
                  </ActionButton>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
