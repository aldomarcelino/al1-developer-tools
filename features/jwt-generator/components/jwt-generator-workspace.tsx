"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Braces,
  Check,
  Copy,
  Download,
  FileSignature,
  KeyRound,
  RefreshCw,
  RotateCcw,
  Shuffle,
} from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { CustomSelect, type SelectOption } from "@/components/ui/custom-select";
import { SegmentedTabs, type TabOption } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { TextAreaField, TextField } from "@/components/ui/text-field";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { useI18n } from "@/lib/i18n/context";
import {
  generateAsymmetricPemPair,
  signJwtToken,
  type JwtAlgorithm,
} from "../lib/jwt-sign";
import s from "../styles.module.css";

const ALGORITHMS: readonly TabOption<JwtAlgorithm>[] = [
  { value: "HS256", label: "HS256" },
  { value: "HS384", label: "HS384" },
  { value: "HS512", label: "HS512" },
  { value: "RS256", label: "RS256" },
  { value: "ES256", label: "ES256" },
];

type TtlPreset = "15m" | "1h" | "24h" | "7d" | "none";

const TTL_SECONDS: Record<Exclude<TtlPreset, "none">, number> = {
  "15m": 15 * 60,
  "1h": 60 * 60,
  "24h": 24 * 60 * 60,
  "7d": 7 * 24 * 60 * 60,
};

const DEFAULT_HMAC_SECRET = "ramupod-local-dev-secret";

function createDefaultHeader(alg: JwtAlgorithm): string {
  return JSON.stringify({ alg, typ: "JWT" }, null, 2);
}

function createDefaultPayload(ttl: TtlPreset = "1h"): string {
  const now = Math.floor(Date.now() / 1000);
  const base: Record<string, unknown> = {
    sub: "user_123",
    name: "Aldo",
    role: "admin",
    iat: now,
  };
  if (ttl !== "none") {
    base.exp = now + TTL_SECONDS[ttl];
  }
  return JSON.stringify(base, null, 2);
}

