"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  FileKey,
  Lock,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { CodePreview } from "@/components/ui/code-preview";
import { Snackbar } from "@/components/ui/snackbar";
import {
  generateSampleJwt,
  parseJwt,
  sampleTokens,
} from "@/features/jwt-decoder/lib/jwt";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { useI18n } from "@/lib/i18n/context";
import styles from "../styles.module.css";

export function JwtWorkspace() {
  const { t } = useI18n();
  const c = t.jwtDecoder;
  const [token, setToken] = useState(sampleTokens.valid);
  const [copiedPayload, setCopiedPayload] = useState(false);
  const [copiedHeader, setCopiedHeader] = useState(false);
  const [copiedAll, setCopiedAll] = useState(false);
  const [copiedToken, setCopiedToken] = useState(false);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const uploadRef = useRef<HTMLInputElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);

  const decoded = useMemo(() => parseJwt(token), [token]);
  useEffect(() => {
    if (token !== sampleTokens.valid && decoded.isValidFormat) {
      trackToolUsed("jwt-decoder");
    }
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
      showSnackbar(c.copiedNotice.replace("{type}", type), "success");
    } catch {
      showSnackbar(c.copyError, "error");
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      showSnackbar(c.fileTooLarge, "error");
      if (uploadRef.current) uploadRef.current.value = "";
      return;
    }
    try {
      const text = await file.text();
      setToken(text.trim());
      showSnackbar(c.loadedFile.replace("{name}", file.name), "success");
    } catch {
      showSnackbar(c.readError, "error");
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

      <ToolHeader
        toolSlug="jwt-decoder"
        title="JWT Decoder"
        icon={<FileKey size={24} />}
      />

      <div className={styles.topBar}>
        <div className={styles.topBarGroup}>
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
            variant="secondary"
            onClick={() => {
              void generateSampleJwt().then((next) => setToken(next));
            }}
          >
            <RefreshCw size={14} />
            Generate example
          </ActionButton>
          <ActionButton
            variant="secondary"
            onClick={() => uploadRef.current?.click()}
            title={c.uploadTitle}
          >
            <Upload size={14} />
            {c.uploadTitle}
          </ActionButton>
        </div>
        <ActionButton
          variant="danger"
          disabled={!token}
          onClick={() => {
            setToken("");
            showSnackbar(c.clearedNotice, "info");
          }}
          title={c.clearTitle}
        >
          <Trash2 size={14} />
          {c.clear}
        </ActionButton>
      </div>

      {/* jwt.io style side-by-side split: Encoded (left) | Decoded (right) */}
      <div className={styles.mainSplit}>
        <section className={styles.encodedCard}>
          <div className="jwt-card-header">
            <span className={styles.cardTitleGroup}>
              <span className={`pane-dot ${decoded.isValidFormat ? "green" : ""}`} />
              {c.encodedHeader}
            </span>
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
          <div className={styles.encodedBody}>
            <div className={styles.tokenEditor}>
              <div ref={backdropRef} className={styles.tokenBackdrop} aria-hidden="true">
                {(() => {
                  const parts = token.split(".");
                  if (parts.length !== 3) return token;
                  return (
                    <>
                      <span className={styles.partHeader}>{parts[0]}</span>
                      {"."}
                      <span className={styles.partPayload}>{parts[1]}</span>
                      {"."}
                      <span className={styles.partSignature}>{parts[2]}</span>
                    </>
                  );
                })()}
                {"\n"}
              </div>
              <textarea
                aria-label={c.tokenAria}
                className={styles.tokenInput}
                value={token}
                onChange={(e) => setToken(e.target.value)}
                onScroll={(e) => {
                  if (backdropRef.current) {
                    backdropRef.current.scrollTop = e.currentTarget.scrollTop;
                  }
                }}
                placeholder={c.placeholder}
                spellCheck={false}
                autoComplete="off"
              />
            </div>
          </div>
        </section>

        <div className={styles.decodedCol}>
          {decoded.error && token.trim() !== "" && (
            <div className="feedback-card error">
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

          {decoded.isValidFormat && (
            <>
              <div
                className={`jwt-status-banner ${decoded.isExpired ? "expired" : "valid"}`}
              >
                <div className="jwt-status-content">
                  {decoded.isExpired ? (
                    <XCircle size={20} className="error-icon" />
                  ) : (
                    <CheckCircle2 size={20} className="success-icon" />
                  )}
                  <div>
                    <div className="jwt-status-title">
                      <span>{decoded.isExpired ? c.expired : c.active}</span>
                      <span className={styles.statusPill}>
                        {c.algorithm}: {decoded.algorithm}
                      </span>
                      <span className={styles.statusPill}>
                        {c.type}: {decoded.tokenType}
                      </span>
                    </div>
                    {decoded.expiresFormatted && (
                      <div className="jwt-status-desc">
                        {c.expiration}: {decoded.expiresFormatted} (
                        {decoded.expiresRelative})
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

              <div className={styles.decodedCards}>
                <div className="jwt-card">
                  <div className="jwt-card-header">
                    <span className={styles.cardTitleGroup}>
                      <span
                        className={`${styles.partDot} ${styles.partDotHeader}`}
                        aria-hidden="true"
                      />
                      {c.headerCard}
                    </span>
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
                    <CodePreview
                      language="json"
                      value={decoded.headerJson}
                      ariaLabel={c.headerCard}
                      className={styles.headerCodeBox}
                    />
                  </div>
                </div>

                <div className={`jwt-card ${styles.payloadCard}`}>
                  <div className="jwt-card-header">
                    <span className={styles.cardTitleGroup}>
                      <span
                        className={`${styles.partDot} ${styles.partDotPayload}`}
                        aria-hidden="true"
                      />
                      {c.payloadCard}
                    </span>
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
                    <CodePreview
                      language="json"
                      value={decoded.payloadJson}
                      ariaLabel={c.payloadCard}
                      className={styles.payloadCodeBox}
                    />

                    <div className={styles.claimsWrap}>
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
              </div>
            </>
          )}
        </div>
      </div>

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
              <strong style={{ color: "var(--accent-orange)" }}>{c.headerLabel}</strong>{" "}
              {c.headerDesc}
            </li>
            <li>
              <strong style={{ color: "var(--lilac-dark)" }}>{c.payloadLabel}</strong>{" "}
              {c.payloadDesc}
            </li>
            <li>
              <strong style={{ color: "var(--green-dark)" }}>{c.sigLabel}</strong>{" "}
              {c.sigDesc}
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

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
