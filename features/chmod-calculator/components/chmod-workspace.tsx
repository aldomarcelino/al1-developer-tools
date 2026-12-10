"use client";

import React, { useState } from "react";
import { Shield, Copy } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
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

const copyByLocale = {
  en: {
    toolTitle: "chmod & Unix Permissions Calculator",
    commandSymbolic: "Command & Symbolic",
    copied: (octal: string) => `Copied: chmod ${octal}`,
    copyCmd: (octal: string) => `Copy chmod ${octal}`,
    presets: [
      { label: "755 (Executable / Dir)", octal: "755" },
      { label: "644 (Standard File)", octal: "644" },
      { label: "600 (SSH Private Key)", octal: "600" },
      { label: "700 (Private Dir)", octal: "700" },
      { label: "777 (All Access)", octal: "777" },
    ],
    roles: {
      owner: "Owner (User)",
      group: "Group",
      others: "Others (Public)",
    },
    perms: {
      read: "Read (4)",
      write: "Write (2)",
      execute: "Execute (1)",
    },
    octalInput: "Octal Input:",
    umaskLabel: "umask:",
    defaultFile: "Default File:",
    defaultDir: "Dir:",
  },
  id: {
    toolTitle: "Kalkulator Izin Unix & chmod",
    commandSymbolic: "Perintah & Simbolik",
    copied: (octal: string) => `Disalin: chmod ${octal}`,
    copyCmd: (octal: string) => `Salin chmod ${octal}`,
    presets: [
      { label: "755 (Eksekusi / Direktori)", octal: "755" },
      { label: "644 (File Standar)", octal: "644" },
      { label: "600 (Kunci Privat SSH)", octal: "600" },
      { label: "700 (Direktori Privat)", octal: "700" },
      { label: "777 (Akses Penuh)", octal: "777" },
    ],
    roles: {
      owner: "Pemilik (User)",
      group: "Grup (Group)",
      others: "Lainnya (Publik)",
    },
    perms: {
      read: "Baca (4)",
      write: "Tulis (2)",
      execute: "Eksekusi (1)",
    },
    octalInput: "Input Oktal:",
    umaskLabel: "umask:",
    defaultFile: "File Default:",
    defaultDir: "Direktori:",
  },
} as const;

export function ChmodWorkspace() {
  const { locale } = useI18n();
  const c = copyByLocale[locale];
  const [state, setState] = useState<ChmodState>(() => octalToChmod("755")!);
  const [umaskInput, setUmaskInput] = useState("022");
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const octal = chmodToOctal(state);
  const symbolic = chmodToSymbolic(state);
  const umaskResult = applyUmask(umaskInput);

  const toggle = (role: "owner" | "group" | "others", key: keyof PermissionSet) => {
    setState((prev) => ({
      ...prev,
      [role]: { ...prev[role], [key]: !prev[role][key] },
    }));
    trackToolUsed("chmod-calculator");
  };

  return (
    <div className={s.shell}>
      <ToolHeader
        title={c.toolTitle}
        toolSlug="chmod-calculator"
        icon={<Shield size={22} />}
      />

      <section className={s.card}>
        <div className={s.banner}>
          <div>
            <div style={{ fontSize: "0.75rem", fontWeight: 700, textTransform: "uppercase" }}>
              {c.commandSymbolic}
            </div>
            <div className={s.codeVal}>
              chmod {octal} &nbsp;|&nbsp; -{symbolic}
            </div>
          </div>
          <ActionButton
            variant="secondary"
            onClick={async () => {
              await navigator.clipboard.writeText(`chmod ${octal}`);
              showSnackbar(c.copied(octal), "success");
            }}
          >
            <Copy size={14} /> {c.copyCmd(octal)}
          </ActionButton>
        </div>

        <div className={s.chips}>
          {c.presets.map((p) => (
            <button
              key={p.octal}
              type="button"
              className={s.chip}
              onClick={() => {
                const next = octalToChmod(p.octal);
                if (next) setState(next);
              }}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className={s.grid3}>
          {(["owner", "group", "others"] as const).map((role) => (
            <div key={role} className={s.permBox}>
              <div className={s.permTitle}>{c.roles[role]}</div>
              {(["read", "write", "execute"] as const).map((perm) => (
                <label key={perm} className={s.checkLabel}>
                  <input
                    type="checkbox"
                    checked={state[role][perm]}
                    onChange={() => toggle(role, perm)}
                  />
                  <span>{c.perms[perm]}</span>
                </label>
              ))}
            </div>
          ))}
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "center" }}>
          <label className={s.checkLabel}>
            <input
              type="checkbox"
              checked={state.setuid}
              onChange={() => setState((p) => ({ ...p, setuid: !p.setuid }))}
            />
            SetUID (4000)
          </label>
          <label className={s.checkLabel}>
            <input
              type="checkbox"
              checked={state.setgid}
              onChange={() => setState((p) => ({ ...p, setgid: !p.setgid }))}
            />
            SetGID (2000)
          </label>
          <label className={s.checkLabel}>
            <input
              type="checkbox"
              checked={state.sticky}
              onChange={() => setState((p) => ({ ...p, sticky: !p.sticky }))}
            />
            Sticky Bit (1000)
          </label>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "center" }}>
          <label style={{ fontSize: "0.84rem", fontWeight: 700 }}>
            {c.octalInput}{" "}
            <input
              className={s.input}
              style={{ width: 90 }}
              value={octal}
              onChange={(e) => {
                const parsed = octalToChmod(e.target.value);
                if (parsed) setState(parsed);
              }}
            />
          </label>
          <label style={{ fontSize: "0.84rem", fontWeight: 700 }}>
            {c.umaskLabel}{" "}
            <input
              className={s.input}
              style={{ width: 80 }}
              value={umaskInput}
              onChange={(e) => setUmaskInput(e.target.value)}
            />
          </label>
          {umaskResult && (
            <span style={{ fontFamily: "var(--font-code)", fontSize: "0.84rem" }}>
              {c.defaultFile} <strong>{umaskResult.fileOctal}</strong> · {c.defaultDir}{" "}
              <strong>{umaskResult.dirOctal}</strong>
            </span>
          )}
        </div>
      </section>

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
