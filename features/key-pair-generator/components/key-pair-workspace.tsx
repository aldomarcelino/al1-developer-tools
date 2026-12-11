"use client";

import React, { useEffect, useState } from "react";
import { KeyRound, Copy, Check, Download, RefreshCw } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { TextField } from "@/components/ui/text-field";
import { useSnackbar } from "@/hooks/use-snackbar";
import { downloadBlob } from "@/lib/browser/download";
import { trackToolUsed } from "@/lib/browser/analytics";
import { useI18n } from "@/lib/i18n/context";
import {
  generateCryptoKeyPair,
  type GeneratedKeyPair,
  type KeyAlgorithmOption,
} from "../lib/keypair";
import shared from "@/styles/shared/toolkit.module.css";
import s from "../styles.module.css";

const ALGORITHMS: { id: KeyAlgorithmOption; label: string }[] = [
  { id: "ed25519", label: "Ed25519" },
  { id: "ecdsa-p256", label: "ECDSA P-256" },
  { id: "ecdsa-p384", label: "ECDSA P-384" },
  { id: "rsa-2048", label: "RSA 2048" },
  { id: "rsa-4096", label: "RSA 4096" },
];

export function KeyPairWorkspace() {
  const { t } = useI18n();
  const copy = t.keyPairGenerator;
  const [algorithm, setAlgorithm] = useState<KeyAlgorithmOption>("ed25519");
  const [comment, setComment] = useState("user@ramupod");
  const [format, setFormat] = useState<"openssh" | "pem" | "jwk">("openssh");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<GeneratedKeyPair | null>(null);
  const [copiedKey, setCopiedKey] = useState<"public" | "private" | "fp" | null>(null);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  useEffect(() => {
    let active = true;
    void generateCryptoKeyPair("ed25519", "user@ramupod")
      .then((pair) => {
        if (active) setResult(pair);
      })
      .catch(() => {
        // Ignore on unsupported browsers until user triggers generate
      });
    return () => {
      active = false;
    };
  }, []);

  const handleGenerate = async (
    targetAlgo: KeyAlgorithmOption = algorithm,
    targetComment: string = comment
  ) => {
    setBusy(true);
    setCopiedKey(null);
    try {
      const pair = await generateCryptoKeyPair(targetAlgo, targetComment);
      setResult(pair);
      trackToolUsed("key-pair-generator");
      showSnackbar(copy.generatedLocal, "success");
    } catch (err) {
      showSnackbar(err instanceof Error ? err.message : copy.genFailed, "error");
    } finally {
      setBusy(false);
    }
  };

  const copyText = async (
    text: string,
    label: string,
    which: "public" | "private" | "fp"
  ) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(which);
      showSnackbar(copy.copied.replace("{label}", label), "success");
    } catch {
      // Ignore clipboard failures in restricted environments
    }
  };

  const publicText = result
    ? format === "openssh"
      ? result.openSshPublic
      : format === "pem"
        ? result.publicPem
        : result.publicJwk
    : "";

  const privateText = result
    ? format === "jwk"
      ? result.privateJwk
      : result.privatePem
    : "";

  const publicFilename =
    format === "openssh"
      ? `id_${algorithm}.pub`
      : format === "pem"
        ? `${algorithm}_public.pem`
        : `${algorithm}_public.jwk.json`;

  const privateFilename =
    format === "jwk" ? `${algorithm}_private.jwk.json` : `${algorithm}_private.pem`;

  return (
    <div className={`workspace-page page-width ${shared.toolkit} ${s.shell}`}>
      <ToolHeader
        title={copy.title}
        toolSlug="key-pair-generator"
        icon={<KeyRound size={22} />}
      />

      <section className={s.controlsCard}>
        <div className={s.controlsTop}>
          <SegmentedTabs
            size="sm"
            value={algorithm}
            ariaLabel={copy.algorithm}
            options={ALGORITHMS.map((alg) => ({
              value: alg.id,
              label: alg.id === "ed25519" ? copy.ed25519Rec : alg.label,
            }))}
            onChange={(nextAlgo) => {
              setAlgorithm(nextAlgo);
              void handleGenerate(nextAlgo, comment);
            }}
          />

          <ActionButton
            variant="primary"
            loading={busy}
            onClick={() => void handleGenerate()}
          >
            <RefreshCw size={15} aria-hidden="true" />
            {busy ? copy.generating : copy.generateKeyPair}
          </ActionButton>
        </div>

        <div className={s.controlsRow}>
          <TextField
            variant="basic"
            mono
            id="ssh-comment"
            fieldClassName={s.commentField}
            label={copy.keyComment}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />

          <div className={s.formatGroup}>
            <span className={s.fieldLabel}>{copy.outputFormat}</span>
            <SegmentedTabs
              size="sm"
              value={format}
              ariaLabel={copy.outputFormat}
              options={[
                { value: "openssh", label: "OpenSSH" },
                { value: "pem", label: "PEM" },
                { value: "jwk", label: "JWK" },
              ]}
              onChange={(fmt) => {
                setFormat(fmt);
                setCopiedKey(null);
              }}
            />
          </div>
        </div>

        {result ? (
          <div className={s.fingerprintBar}>
            <span>
              {copy.fingerprint}{" "}
              <span className={s.fingerprintVal}>{result.fingerprintSha256}</span>
            </span>
            <ActionButton
              variant="ghost"
              size="sm"
              iconOnly
              success={copiedKey === "fp"}
              title={copy.copy}
              aria-label={`${copy.copy} ${copy.fingerprintLabel}`}
              onClick={() =>
                void copyText(result.fingerprintSha256, copy.fingerprintLabel, "fp")
              }
            >
              {copiedKey === "fp" ? (
                <Check size={14} aria-hidden="true" />
              ) : (
                <Copy size={14} aria-hidden="true" />
              )}
            </ActionButton>
          </div>
        ) : null}
      </section>

      <div className={s.grid2}>
        <section className={s.outputBox} aria-label={copy.publicKey}>
          <div className={s.outputHeader}>
            <span className={s.sectionPill}>
              {copy.publicKey} (
              {format === "openssh" ? "OpenSSH" : format === "pem" ? "SPKI PEM" : "JWK"})
            </span>
            <div className={s.outputActions}>
              <ActionButton
                variant="ghost"
                size="sm"
                iconOnly
                disabled={!publicText}
                success={copiedKey === "public"}
                title={copy.copy}
                aria-label={`${copy.copy} ${copy.publicKeyLabel}`}
                onClick={() => void copyText(publicText, copy.publicKeyLabel, "public")}
              >
                {copiedKey === "public" ? (
                  <Check size={15} aria-hidden="true" />
                ) : (
                  <Copy size={15} aria-hidden="true" />
                )}
              </ActionButton>
              <ActionButton
                variant="ghost"
                size="sm"
                iconOnly
                disabled={!publicText}
                title={copy.download}
                aria-label={`${copy.download} ${copy.publicKeyLabel}`}
                onClick={() =>
                  downloadBlob(
                    new Blob([publicText], { type: "text/plain;charset=utf-8" }),
                    publicFilename
                  )
                }
              >
                <Download size={15} aria-hidden="true" />
              </ActionButton>
            </div>
          </div>
          <pre className={s.codeBlock}>{publicText}</pre>
        </section>

        <section className={s.outputBox} aria-label={copy.privateKey}>
          <div className={s.outputHeader}>
            <span className={[s.sectionPill, s.sectionPillPrivate].join(" ")}>
              {copy.privateKey} ({format === "jwk" ? "JWK" : "PKCS#8 PEM"})
            </span>
            <div className={s.outputActions}>
              <ActionButton
                variant="ghost"
                size="sm"
                iconOnly
                disabled={!privateText}
                success={copiedKey === "private"}
                title={copy.copy}
                aria-label={`${copy.copy} ${copy.privateKeyLabel}`}
                onClick={() =>
                  void copyText(privateText, copy.privateKeyLabel, "private")
                }
              >
                {copiedKey === "private" ? (
                  <Check size={15} aria-hidden="true" />
                ) : (
                  <Copy size={15} aria-hidden="true" />
                )}
              </ActionButton>
              <ActionButton
                variant="ghost"
                size="sm"
                iconOnly
                disabled={!privateText}
                title={copy.download}
                aria-label={`${copy.download} ${copy.privateKeyLabel}`}
                onClick={() =>
                  downloadBlob(
                    new Blob([privateText], { type: "text/plain;charset=utf-8" }),
                    privateFilename
                  )
                }
              >
                <Download size={15} aria-hidden="true" />
              </ActionButton>
            </div>
          </div>
          <pre className={s.codeBlock}>{privateText}</pre>
        </section>
      </div>

      <Alert variant="success" role="status">
        {copy.localBadge}
      </Alert>

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
