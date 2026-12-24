"use client";
/* eslint-disable @next/next/no-img-element -- Local raster previews only. */
import { useRef, useState } from "react";
import { Upload, Trash2, Check, ImagePlus, PenLine } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { TextField } from "@/components/ui/text-field";
import { useI18n } from "@/lib/i18n/context";
import { brandingImage } from "../lib/branding-image";
import { templates, type Design } from "../lib/invoice";
import styles from "../styles.module.css";

function Asset({
  kind,
  value,
  disabled,
  change,
  setReading,
}: {
  kind: "logo" | "signature";
  value?: string;
  disabled: boolean;
  change: (value?: string) => void;
  setReading: (value: boolean) => void;
}) {
  const {
    t: { invoiceGenerator: c },
  } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const [failed, setFailed] = useState(false);
  const Icon = kind === "logo" ? ImagePlus : PenLine;
  async function read(file: File) {
    setReading(true);
    setFailed(false);
    try {
      change(await brandingImage(file));
    } catch {
      setFailed(true);
    } finally {
      setReading(false);
    }
  }
  return (
    <div className={styles.asset}>
      <strong>{c[kind]}</strong>
      <input
        hidden
        ref={input}
        type="file"
        accept="image/png,image/jpeg,.png,.jpg,.jpeg"
        aria-label={c[kind]}
        disabled={disabled}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void read(file);
        }}
      />
      <div className={styles.assetRow}>
        <button
          className={styles.assetThumb}
          type="button"
          disabled={disabled}
          aria-label={c[kind]}
          onClick={() => input.current?.click()}
        >
          {value ? <img src={value} alt="" /> : <Icon size={20} />}
        </button>
        <ActionButton
          size="sm"
          disabled={disabled}
          aria-label={`${value ? c.replaceImage : c.upload} ${c[kind]}`}
          onClick={() => input.current?.click()}
        >
          <Upload size={14} />
          {value ? c.replaceImage : c.upload}
        </ActionButton>
        {value && (
          <ActionButton
            size="sm"
            iconOnly
            dangerHover
            title={c.removeImage.replace("{image}", c[kind])}
            disabled={disabled}
            onClick={() => {
              setFailed(false);
              change();
            }}
          >
            <Trash2 size={14} />
          </ActionButton>
        )}
      </div>
      {failed && <span role="alert">{c.imageError}</span>}
    </div>
  );
}

export function InvoiceDesign({
  design,
  change,
  disabled,
  setReading,
}: {
  design: Design;
  change: (patch: Design) => void;
  disabled: boolean;
  setReading: (value: boolean) => void;
}) {
  const {
    t: { invoiceGenerator: c },
  } = useI18n();
  return (
    <section className={styles.card} aria-labelledby="invoice-design">
      <div className={styles.cardHeader}>
        <span className={styles.cardTitleGroup}>
          <span className={`${styles.partDot} ${styles.partDotItems}`} />
          <h2 id="invoice-design">{c.design}</h2>
        </span>
      </div>
      <div className={styles.cardBody}>
        <div className={styles.templates} role="group" aria-label={c.template}>
          {templates.map((template) => {
            const selected = (design.template ?? "modern") === template;
            return (
              <button
                key={template}
                disabled={disabled}
                type="button"
                data-template={template}
                aria-pressed={selected}
                onClick={() => change({ template })}
              >
                <svg aria-hidden="true" viewBox="0 0 120 62">
                  <rect width="120" height="62" fill="white" />
                  {template === "modern" ? (
                    <path d="M9 6H111" stroke="currentColor" strokeWidth="2" />
                  ) : template === "minimal" ? (
                    <path d="M7 6V20" stroke="currentColor" strokeWidth="3" />
                  ) : (
                    <path d="M9 6H111M9 8H111" stroke="currentColor" />
                  )}
                  <rect
                    x={template === "classic" ? 45 : 12}
                    y="12"
                    width="30"
                    height="5"
                    fill="currentColor"
                  />
                  <path
                    d="M12 23H40 M72 23H102 M12 39H108 M12 45H108"
                    stroke="#c3c7cb"
                    strokeWidth="2"
                  />
                  <rect
                    x="10"
                    y="29"
                    width="100"
                    height={template === "minimal" ? 1 : 5}
                    fill="currentColor"
                  />
                  <rect
                    x="74"
                    y="51"
                    width="36"
                    height="5"
                    fill="currentColor"
                    opacity=".45"
                  />
                </svg>
                <span>
                  {c[template]}
                  {selected && <Check size={14} />}
                </span>
              </button>
            );
          })}
        </div>
        <div className={styles.fields}>
          <Asset
            kind="logo"
            value={design.logo}
            disabled={disabled}
            setReading={setReading}
            change={(logo) => change({ logo })}
          />
          <Asset
            kind="signature"
            value={design.signature}
            disabled={disabled}
            setReading={setReading}
            change={(signature) =>
              change(signature ? { signature } : { signature, signer: undefined })
            }
          />
        </div>
        {design.signature && (
          <TextField
            variant="basic"
            label={c.signer}
            value={design.signer ?? ""}
            maxLength={60}
            onChange={(event) => change({ signer: event.target.value })}
          />
        )}
        <p className={styles.hint}>{c.imageHelp}</p>
      </div>
    </section>
  );
}
