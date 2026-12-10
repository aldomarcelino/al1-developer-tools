"use client";

import React, { useState } from "react";
import { KeyRound, Copy, Download, ShieldCheck, RefreshCw } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { downloadBlob } from "@/lib/browser/download";
import { trackToolUsed } from "@/lib/browser/analytics";
import { useI18n } from "@/lib/i18n/context";
import {
  generateCryptoKeyPair,
  type GeneratedKeyPair,
  type KeyAlgorithmOption,
} from "../lib/keypair";
import s from "../styles.module.css";

const copyByLocale = {
  en: {
    ed25519Rec: "Ed25519 (Recommended)",
    generatedLocal: "Key pair generated locally using Web Crypto.",
    genFailed: "Failed to generate key pair in this browser.",
    copied: (label: string) => `${label} copied.`,
    title: "Key Pair & SSH Key Generator",
    localBadge: "Generated locally via Web Crypto API — private keys never leave your device.",
    algorithm: "Algorithm",
    keyComment: "Key Comment (for OpenSSH)",
    outputFormat: "Output Format",
    generateKeyPair: "Generate Key Pair",
    fingerprint: "SHA-256 Fingerprint:",
    publicKey: "Public Key",
    privateKey: "Private Key",
    publicKeyLabel: "Public key",
    privateKeyLabel: "Private key",
  },
  id: {
    ed25519Rec: "Ed25519 (Disarankan)",
    generatedLocal: "Pasangan kunci berhasil dibuat secara lokal via Web Crypto.",
    genFailed: "Gagal membuat pasangan kunci di browser ini.",
    copied: (label: string) => `${label} berhasil disalin.`,
    title: "Generator Key Pair & Kunci SSH",
    localBadge: "Dibuat secara lokal lewat Web Crypto API — private key tidak pernah keluar dari perangkat Anda.",
    algorithm: "Algoritma",
    keyComment: "Komentar Kunci (untuk OpenSSH)",
    outputFormat: "Format Output",
    generateKeyPair: "Buat Pasangan Kunci",
    fingerprint: "Sidik Jari SHA-256:",
    publicKey: "Public Key",
    privateKey: "Private Key",
    publicKeyLabel: "Public key",
    privateKeyLabel: "Private key",
  },
} as const;

const ALGORITHMS: { id: KeyAlgorithmOption; label: string }[] = [
  { id: "ed25519", label: "Ed25519 (Recommended)" },
  { id: "ecdsa-p256", label: "ECDSA P-256" },
  { id: "ecdsa-p384", label: "ECDSA P-384" },
  { id: "rsa-2048", label: "RSA 2048-bit" },
  { id: "rsa-4096", label: "RSA 4096-bit" },
];

