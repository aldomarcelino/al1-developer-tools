"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { ShieldAlert, Copy, RefreshCw } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { useI18n } from "@/lib/i18n/context";
import {
  buildOtpAuthUri,
  generateRandomBase32Secret,
  generateTotpCode,
  parseOtpAuthUri,
  type TotpParams,
} from "../lib/totp";
import s from "../styles.module.css";

const copyByLocale = {
  en: {
    invalidSecret: "Invalid Base32 secret.",
    invalidUri: "Invalid otpauth://totp/ URI.",
    importedUri: "Imported otpauth:// configuration.",
    title: "2FA Code Generator (TOTP)",
    base32Secret: "Base32 Secret",
    random: "Random",
    issuer: "Issuer",
    account: "Account",
    algorithm: "Algorithm",
    digits: "Digits",
    digitsOption: (n: number) => `${n} digits`,
    periodSec: "Period (s)",
    importUri: "Import otpauth:// URI",
    importBtn: "Import",
    currentCode: (sec: number) => `Current TOTP Code (${sec}s)`,
    codeCopied: "TOTP code copied.",
    copyCode: "Copy Code",
    qrAlt: "TOTP Setup QR Code",
  },
  id: {
    invalidSecret: "Secret Base32 tidak valid.",
    invalidUri: "URI otpauth://totp/ tidak valid.",
    importedUri: "Konfigurasi otpauth:// berhasil diimpor.",
    title: "Generator Kode 2FA (TOTP)",
    base32Secret: "Secret Base32",
    random: "Acak",
    issuer: "Penerbit (Issuer)",
    account: "Akun",
    algorithm: "Algoritma",
    digits: "Digit",
    digitsOption: (n: number) => `${n} digit`,
    periodSec: "Periode (detik)",
    importUri: "Impor URI otpauth://",
    importBtn: "Impor",
    currentCode: (sec: number) => `Kode TOTP Saat Ini (${sec} dtk)`,
    codeCopied: "Kode TOTP berhasil disalin.",
    copyCode: "Salin Kode",
    qrAlt: "Kode QR Pengaturan TOTP",
  },
} as const;

