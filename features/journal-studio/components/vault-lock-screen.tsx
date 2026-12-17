"use client";

import { useState, type FormEvent } from "react";
import { LockKeyhole, ShieldAlert } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { TextField } from "@/components/ui/text-field";
import { useI18n } from "@/lib/i18n/context";
import styles from "../styles.module.css";

interface VaultLockScreenProps {
  onUnlock: (passphrase: string) => Promise<boolean>;
}

export function VaultLockScreen({ onUnlock }: VaultLockScreenProps) {
  const { t } = useI18n();
  const copy = t.journalStudio.vault;
  const [passphrase, setPassphrase] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!passphrase) return;
    setBusy(true);
    setError(null);
    const ok = await onUnlock(passphrase);
    setBusy(false);
    if (!ok) {
      setError(copy.wrongPassphrase);
      setPassphrase("");
    }
  };

  return (
    <section className={styles.vaultLockShell} aria-labelledby="journal-vault-lock-title">
      <div className={styles.vaultLockCard}>
        <div className={styles.vaultBadge} aria-hidden="true">
          <LockKeyhole size={26} />
        </div>
        <h2 id="journal-vault-lock-title" className={styles.vaultTitle}>
          {copy.title}
        </h2>
        <p className={styles.vaultSubtitle}>{copy.subtitle}</p>

        <form onSubmit={handleSubmit} className={styles.vaultForm}>
          <TextField
            standalone
            type="password"
            value={passphrase}
            onChange={(e) => setPassphrase(e.target.value)}
            placeholder={copy.placeholder}
            aria-label={copy.placeholder}
            autoComplete="current-password"
            autoFocus
          />
          {error && (
            <p className={styles.inlineError} role="alert">
              <ShieldAlert size={14} aria-hidden="true" />
              <span>{error}</span>
            </p>
          )}
          <ActionButton
            type="submit"
            variant="primary"
            loading={busy}
            disabled={!passphrase || busy}
          >
            {copy.unlock}
          </ActionButton>
        </form>

        <p className={styles.vaultForgot}>{copy.forgotNote}</p>
      </div>
    </section>
  );
}
