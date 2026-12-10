"use client";

import React, { useState } from "react";
import { FileSignature, Copy, RefreshCw } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { useI18n } from "@/lib/i18n/context";
import {
  generateAsymmetricPemPair,
  signJwtToken,
  type JwtAlgorithm,
} from "../lib/jwt-sign";
import s from "../styles.module.css";

const copyByLocale = {
  en: {
    keypairGenerated: (alg: string) => `Generated ${alg} key pair locally.`,
    keyGenFailed: "Key generation failed.",
    jwtSigned: "JWT signed locally.",
    signFailed: "Failed to sign JWT.",
    title: "JWT Generator & Signer",
    signingAlgorithm: "Signing Algorithm",
    headerJson: "Header (JSON)",
    payloadJson: "Payload (JSON)",
    hmacSecret: "HMAC Secret",
    privateKeyPem: "Private Key (PKCS#8 PEM)",
    generatePair: (alg: string) => `Generate ${alg} Pair`,
    publicKeyPem: "Public Key (SPKI PEM, for verification)",
    publicKeyPlaceholder: "Click Generate Pair or paste your own private key...",
    signJwt: "Sign JWT",
    jwtCopied: "JWT copied.",
    copyToken: "Copy Token",
  },
  id: {
    keypairGenerated: (alg: string) => `Pasangan kunci ${alg} berhasil dibuat secara lokal.`,
    keyGenFailed: "Gagal membuat pasangan kunci.",
    jwtSigned: "JWT berhasil ditandatangani secara lokal.",
    signFailed: "Gagal menandatangani JWT.",
    title: "Generator & Penanda Tangan JWT",
    signingAlgorithm: "Algoritma Penandatanganan",
    headerJson: "Header (JSON)",
    payloadJson: "Payload (JSON)",
    hmacSecret: "HMAC Secret",
    privateKeyPem: "Private Key (PKCS#8 PEM)",
    generatePair: (alg: string) => `Buat Pasangan ${alg}`,
    publicKeyPem: "Public Key (SPKI PEM, untuk verifikasi)",
    publicKeyPlaceholder: "Klik Buat Pasangan atau tempel private key Anda...",
    signJwt: "Buat & Tandatangani JWT",
    jwtCopied: "Token JWT disalin.",
    copyToken: "Salin Token",
  },
} as const;

const ALGORITHMS: JwtAlgorithm[] = ["HS256", "HS384", "HS512", "RS256", "ES256"];

export function JwtGeneratorWorkspace() {
  const { locale } = useI18n();
  const copy = copyByLocale[locale];
  const [algorithm, setAlgorithm] = useState<JwtAlgorithm>("HS256");
  const [headerJson, setHeaderJson] = useState('{\n  "alg": "HS256",\n  "typ": "JWT"\n}');
  const [payloadJson, setPayloadJson] = useState(() => {
    const now = Math.floor(Date.now() / 1000);
    return JSON.stringify(
      { sub: "user_123", name: "Aldo", role: "admin", iat: now, exp: now + 3600 },
      null,
      2
    );
  });
  const [hmacSecret, setHmacSecret] = useState("ramupod-local-dev-secret");
  const [privatePem, setPrivatePem] = useState("");
  const [publicPem, setPublicPem] = useState("");
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const handleSelectAlg = (alg: JwtAlgorithm) => {
    setAlgorithm(alg);
    try {
      const parsed = JSON.parse(headerJson);
      parsed.alg = alg;
      setHeaderJson(JSON.stringify(parsed, null, 2));
    } catch {
      setHeaderJson(`{\n  "alg": "${alg}",\n  "typ": "JWT"\n}`);
    }
  };

  const handleGenerateKeypair = async () => {
    if (algorithm !== "RS256" && algorithm !== "ES256") return;
    setBusy(true);
    try {
      const pair = await generateAsymmetricPemPair(algorithm);
      setPrivatePem(pair.privatePem);
      setPublicPem(pair.publicPem);
      showSnackbar(copy.keypairGenerated(algorithm), "success");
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
      trackToolUsed("jwt-generator");
      showSnackbar(copy.jwtSigned, "success");
    } catch (err) {
      showSnackbar(err instanceof Error ? err.message : copy.signFailed, "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={s.shell}>
      <ToolHeader
        title={copy.title}
        toolSlug="jwt-generator"
        icon={<FileSignature size={22} />}
      />

      <section className={s.card}>
        <div className={s.field}>
          <span className={s.label}>{copy.signingAlgorithm}</span>
          <div className={s.chips}>
            {ALGORITHMS.map((alg) => (
              <button
                key={alg}
                type="button"
                className={`${s.chip} ${algorithm === alg ? s.chipActive : ""}`}
                onClick={() => handleSelectAlg(alg)}
              >
                {alg}
              </button>
            ))}
          </div>
        </div>

        <div className={s.grid2}>
          <div className={s.field}>
            <label className={s.label}>{copy.headerJson}</label>
            <textarea
              rows={5}
              className={s.textarea}
              value={headerJson}
              onChange={(e) => setHeaderJson(e.target.value)}
            />
          </div>
          <div className={s.field}>
            <label className={s.label}>{copy.payloadJson}</label>
            <textarea
              rows={5}
              className={s.textarea}
              value={payloadJson}
              onChange={(e) => setPayloadJson(e.target.value)}
            />
          </div>
        </div>

        {algorithm.startsWith("HS") ? (
          <div className={s.field}>
            <label className={s.label} htmlFor="jwt-hmac-secret">
              {copy.hmacSecret}
            </label>
            <input
              id="jwt-hmac-secret"
              className={s.input}
              value={hmacSecret}
              onChange={(e) => setHmacSecret(e.target.value)}
            />
          </div>
        ) : (
          <div className={s.grid2}>
            <div className={s.field}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <label className={s.label}>{copy.privateKeyPem}</label>
                <button type="button" className={s.chip} onClick={() => void handleGenerateKeypair()}>
                  <RefreshCw size={12} /> {copy.generatePair(algorithm)}
                </button>
              </div>
              <textarea
                rows={5}
                className={s.textarea}
                placeholder="-----BEGIN PRIVATE KEY-----..."
                value={privatePem}
                onChange={(e) => setPrivatePem(e.target.value)}
              />
            </div>
            <div className={s.field}>
              <label className={s.label}>{copy.publicKeyPem}</label>
              <textarea
                rows={5}
                className={s.textarea}
                readOnly
                value={publicPem}
                placeholder={copy.publicKeyPlaceholder}
              />
            </div>
          </div>
        )}

        <div style={{ display: "flex", gap: 10 }}>
          <ActionButton variant="primary" loading={busy} onClick={() => void handleSign()}>
            {copy.signJwt}
          </ActionButton>
          {token && (
            <ActionButton
              variant="secondary"
              onClick={async () => {
                await navigator.clipboard.writeText(token);
                showSnackbar(copy.jwtCopied, "success");
              }}
            >
              <Copy size={14} /> {copy.copyToken}
            </ActionButton>
          )}
        </div>

        {token && <div className={s.tokenOut}>{token}</div>}
      </section>

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