function createRandomSecret(): string {
  const bytes = new Uint8Array(24);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function JwtGeneratorWorkspace() {
  const { t } = useI18n();
  const copy = t.jwtGenerator;

  const [algorithm, setAlgorithm] = useState<JwtAlgorithm>("HS256");
  const [ttl, setTtl] = useState<TtlPreset>("1h");
  const [headerJson, setHeaderJson] = useState(() => createDefaultHeader("HS256"));
  const [payloadJson, setPayloadJson] = useState(() => createDefaultPayload("1h"));
  const [hmacSecret, setHmacSecret] = useState(DEFAULT_HMAC_SECRET);
  const [privatePem, setPrivatePem] = useState("");
  const [publicPem, setPublicPem] = useState("");
  const [token, setToken] = useState("");
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [copiedToken, setCopiedToken] = useState(false);
  const [copiedHeader, setCopiedHeader] = useState(false);
  const [copiedPayload, setCopiedPayload] = useState(false);
  const [copiedPubKey, setCopiedPubKey] = useState(false);

  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const ttlOptions: SelectOption[] = useMemo(
    () => [
      { value: "15m", label: copy.ttl15m },
      { value: "1h", label: copy.ttl1h },
      { value: "24h", label: copy.ttl24h },
      { value: "7d", label: copy.ttl7d },
      { value: "none", label: copy.ttlNone },
    ],
    [copy]
  );

  const isHmac = algorithm.startsWith("HS");
  const needsAsymmetricKey = !isHmac && !privatePem.trim();

  // Auto-sign whenever inputs change so the user always sees a live preview.
  useEffect(() => {
    if (needsAsymmetricKey) {
      setToken("");
      setInlineError(null);
      return;
    }

    let cancelled = false;
    const run = async () => {
      try {
        const signed = await signJwtToken({
          algorithm,
          headerJson,
          payloadJson,
          hmacSecret,
          privateKeyPem: privatePem,
        });
        if (!cancelled) {
          setToken(signed);
          setInlineError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setToken("");
          setInlineError(err instanceof Error ? err.message : copy.signFailed);
        }
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [
    algorithm,
    headerJson,
    payloadJson,
    hmacSecret,
    privatePem,
    needsAsymmetricKey,
    copy.signFailed,
  ]);

  const handleSelectAlg = (alg: JwtAlgorithm) => {
    setAlgorithm(alg);
    try {
      const parsed = JSON.parse(headerJson) as Record<string, unknown>;
      parsed.alg = alg;
      setHeaderJson(JSON.stringify(parsed, null, 2));
    } catch {
      setHeaderJson(createDefaultHeader(alg));
    }
  };

  const handleSelectTtl = (nextTtl: string) => {
    const preset = nextTtl as TtlPreset;
    setTtl(preset);
    try {
      const parsed = JSON.parse(payloadJson) as Record<string, unknown>;
      const now = Math.floor(Date.now() / 1000);
      parsed.iat = now;
      if (preset === "none") {
        delete parsed.exp;
      } else {
        parsed.exp = now + TTL_SECONDS[preset];
      }
      setPayloadJson(JSON.stringify(parsed, null, 2));
    } catch {
      // Leave invalid JSON untouched so user can fix it.
    }
  };

  const handleGenerateKeypair = async () => {
    if (algorithm !== "RS256" && algorithm !== "ES256") return;
    setBusy(true);
    try {
      const pair = await generateAsymmetricPemPair(algorithm);
      setPrivatePem(pair.privatePem);
      setPublicPem(pair.publicPem);
      showSnackbar(copy.keypairGenerated.replace("{alg}", algorithm), "success");
    } catch (err) {
      showSnackbar(err instanceof Error ? err.message : copy.keyGenFailed, "error");
    } finally {
      setBusy(false);
    }
  };

  const handleSign = async () => {
    setBusy(true);
    try {
      const signed = await signJwtToken({
        algorithm,
        headerJson,
        payloadJson,
        hmacSecret,
        privateKeyPem: privatePem,
      });
      setToken(signed);
      setInlineError(null);
      trackToolUsed("jwt-generator");
      showSnackbar(copy.jwtSigned, "success");
    } catch (err) {
      const message = err instanceof Error ? err.message : copy.signFailed;
      setInlineError(message);
      showSnackbar(message, "error");
    } finally {
      setBusy(false);
    }
  };

  const copyText = useCallback(
    async (text: string, notice: string, setFlag: (val: boolean) => void) => {
      try {
        await navigator.clipboard.writeText(text);
        setFlag(true);
        setTimeout(() => setFlag(false), 1800);
        showSnackbar(notice, "success");
      } catch {
        showSnackbar(copy.signFailed, "error");
      }
    },
    [copy.signFailed, showSnackbar]
  );

  const handleFormatField = (raw: string, setter: (next: string) => void) => {
    try {
      const parsed = JSON.parse(raw);
      setter(JSON.stringify(parsed, null, 2));
      showSnackbar(copy.jsonFormatted, "success");
    } catch {
      showSnackbar(copy.invalidJson, "error");
    }
  };

  const handleDownloadToken = () => {
    if (!token) return;
    const blob = new Blob([token], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `token-${algorithm.toLowerCase()}.jwt`;
    link.click();
    URL.revokeObjectURL(url);
    showSnackbar(copy.tokenDownloaded, "success");
  };

  const handleReset = () => {
    setAlgorithm("HS256");
    setTtl("1h");
    setHeaderJson(createDefaultHeader("HS256"));
    setPayloadJson(createDefaultPayload("1h"));
    setHmacSecret(DEFAULT_HMAC_SECRET);
    setPrivatePem("");
    setPublicPem("");
    setInlineError(null);
    showSnackbar(copy.resetNotice, "info");
  };

  const tokenParts = useMemo(() => (token ? token.split(".") : []), [token]);
  const tokenBytes = useMemo(() => new TextEncoder().encode(token).length, [token]);

  return (
    <div className={`workspace-page page-width ${s.scope}`}>
      <ToolHeader
        title={copy.title}
        toolSlug="jwt-generator"
        icon={<FileSignature size={24} />}
      />

      <div className={s.topBar}>
        <div className={s.topBarGroup}>
          <SegmentedTabs
            value={algorithm}
            onChange={handleSelectAlg}
            options={ALGORITHMS}
            size="sm"
            ariaLabel={copy.signingAlgorithm}
          />
          <CustomSelect
            value={ttl}
            onChange={handleSelectTtl}
            options={ttlOptions}
            label={copy.ttlLabel}
            ariaLabel={copy.ttlLabel}
            variant="basic"
            layout="inline"
          />
        </div>

        <div className={s.topBarGroup}>
          <ActionButton
            variant="primary"
            loading={busy}
            onClick={() => void handleSign()}
          >
            <KeyRound size={14} />
            {copy.signJwt}
          </ActionButton>
          <ActionButton
            variant="secondary"
            success={copiedToken}
            disabled={!token}
            onClick={() => void copyText(token, copy.jwtCopied, setCopiedToken)}
          >
            {copiedToken ? <Check size={14} /> : <Copy size={14} />}
            {copy.copyToken}
          </ActionButton>
          <ActionButton variant="danger" onClick={handleReset}>
            <RotateCcw size={14} />
            {copy.reset}
          </ActionButton>
        </div>
      </div>

      <div className={s.mainSplit}>
        {/* Left Column: Header, Payload, Signing Credentials */}
        <div className={s.editorCol}>
          <section className={s.card}>
            <div className={s.cardHeader}>
              <span className={s.cardTitleGroup}>
                <span className={`${s.partDot} ${s.partDotHeader}`} aria-hidden="true" />
                {copy.headerJson}
              </span>
              <div className={s.cardActions}>
                <ActionButton
                  variant="ghost"
                  size="sm"
                  iconOnly
                  onClick={() => handleFormatField(headerJson, setHeaderJson)}
                  title={copy.formatJson}
                  aria-label={copy.formatJson}
                >
                  <Braces size={14} />
                </ActionButton>
                <ActionButton
                  variant="ghost"
                  size="sm"
                  iconOnly
                  success={copiedHeader}
                  disabled={!headerJson.trim()}
                  onClick={() =>
                    void copyText(headerJson, copy.copiedNotice, setCopiedHeader)
                  }
                  title={copy.copyHeader}
                  aria-label={copy.copyHeader}
                >
                  {copiedHeader ? <Check size={14} /> : <Copy size={14} />}
                </ActionButton>
              </div>
            </div>
            <div className={s.cardBody}>
              <TextAreaField
                variant="basic"
                mono
                aria-label={copy.headerJson}
                className={s.headerTextarea}
                value={headerJson}
                onChange={(e) => setHeaderJson(e.target.value)}
                spellCheck={false}
              />
            </div>
          </section>

          <section className={`${s.card} ${s.payloadCard}`}>
            <div className={s.cardHeader}>
              <span className={s.cardTitleGroup}>
                <span className={`${s.partDot} ${s.partDotPayload}`} aria-hidden="true" />
                {copy.payloadJson}
              </span>
              <div className={s.cardActions}>
                <ActionButton
                  variant="ghost"
                  size="sm"
                  iconOnly
                  onClick={() => handleFormatField(payloadJson, setPayloadJson)}
                  title={copy.formatJson}
                  aria-label={copy.formatJson}
                >
                  <Braces size={14} />
                </ActionButton>
                <ActionButton
                  variant="ghost"
                  size="sm"
                  iconOnly
                  success={copiedPayload}
                  disabled={!payloadJson.trim()}
                  onClick={() =>
                    void copyText(payloadJson, copy.copiedNotice, setCopiedPayload)
                  }
                  title={copy.copyPayload}
                  aria-label={copy.copyPayload}
                >
                  {copiedPayload ? <Check size={14} /> : <Copy size={14} />}
                </ActionButton>
              </div>
            </div>
            <div className={s.cardBody}>
              <TextAreaField
                variant="basic"
                mono
                aria-label={copy.payloadJson}
                fieldClassName={s.payloadField}
                className={s.payloadTextarea}
                value={payloadJson}
                onChange={(e) => setPayloadJson(e.target.value)}
                spellCheck={false}
              />
            </div>
          </section>

          <section className={s.card}>
            <div className={s.cardHeader}>
              <span className={s.cardTitleGroup}>
                <span className={`${s.partDot} ${s.partDotKey}`} aria-hidden="true" />
                {copy.signingKey}
              </span>
              {!isHmac && (
                <ActionButton
                  variant="secondary"
                  size="sm"
                  loading={busy}
                  onClick={() => void handleGenerateKeypair()}
                >
                  <RefreshCw size={13} />
                  {copy.generatePair.replace("{alg}", algorithm)}
                </ActionButton>
              )}
            </div>
            <div className={s.cardBody}>
              {isHmac ? (
                <div className={s.secretRow}>
                  <TextField
                    variant="basic"
                    mono
                    id="jwt-hmac-secret"
                    label={copy.hmacSecret}
                    fieldClassName={s.secretField}
                    value={hmacSecret}
                    onChange={(e) => setHmacSecret(e.target.value)}
                    spellCheck={false}
                  />
                  <ActionButton
                    variant="secondary"
                    onClick={() => {
                      setHmacSecret(createRandomSecret());
                      showSnackbar(copy.secretGenerated, "success");
                    }}
                  >
                    <Shuffle size={14} />
                    {copy.randomSecret}
                  </ActionButton>
                </div>
              ) : (
                <div className={s.keyPairGrid}>
                  <TextAreaField
                    variant="basic"
                    mono
                    label={copy.privateKeyPem}
                    className={s.pemTextarea}
                    placeholder="-----BEGIN PRIVATE KEY-----..."
                    value={privatePem}
                    onChange={(e) => setPrivatePem(e.target.value)}
                    spellCheck={false}
                  />
                  <div className={s.fieldWrap}>
                    <div className={s.keyLabelRow}>
                      <span className={s.fieldLabel}>{copy.publicKeyPem}</span>
                      <ActionButton
                        variant="ghost"
                        size="sm"
                        iconOnly
                        success={copiedPubKey}
                        disabled={!publicPem.trim()}
                        onClick={() =>
                          void copyText(publicPem, copy.publicKeyCopied, setCopiedPubKey)
                        }
                        title={copy.copyPublicKey}
                        aria-label={copy.copyPublicKey}
                      >
                        {copiedPubKey ? <Check size={14} /> : <Copy size={14} />}
                      </ActionButton>
                    </div>
                    <TextAreaField
                      variant="basic"
                      mono
                      aria-label={copy.publicKeyPem}
                      className={s.pemTextarea}
                      readOnly
                      value={publicPem}
                      placeholder={copy.publicKeyPlaceholder}
                      spellCheck={false}
                    />
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Right Column: Signed JWT Preview & Token Metrics */}
        <div className={s.outputCol}>
          <section className={`${s.card} ${s.outputCard}`}>
            <div className={s.cardHeader}>
              <span className={s.cardTitleGroup}>
                <span
                  className={`${s.partDot} ${token ? s.partDotOutput : s.partDotMuted}`}
                  aria-hidden="true"
                />
                {copy.signedOutput}
              </span>
              <div className={s.cardActions}>
                <ActionButton
                  variant="ghost"
                  size="sm"
                  iconOnly
                  disabled={!token}
                  onClick={handleDownloadToken}
                  title={copy.downloadToken}
                  aria-label={copy.downloadToken}
                >
                  <Download size={14} />
                </ActionButton>
                <ActionButton
                  variant="ghost"
                  size="sm"
                  iconOnly
                  success={copiedToken}
                  disabled={!token}
                  onClick={() => void copyText(token, copy.jwtCopied, setCopiedToken)}
                  title={copy.copyToken}
                  aria-label={copy.copyToken}
                >
                  {copiedToken ? <Check size={14} /> : <Copy size={14} />}
                </ActionButton>
              </div>
            </div>

            <div className={s.cardBody}>
              <div className={s.legendRow}>
                <span className={s.legendItem}>
                  <span
                    className={`${s.legendDot} ${s.legendDotHeader}`}
                    aria-hidden="true"
                  />
                  {copy.segmentLegendHeader}
                </span>
                <span className={s.legendItem}>
                  <span
                    className={`${s.legendDot} ${s.legendDotPayload}`}
                    aria-hidden="true"
                  />
                  {copy.segmentLegendPayload}
                </span>
                <span className={s.legendItem}>
                  <span
                    className={`${s.legendDot} ${s.legendDotSignature}`}
                    aria-hidden="true"
                  />
                  {copy.segmentLegendSignature}
                </span>
              </div>

              <div className={s.tokenBox} aria-live="polite">
                {tokenParts.length === 3 ? (
                  <>
                    <span className={s.partHeader}>{tokenParts[0]}</span>
                    {"."}
                    <span className={s.partPayload}>{tokenParts[1]}</span>
                    {"."}
                    <span className={s.partSignature}>{tokenParts[2]}</span>
                  </>
                ) : token ? (
                  token
                ) : (
                  <div className={s.tokenEmpty}>
                    <span>
                      {needsAsymmetricKey
                        ? copy.statusNeedKey.replace("{alg}", algorithm)
                        : (inlineError ?? copy.signFailed)}
                    </span>
                    {needsAsymmetricKey && (
                      <ActionButton
                        variant="primary"
                        size="sm"
                        loading={busy}
                        onClick={() => void handleGenerateKeypair()}
                      >
                        <RefreshCw size={13} />
                        {copy.generatePair.replace("{alg}", algorithm)}
                      </ActionButton>
                    )}
                  </div>
                )}
              </div>

              <div className={s.statsGrid}>
                <div className={s.statCard}>
                  <span className={s.statLabel}>{copy.statAlgorithm}</span>
                  <span className={s.statValue}>{algorithm}</span>
                </div>
                <div className={s.statCard}>
                  <span className={s.statLabel}>{copy.statSize}</span>
                  <span className={s.statValue}>
                    {token ? copy.bytesUnit.replace("{count}", String(tokenBytes)) : "-"}
                  </span>
                </div>
                <div className={s.statCard}>
                  <span className={s.statLabel}>{copy.statSegments}</span>
                  <span className={s.statValue}>
                    {tokenParts.length === 3 ? "3 (JWS)" : "-"}
                  </span>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Inline Status / Validation Alert below the two-column editor area */}
      <div className={s.statusAlert}>
        {inlineError ? (
          <Alert variant="error" title={copy.statusErrorTitle}>
            {inlineError}
          </Alert>
        ) : needsAsymmetricKey ? (
          <Alert variant="info">{copy.statusNeedKey.replace("{alg}", algorithm)}</Alert>
        ) : (
          <Alert variant="success">{copy.statusReady}</Alert>
        )}
      </div>

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
