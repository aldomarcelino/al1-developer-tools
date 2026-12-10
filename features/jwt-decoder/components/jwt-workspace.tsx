"use client";

import { trackToolUsed } from "@/lib/browser/analytics";

import styles from "../styles.module.css";

import { useNotice } from "@/hooks/use-notice";
import { ActionButton } from "@/components/ui/action-button";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  FileKey,
  Info,
  Lock,
  ShieldCheck,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import { parseJwt, sampleTokens } from "@/features/jwt-decoder/lib/jwt";
import { ToolHeader } from "@/components/cummon/tool-header";
import { useI18n } from "@/lib/i18n/context";

const copyByLocale = {
  en: {
    initialNotice: "Paste your JWT to inspect.",
    copiedNotice: (type: string) => `Copied ${type} to clipboard.`,
    copyError: "Failed to copy to clipboard.",
    fileTooLarge: "Please choose a file smaller than 2 MB.",
    loadedFile: (name: string) => `Loaded "${name}".`,
    readError: "Could not read token file.",
    copyAllTitle: "Copy all decoded JSON",
    copied: "Copied!",
    copyAll: "Copy All JSON",
    clearTitle: "Clear token input",
    clear: "Clear",
    clearedNotice: "Cleared token.",
    encodedHeader: "Encoded Token (Paste Header.Payload.Signature)",
    uploadTitle: "Upload token from file",
    copiedRaw: "Copied raw token",
    copyRaw: "Copy raw token",
    placeholder: "Paste your JWT token here (e.g. eyJhbGciOi...)...",
    tokenAria: "JWT token string",
    headerPartTitle: "Header (Algorithm & Type)",
    payloadPartTitle: "Payload (Claims & Data)",
    signaturePartTitle: "Signature",
    invalidJwt: "Invalid JWT Token",
    expired: "Token is Expired",
    active: "Token is Active",
    algorithm: "Algorithm",
    type: "Type",
    expiration: "Expiration",
    issuedAt: "Issued at",
    headerCard: "Header (Algorithm & Type)",
    copyHeader: "Copy header JSON",
    payloadCard: "Payload (Data & Claims)",
    copyPayload: "Copy payload JSON",
    claimCol: "Claim",
    valueCol: "Value",
    descCol: "Description",
    docsTitle: "Understanding JSON Web Tokens",
    docsDesc:
      "JSON Web Tokens are an open, industry-standard (RFC 7519) method for representing claims securely between two parties. Tokens are divided into three parts separated by dots:",
    headerLabel: "Header:",
    headerDesc: "Contains token type and signing algorithm (e.g. HS256, RS256).",
    payloadLabel: "Payload:",
    payloadDesc: "Contains claims (user IDs, roles, expiration timestamps).",
    sigLabel: "Signature:",
    sigDesc:
      "Verifies that the sender of the JWT is who it says it is and ensures content hasn't changed.",
    privacyTitle: "100% Client-Side Privacy",
    privacyDesc:
      "JWTs often contain sensitive authorization scopes and user IDs. Our decoder operates completely inside your browser. No tokens are sent over the network.",
    encodingTitle: "Base64Url Encoding vs Encryption",
    encodingDesc:
      "JWTs are digitally signed and Base64Url encoded, but NOT encrypted by default (unless using JWE). Never store unencrypted secrets or passwords in the payload.",
  },
  id: {
    initialNotice: "Tempel JWT Anda untuk diperiksa.",
    copiedNotice: (type: string) => `Berhasil menyalin ${type} ke clipboard.`,
    copyError: "Gagal menyalin ke clipboard.",
    fileTooLarge: "Pilih file yang lebih kecil dari 2 MB.",
    loadedFile: (name: string) => `Berhasil memuat "${name}".`,
    readError: "Tidak dapat membaca file token.",
    copyAllTitle: "Salin semua JSON hasil decode",
    copied: "Tersalin!",
    copyAll: "Salin Semua JSON",
    clearTitle: "Bersihkan input token",
    clear: "Bersihkan",
    clearedNotice: "Token dibersihkan.",
    encodedHeader: "Token Terenkode (Tempel Header.Payload.Signature)",
    uploadTitle: "Unggah token dari file",
    copiedRaw: "Token mentah tersalin",
    copyRaw: "Salin token mentah",
    placeholder: "Tempel token JWT Anda di sini (mis. eyJhbGciOi...)...",
    tokenAria: "String token JWT",
    headerPartTitle: "Header (Algoritma & Tipe)",
    payloadPartTitle: "Payload (Klaim & Data)",
    signaturePartTitle: "Signature",
    invalidJwt: "Token JWT Tidak Valid",
    expired: "Token Kedaluwarsa",
    active: "Token Aktif",
    algorithm: "Algoritma",
    type: "Tipe",
    expiration: "Kedaluwarsa",
    issuedAt: "Diterbitkan pada",
    headerCard: "Header (Algoritma & Tipe)",
    copyHeader: "Salin JSON header",
    payloadCard: "Payload (Data & Klaim)",
    copyPayload: "Salin JSON payload",
    claimCol: "Klaim",
    valueCol: "Nilai",
    descCol: "Deskripsi",
    docsTitle: "Memahami JSON Web Token",
    docsDesc:
      "JSON Web Token adalah metode standar industri terbuka (RFC 7519) untuk merepresentasikan klaim secara aman antara dua pihak. Token dibagi menjadi tiga bagian yang dipisahkan oleh titik:",
    headerLabel: "Header:",
    headerDesc: "Berisi tipe token dan algoritma penandatanganan (mis. HS256, RS256).",
    payloadLabel: "Payload:",
    payloadDesc: "Berisi klaim (ID pengguna, peran, stempel waktu kedaluwarsa).",
    sigLabel: "Signature:",
    sigDesc:
      "Memverifikasi pengirim JWT dan memastikan isi token tidak berubah di tengah jalan.",
    privacyTitle: "100% Privasi di Sisi Klien",
    privacyDesc:
      "JWT sering memuat cakupan otorisasi dan ID pengguna yang sensitif. Decoder ini berjalan sepenuhnya di browser Anda tanpa mengirim token ke jaringan.",
    encodingTitle: "Encoding Base64Url vs Enkripsi",
    encodingDesc:
      "JWT ditandatangani secara digital dan di-encode dengan Base64Url, namun TIDAK terenkripsi secara bawaan (kecuali memakai JWE). Jangan simpan rahasia atau kata sandi tanpa enkripsi di payload.",
  },
} as const;