export function KeyPairWorkspace() {
  const { locale } = useI18n();
  const copy = copyByLocale[locale];
  const [algorithm, setAlgorithm] = useState<KeyAlgorithmOption>("ed25519");
  const [comment, setComment] = useState("user@ramupod");
  const [format, setFormat] = useState<"openssh" | "pem" | "jwk">("openssh");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<GeneratedKeyPair | null>(null);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const handleGenerate = async () => {
    setBusy(true);
    try {
      const pair = await generateCryptoKeyPair(algorithm, comment);
      setResult(pair);
      trackToolUsed("key-pair-generator");
      showSnackbar(copy.generatedLocal, "success");
    } catch (err) {
      showSnackbar(
        err instanceof Error ? err.message : copy.genFailed,
        "error"
      );
    } finally {
      setBusy(false);
    }
  };

  const copyText = async (text: string, label: string) => {
    await navigator.clipboard.writeText(text);
    showSnackbar(copy.copied(label), "success");
  };

  return (
    <div className={s.shell}>
      <ToolHeader
        title={copy.title}
        toolSlug="key-pair-generator"
        icon={<KeyRound size={22} />}
      />

      <section className={s.card}>
        <div className={s.badge}>
          <ShieldCheck size={14} />
          {copy.localBadge}
        </div>

        <div className={s.field}>
          <span className={s.label}>{copy.algorithm}</span>
          <div className={s.chips}>
            {ALGORITHMS.map((alg) => (
              <button
                key={alg.id}
                type="button"
                className={`${s.chip} ${algorithm === alg.id ? s.chipActive : ""}`}
                onClick={() => setAlgorithm(alg.id)}
              >
                {alg.id === "ed25519" ? copy.ed25519Rec : alg.label}
              </button>
            ))}
          </div>
        </div>

        <div className={s.controlsRow}>
          <div className={s.field}>
            <label className={s.label} htmlFor="ssh-comment">
              {copy.keyComment}
            </label>
            <input
              id="ssh-comment"
              className={`${s.input} ${s.mono}`}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
          </div>

          <div className={s.field}>
            <span className={s.label}>{copy.outputFormat}</span>
            <div className={s.chips}>
              {(["openssh", "pem", "jwk"] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  className={`${s.chip} ${format === fmt ? s.chipActive : ""}`}
                  onClick={() => setFormat(fmt)}
                >
                  {fmt.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <ActionButton variant="primary" loading={busy} onClick={() => void handleGenerate()}>
            <RefreshCw size={15} />
            {copy.generateKeyPair}
          </ActionButton>
        </div>

        {result && (
          <>
            <div className={s.mono} style={{ fontSize: "0.78rem", color: "var(--muted)" }}>
              {copy.fingerprint} <strong>{result.fingerprintSha256}</strong>
            </div>

            <div className={s.grid2}>
              <div className={s.outputBox}>
                <div className={s.outputHeader}>
                  <span className={s.outputTitle}>
                    {copy.publicKey} ({format === "openssh" ? "OpenSSH" : format === "pem" ? "SPKI PEM" : "JWK"})
                  </span>
                  <div className={s.chips}>
                    <button
                      type="button"
                      className={s.chip}
                      onClick={() =>
                        void copyText(
                          format === "openssh"
                            ? result.openSshPublic
                            : format === "pem"
                              ? result.publicPem
                              : result.publicJwk,
                          copy.publicKeyLabel
                        )
                      }
                    >
                      <Copy size={13} />
                    </button>
                    <button
                      type="button"
                      className={s.chip}
                      onClick={() =>
                        downloadBlob(
                          new Blob(
                            [
                              format === "openssh"
                                ? result.openSshPublic
                                : format === "pem"
                                  ? result.publicPem
                                  : result.publicJwk,
                            ],
                            { type: "text/plain" }
                          ),
                          format === "openssh"
                            ? `id_${algorithm}.pub`
                            : format === "pem"
                              ? `${algorithm}_public.pem`
                              : `${algorithm}_public.jwk.json`
                        )
                      }
                    >
                      <Download size={13} />
                    </button>
                  </div>
                </div>
                <pre className={s.codeBlock}>
                  {format === "openssh"
                    ? result.openSshPublic
                    : format === "pem"
                      ? result.publicPem
                      : result.publicJwk}
                </pre>
              </div>

              <div className={s.outputBox}>
                <div className={s.outputHeader}>
                  <span className={s.outputTitle}>
                    {copy.privateKey} ({format === "jwk" ? "JWK" : "PKCS#8 PEM"})
                  </span>
                  <div className={s.chips}>
                    <button
                      type="button"
                      className={s.chip}
                      onClick={() =>
                        void copyText(
                          format === "jwk" ? result.privateJwk : result.privatePem,
                          copy.privateKeyLabel
                        )
                      }
                    >
                      <Copy size={13} />
                    </button>
                    <button
                      type="button"
                      className={s.chip}
                      onClick={() =>
                        downloadBlob(
                          new Blob([format === "jwk" ? result.privateJwk : result.privatePem], {
                            type: "text/plain",
                          }),
                          format === "jwk" ? `${algorithm}_private.jwk.json` : `${algorithm}_private.pem`
                        )
                      }
                    >
                      <Download size={13} />
                    </button>
                  </div>
                </div>
                <pre className={s.codeBlock}>
                  {format === "jwk" ? result.privateJwk : result.privatePem}
                </pre>
              </div>
            </div>
          </>
        )}
      </section>

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
