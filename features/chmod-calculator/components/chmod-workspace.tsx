"use client";

import React, { useState } from "react";
import { Shield, Copy, RotateCcw } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Checkbox } from "@/components/ui/checkbox";
import { TextField } from "@/components/ui/text-field";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { useI18n } from "@/lib/i18n/context";
import {
  applyUmask,
  chmodToOctal,
  chmodToSymbolic,
  octalToChmod,
  type ChmodState,
  type PermissionSet,
} from "../lib/chmod";
import s from "../styles.module.css";

function tripletOctal(p: PermissionSet): number {
  return (p.read ? 4 : 0) + (p.write ? 2 : 0) + (p.execute ? 1 : 0);
}

export function ChmodWorkspace() {
  const { t } = useI18n();
  const c = t.chmodCalculator;
  const [state, setState] = useState<ChmodState>(() => octalToChmod("755")!);
  const [octalDraft, setOctalDraft] = useState<string | null>(null);
  const [umaskInput, setUmaskInput] = useState("022");
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const octal = chmodToOctal(state);
  const symbolic = chmodToSymbolic(state);
  const umaskResult = applyUmask(umaskInput);

  const displayedOctal = octalDraft ?? octal;
  const octalError =
    octalDraft !== null && !octalToChmod(octalDraft) ? c.octalError : null;
  const umaskError = umaskInput.trim() !== "" && !umaskResult ? c.umaskError : null;

  const handleCopy = async (value: string, customMessage?: string) => {
    try {
      await navigator.clipboard.writeText(value);
      showSnackbar(customMessage ?? c.copiedValue.replace("{value}", value), "success");
    } catch {
      // Ignore clipboard failures in restricted environments
    }
  };

  const toggle = (role: "owner" | "group" | "others", key: keyof PermissionSet) => {
    setOctalDraft(null);
    setState((prev) => ({
      ...prev,
      [role]: { ...prev[role], [key]: !prev[role][key] },
    }));
    trackToolUsed("chmod-calculator");
  };

  const applyPreset = (presetOctal: string) => {
    const next = octalToChmod(presetOctal);
    if (!next) return;
    setOctalDraft(null);
    setState(next);
    trackToolUsed("chmod-calculator");
  };

  const handleOctalChange = (raw: string) => {
    setOctalDraft(raw);
    const parsed = octalToChmod(raw);
    if (parsed) {
      setState(parsed);
      setOctalDraft(null);
      trackToolUsed("chmod-calculator");
    }
  };

  const statCards = [
    { label: c.octalValue, value: octal },
    { label: c.symbolicValue, value: `-${symbolic}` },
    { label: c.commandValue, value: `chmod ${octal}` },
    { label: c.recursiveValue, value: `chmod -R ${octal}` },
  ];

  const specialBits = [
    { key: "setuid" as const, label: c.setuidLabel, checked: state.setuid },
    { key: "setgid" as const, label: c.setgidLabel, checked: state.setgid },
    { key: "sticky" as const, label: c.stickyLabel, checked: state.sticky },
  ];

  return (
    <div className={s.shell}>
      <ToolHeader
        title={c.toolTitle}
        toolSlug="chmod-calculator"
        icon={<Shield size={22} />}
      />

      {/* Command Output & Quick Presets */}
      <section className={s.card}>
        <div className={s.banner}>
          <div>
            <div className={s.bannerLabel}>{c.commandSymbolic}</div>
            <div className={s.codeVal}>
              chmod {octal} &nbsp;|&nbsp; -{symbolic}
            </div>
          </div>
          <div className={s.bannerActions}>
            <ActionButton
              variant="secondary"
              size="sm"
              onClick={() => applyPreset("755")}
              disabled={octal === "755" && octalDraft === null}
            >
              <RotateCcw size={14} /> {c.reset}
            </ActionButton>
            <ActionButton
              variant="primary"
              onClick={() =>
                void handleCopy(`chmod ${octal}`, c.copied.replace("{octal}", octal))
              }
            >
              <Copy size={14} /> {c.copyCmd.replace("{octal}", octal)}
            </ActionButton>
          </div>
        </div>

        <div className={s.presetRow}>
          <span className={s.presetLabel}>{c.presetsLabel}:</span>
          {c.presets.map((p) => {
            const active = octal === p.octal;
            return (
              <button
                key={p.octal}
                type="button"
                aria-pressed={active}
                className={[s.presetChip, active && s.presetChipActive]
                  .filter(Boolean)
                  .join(" ")}
                onClick={() => applyPreset(p.octal)}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        <div className={s.statsGrid}>
          {statCards.map((item) => (
            <div key={item.label} className={s.statBox}>
              <div className={s.statTop}>
                <span className={s.statLabel}>{item.label}</span>
                <button
                  type="button"
                  className={s.copyBtn}
                  onClick={() => void handleCopy(item.value)}
                  aria-label={`Copy ${item.label}: ${item.value}`}
                >
                  <Copy size={13} />
                </button>
              </div>
              <div className={s.statValue}>{item.value}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Permission Matrix & Special Modes */}
      <section className={s.card}>
        <div className={s.cardHeader}>
          <span className={[s.sectionPill, s.sectionPillGreen].join(" ")}>
            {c.permissionsSection}
          </span>
        </div>

        <div className={s.grid3}>
          {(["owner", "group", "others"] as const).map((role, idx) => {
            const triplet = symbolic.slice(idx * 3, idx * 3 + 3);
            const digit = tripletOctal(state[role]);
            return (
              <div key={role} className={s.permBox}>
                <div className={s.permHeader}>
                  <span className={s.permTitle}>{c.roles[role]}</span>
                  <span className={s.permBadge}>
                    {digit} · {triplet}
                  </span>
                </div>
                {(["read", "write", "execute"] as const).map((perm) => (
                  <label key={perm} className={s.checkLabel}>
                    <span className={s.checkLeft}>
                      <Checkbox
                        checked={state[role][perm]}
                        onChange={() => toggle(role, perm)}
                      />
                      <span>{c.perms[perm]}</span>
                    </span>
                  </label>
                ))}
              </div>
            );
          })}
        </div>

        <div className={s.cardHeader}>
          <span className={[s.sectionPill, s.sectionPillLilac].join(" ")}>
            {c.specialBitsSection}
          </span>
        </div>

        <div className={s.specialRow}>
          {specialBits.map((bit) => (
            <label
              key={bit.key}
              className={[s.specialChip, bit.checked && s.specialChipActive]
                .filter(Boolean)
                .join(" ")}
            >
              <Checkbox
                checked={bit.checked}
                onChange={() => {
                  setOctalDraft(null);
                  setState((p) => ({ ...p, [bit.key]: !p[bit.key] }));
                  trackToolUsed("chmod-calculator");
                }}
              />
              <span>{bit.label}</span>
            </label>
          ))}
        </div>
      </section>

      {/* Direct Octal Input & umask Calculator */}
      <section className={s.card}>
        <div className={s.cardHeader}>
          <span className={s.sectionPill}>{c.umaskSection}</span>
        </div>

        <div className={s.inputGrid}>
          <TextField
            variant="basic"
            label={c.octalInput.replace(/:$/, "")}
            mono
            maxLength={4}
            value={displayedOctal}
            onChange={(e) => handleOctalChange(e.target.value)}
            onBlur={() => setOctalDraft(null)}
            hint={c.octalHint}
            error={octalError}
          />
          <TextField
            variant="basic"
            label={c.umaskLabel.replace(/:$/, "")}
            mono
            maxLength={4}
            value={umaskInput}
            onChange={(e) => setUmaskInput(e.target.value)}
            hint={c.umaskHint}
            error={umaskError}
          />
        </div>

        {umaskResult && (
          <div className={s.statsGrid}>
            <div className={s.statBox}>
              <div className={s.statTop}>
                <span className={s.statLabel}>{c.defaultFile.replace(/:$/, "")}</span>
                <button
                  type="button"
                  className={s.copyBtn}
                  onClick={() => void handleCopy(umaskResult.fileOctal)}
                  aria-label={`Copy ${c.defaultFile} ${umaskResult.fileOctal}`}
                >
                  <Copy size={13} />
                </button>
              </div>
              <div className={s.statValue}>{umaskResult.fileOctal}</div>
            </div>

            <div className={s.statBox}>
              <div className={s.statTop}>
                <span className={s.statLabel}>{c.defaultDir.replace(/:$/, "")}</span>
                <button
                  type="button"
                  className={s.copyBtn}
                  onClick={() => void handleCopy(umaskResult.dirOctal)}
                  aria-label={`Copy ${c.defaultDir} ${umaskResult.dirOctal}`}
                >
                  <Copy size={13} />
                </button>
              </div>
              <div className={s.statValue}>{umaskResult.dirOctal}</div>
            </div>
          </div>
        )}
      </section>

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