export function JwtWorkspace() {
  const { locale } = useI18n();
  const c = copyByLocale[locale];
  const [token, setToken] = useState(sampleTokens.valid);
  const [copiedPayload, setCopiedPayload] = useState(false);
  const [copiedHeader, setCopiedHeader] = useState(false);
  const [copiedAll, setCopiedAll] = useState(false);
  const [copiedToken, setCopiedToken] = useState(false);
  const [notice, setNoticeWithTimeout] = useNotice(c.initialNotice);

  const uploadRef = useRef<HTMLInputElement>(null);

  // Parse token reactively
  const decoded = useMemo(() => parseJwt(token), [token]);
  useEffect(() => {
    if (token !== sampleTokens.valid && decoded.isValidFormat)
      trackToolUsed("jwt-decoder");
  }, [token, decoded.isValidFormat]);

  const handleCopy = async (
    text: string,
    type: "payload" | "header" | "all" | "token"
  ) => {
    try {
      await navigator.clipboard.writeText(text);
      if (type !== "token") trackToolUsed("jwt-decoder");
      if (type === "payload") {
        setCopiedPayload(true);
        setTimeout(() => setCopiedPayload(false), 2000);
      } else if (type === "header") {
        setCopiedHeader(true);
        setTimeout(() => setCopiedHeader(false), 2000);
      } else if (type === "token") {
        setCopiedToken(true);
        setTimeout(() => setCopiedToken(false), 2000);
      } else {
        setCopiedAll(true);
        setTimeout(() => setCopiedAll(false), 2000);
      }
      setNoticeWithTimeout(c.copiedNotice(type));
    } catch {
      setNoticeWithTimeout(c.copyError);
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setNoticeWithTimeout(c.fileTooLarge);
      if (uploadRef.current) uploadRef.current.value = "";
      return;
    }
    try {
      const text = await file.text();
      setToken(text.trim());
      setNoticeWithTimeout(c.loadedFile(file.name));
    } catch {
      setNoticeWithTimeout(c.readError);
    } finally {
      if (uploadRef.current) uploadRef.current.value = "";
    }
  };

  return (
    <div className={`workspace-page page-width ${styles.scope}`}>
      <input
        ref={uploadRef}
        type="file"
        style={{ display: "none" }}
        onChange={handleUpload}
      />

      {/* Reusable Tool Header (Breadcrumb & Heading) */}
      <ToolHeader toolSlug="jwt-decoder" title="JWT Decoder" icon={<FileKey size={24} />} />

      {/* Top Toolbar */}
      <div className="workspace-toolbar">
        <div className="toolbar-group">
          <ActionButton
            variant="primary"
            success={copiedAll}
            disabled={!decoded.isValidFormat}
            onClick={() =>
              handleCopy(
                JSON.stringify(
                  { header: decoded.header, payload: decoded.payload },
                  null,
                  2
                ),
                "all"
              )
            }
            title={c.copyAllTitle}
          >
            {copiedAll ? <Check size={14} /> : <Copy size={14} />}
            {copiedAll ? c.copied : c.copyAll}
          </ActionButton>
          <ActionButton
            variant="danger"
            onClick={() => {
              setToken("");
              setNoticeWithTimeout(c.clearedNotice);
            }}
            title={c.clearTitle}
          >
            <Trash2 size={14} />
            {c.clear}
          </ActionButton>
        </div>
      </div>

      {/* Encoded Token Input Section */}
      <div
        className="editor-layout"
        style={{ gridTemplateColumns: "1fr", height: "auto" }}
      >
        <section className="editor-pane mobile-active">
          <div className="editor-header">
            <span>
              <span className={`pane-dot ${decoded.isValidFormat ? "green" : ""}`} />
              {c.encodedHeader}
            </span>
            <div className="editor-actions">
              <ActionButton
                variant="ghost"
                size="sm"
                iconOnly
                onClick={() => uploadRef.current?.click()}
                title={c.uploadTitle}
              >
                <Upload size={14} />
              </ActionButton>
              <ActionButton
                variant="ghost"
                size="sm"
                iconOnly
                success={copiedToken}
                onClick={() => handleCopy(token, "token")}
                disabled={!token}
                title={copiedToken ? c.copiedRaw : c.copyRaw}
                aria-label={copiedToken ? c.copiedRaw : c.copyRaw}
              >
                {copiedToken ? <Check size={14} /> : <Copy size={14} />}
              </ActionButton>
            </div>
          </div>
          <div className="editor-body" style={{ height: "130px" }}>
            <textarea
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder={c.placeholder}
              spellCheck={false}
              aria-label={c.tokenAria}
            />
          </div>

          {/* Color-coded Token Preview */}
          {decoded.isValidFormat && (
            <div className="jwt-token-display">
              <span className="jwt-part-header" title={c.headerPartTitle}>
                {decoded.rawHeader}
              </span>
              <span className="jwt-part-dot">.</span>
              <span className="jwt-part-payload" title={c.payloadPartTitle}>
                {decoded.rawPayload}
              </span>
              <span className="jwt-part-dot">.</span>
              <span className="jwt-part-signature" title={c.signaturePartTitle}>
                {decoded.rawSignature}
              </span>
            </div>
          )}
        </section>
      </div>

      {/* Error Card */}
      {decoded.error && token.trim() !== "" && (
        <div className="feedback-card error" style={{ marginTop: "16px" }}>
          <div className="error-banner-main">
            <span className="error-icon-chip">
              <AlertCircle size={16} />
            </span>
            <div className="error-banner-text">
              <div className="error-banner-header">
                <strong>{c.invalidJwt}</strong>
              </div>
              <p className="error-tip-text">{decoded.error}</p>
            </div>
          </div>
        </div>
      )}

      {/* Expiry & Validity Status Banner */}
      {decoded.isValidFormat && (
        <div className={`jwt-status-banner ${decoded.isExpired ? "expired" : "valid"}`}>
          <div className="jwt-status-content">
            {decoded.isExpired ? (
              <XCircle size={22} className="error-icon" />
            ) : (
              <CheckCircle2 size={22} className="success-icon" />
            )}
            <div>
              <div className="jwt-status-title">
                <span>{decoded.isExpired ? c.expired : c.active}</span>
                <span
                  className="diff-pill"
                  style={{ fontSize: "11px", padding: "2px 8px" }}
                >
                  {c.algorithm}: {decoded.algorithm}
                </span>
                <span
                  className="diff-pill"
                  style={{ fontSize: "11px", padding: "2px 8px" }}
                >
                  {c.type}: {decoded.tokenType}
                </span>
              </div>
              {decoded.expiresFormatted && (
                <div className="jwt-status-desc">
                  {c.expiration}: {decoded.expiresFormatted} ({decoded.expiresRelative})
                </div>
              )}
            </div>
          </div>

          {decoded.issuedFormatted && (
            <div
              style={{
                fontSize: "12px",
                color: "var(--muted)",
                textAlign: "right",
              }}
            >
              {c.issuedAt}: {decoded.issuedFormatted}
            </div>
          )}
        </div>
      )}

      {/* Decoded Cards Grid */}
      {decoded.isValidFormat && (
        <div className="jwt-decoded-grid">
          {/* Header Card */}
          <div className="jwt-card">
            <div className="jwt-card-header header-card">
              <span style={{ color: "var(--error)" }}>{c.headerCard}</span>
              <ActionButton
                variant="ghost"
                size="sm"
                iconOnly
                success={copiedHeader}
                onClick={() => handleCopy(decoded.headerJson, "header")}
                title={c.copyHeader}
              >
                {copiedHeader ? <Check size={14} /> : <Copy size={14} />}
              </ActionButton>
            </div>
            <div className="jwt-card-body">
              <pre className="jwt-json-pre">{decoded.headerJson}</pre>
            </div>
          </div>

          {/* Payload Card */}
          <div className="jwt-card">
            <div className="jwt-card-header payload-card">
              <span style={{ color: "var(--palette-lilac)" }}>{c.payloadCard}</span>
              <ActionButton
                variant="ghost"
                size="sm"
                iconOnly
                success={copiedPayload}
                onClick={() => handleCopy(decoded.payloadJson, "payload")}
                title={c.copyPayload}
              >
                {copiedPayload ? <Check size={14} /> : <Copy size={14} />}
              </ActionButton>
            </div>
            <div className="jwt-card-body">
              <pre className="jwt-json-pre">{decoded.payloadJson}</pre>

              {/* Claims Explanation Table */}
              <table className="jwt-claims-table">
                <thead>
                  <tr>
                    <th>{c.claimCol}</th>
                    <th>{c.valueCol}</th>
                    <th>{c.descCol}</th>
                  </tr>
                </thead>
                <tbody>
                  {decoded.claims.map((claim) => (
                    <tr key={claim.key}>
                      <td className="jwt-claim-key">{claim.key}</td>
                      <td className="jwt-claim-val">
                        {claim.isDate ? (
                          <>
                            <div>{String(claim.value)}</div>
                            <small style={{ color: "var(--muted)" }}>
                              {claim.dateString} ({claim.relativeTime})
                            </small>
                          </>
                        ) : typeof claim.value === "object" ? (
                          JSON.stringify(claim.value)
                        ) : (
                          String(claim.value)
                        )}
                      </td>
                      <td className="jwt-claim-desc">{claim.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Feedback banner */}
      {notice && (
        <div role="status" className="feedback success" style={{ marginTop: "18px" }}>
          <Info size={15} />
          <span>{notice}</span>
        </div>
      )}

      {/* Documentation Section */}
      <section className="workspace-docs">
        <div>
          <h2>{c.docsTitle}</h2>
          <p>{c.docsDesc}</p>
          <ul
            style={{
              paddingLeft: "20px",
              marginTop: "12px",
              fontSize: "13px",
              lineHeight: "1.8",
              color: "var(--muted)",
            }}
          >
            <li>
              <strong style={{ color: "var(--error)" }}>{c.headerLabel}</strong> {c.headerDesc}
            </li>
            <li>
              <strong style={{ color: "var(--palette-lilac)" }}>{c.payloadLabel}</strong> {c.payloadDesc}
            </li>
            <li>
              <strong style={{ color: "var(--palette-lilac)" }}>{c.sigLabel}</strong> {c.sigDesc}
            </li>
          </ul>
        </div>

        <div className="docs-details">
          <p>
            <ShieldCheck size={18} />
            <span>
              <strong>{c.privacyTitle}</strong>
              {c.privacyDesc}
            </span>
          </p>
          <p>
            <Lock size={18} />
            <span>
              <strong>{c.encodingTitle}</strong>
              {c.encodingDesc}
            </span>
          </p>
        </div>
      </section>
    </div>
  );
}