export function TotpWorkspace() {
  const { locale } = useI18n();
  const copy = copyByLocale[locale];
  const [params, setParams] = useState<TotpParams>({
    secret: "JBSWY3DPEHPK3PXP",
    issuer: "Ramupod",
    account: "demo@ramupod.com",
    algorithm: "SHA-1",
    digits: 6,
    period: 30,
  });
  const [uriInput, setUriInput] = useState("");
  const [code, setCode] = useState("------");
  const [remaining, setRemaining] = useState(30);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  useEffect(() => {
    let active = true;
    const update = async () => {
      try {
        const res = await generateTotpCode(params);
        if (!active) return;
        setCode(res.code);
        setRemaining(res.remainingSeconds);
        setError(null);
      } catch (err) {
        if (!active) return;
        setCode("------");
        setError(err instanceof Error ? err.message : copy.invalidSecret);
      }
    };
    void update();
    const timer = window.setInterval(() => void update(), 1000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [params, copy.invalidSecret]);

  useEffect(() => {
    let active = true;
    if (!params.secret.trim()) {
      setQrDataUrl("");
      return;
    }
    const uri = buildOtpAuthUri(params);
    QRCode.toDataURL(uri, { width: 180, margin: 1 })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [params]);

  const handleImportUri = () => {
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

  return (
    <div className={s.shell}>
      <ToolHeader
        title={copy.title}
        toolSlug="totp-generator"
        icon={<ShieldAlert size={22} />}
      />

      <div className={s.grid}>
        <section className={s.card}>
          <div className={s.field}>
            <label className={s.label} htmlFor="totp-secret">
              {copy.base32Secret}
            </label>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                id="totp-secret"
                className={`${s.input} ${s.mono}`}
                value={params.secret}
                onChange={(e) => setParams((p) => ({ ...p, secret: e.target.value }))}
              />
              <ActionButton
                variant="secondary"
                onClick={() => {
                  setParams((p) => ({ ...p, secret: generateRandomBase32Secret(20) }));
                  trackToolUsed("totp-generator");
                }}
              >
                <RefreshCw size={14} />
                {copy.random}
              </ActionButton>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <div className={s.field}>
              <label className={s.label} htmlFor="totp-issuer">
                {copy.issuer}
              </label>
              <input
                id="totp-issuer"
                className={s.input}
                value={params.issuer}
                onChange={(e) => setParams((p) => ({ ...p, issuer: e.target.value }))}
              />
            </div>
            <div className={s.field}>
              <label className={s.label} htmlFor="totp-account">
                {copy.account}
              </label>
              <input
                id="totp-account"
                className={s.input}
                value={params.account}
                onChange={(e) => setParams((p) => ({ ...p, account: e.target.value }))}
              />
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
            <div className={s.field}>
              <label className={s.label}>{copy.algorithm}</label>
              <select
                className={s.select}
                value={params.algorithm}
                onChange={(e) =>
                  setParams((p) => ({
                    ...p,
                    algorithm: e.target.value as TotpParams["algorithm"],
                  }))
                }
              >
                <option value="SHA-1">SHA-1</option>
                <option value="SHA-256">SHA-256</option>
                <option value="SHA-512">SHA-512</option>
              </select>
            </div>
            <div className={s.field}>
              <label className={s.label}>{copy.digits}</label>
              <select
                className={s.select}
                value={params.digits}
                onChange={(e) =>
                  setParams((p) => ({ ...p, digits: Number(e.target.value) as 6 | 8 }))
                }
              >
                <option value={6}>{copy.digitsOption(6)}</option>
                <option value={8}>{copy.digitsOption(8)}</option>
              </select>
            </div>
            <div className={s.field}>
              <label className={s.label}>{copy.periodSec}</label>
              <input
                type="number"
                min={10}
                max={120}
                className={`${s.input} ${s.mono}`}
                value={params.period}
                onChange={(e) =>
                  setParams((p) => ({ ...p, period: Number(e.target.value) || 30 }))
                }
              />
            </div>
          </div>

          <div className={s.field}>
            <label className={s.label} htmlFor="otpauth-import">
              {copy.importUri}
            </label>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                id="otpauth-import"
                className={`${s.input} ${s.mono}`}
                placeholder="otpauth://totp/Example:alice@google.com?secret=..."
                value={uriInput}
                onChange={(e) => setUriInput(e.target.value)}
              />
              <ActionButton variant="secondary" onClick={handleImportUri}>
                {copy.importBtn}
              </ActionButton>
            </div>
          </div>
        </section>

        <section className={s.card} style={{ justifyContent: "space-between" }}>
          <div className={s.codeDisplay}>
            <span style={{ fontSize: "0.78rem", fontWeight: 800, textTransform: "uppercase" }}>
              {copy.currentCode(remaining)}
            </span>
            <div className={s.codeDigits}>
              {code.length === 6 ? `${code.slice(0, 3)} ${code.slice(3)}` : code}
            </div>
            <div className={s.progressTrack}>
              <div
                className={s.progressFill}
                style={{ width: `${Math.round((remaining / params.period) * 100)}%` }}
              />
            </div>
            <ActionButton
              variant="secondary"
              disabled={Boolean(error)}
              onClick={async () => {
                await navigator.clipboard.writeText(code);
                trackToolUsed("totp-generator");
                showSnackbar(copy.codeCopied, "success");
              }}
            >
              <Copy size={14} /> {copy.copyCode}
            </ActionButton>
          </div>

          {error && <p style={{ color: "var(--error)", fontSize: "0.82rem", margin: 0 }}>{error}</p>}

          {qrDataUrl && (
            <div className={s.qrBox}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qrDataUrl} alt={copy.qrAlt} width={180} height={180} />
            </div>
          )}
        </section>
      </div>

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
