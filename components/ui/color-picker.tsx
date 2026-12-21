"use client";

import { useState, type ComponentPropsWithoutRef } from "react";
import { createPortal } from "react-dom";
import { Check, X } from "lucide-react";
import { HexColorPicker } from "react-colorful";
import { BRAND_COLORS as colors } from "@/lib/brand-colors";
import { useI18n } from "@/lib/i18n/context";
import s from "./color-picker.module.css";

const presets = [
  colors.black,
  colors.white,
  colors.orange,
  colors.lime,
  colors.green,
  colors.lilac,
];
type Props = Omit<ComponentPropsWithoutRef<"button">, "value" | "onChange" | "type"> & {
  value: string;
  onChange: (hex: string) => void;
};

function showPicker(dialog: HTMLDialogElement | null) {
  dialog?.showModal();
}

export function ColorPicker({ value, onChange, children, className, ...props }: Props) {
  const { locale } = useI18n();
  const id = locale === "id";
  const title = id ? "Pilih warna" : "Pick a color";
  const [draft, setDraft] = useState<string | null>(null);
  const [text, setText] = useState<string | null>(null);
  const valid = text === null || /^#?[\da-f]{6}$/i.test(text);
  const initial = /^#[\da-f]{6}$/i.test(value) ? value : colors.black;
  function select(hex: string) {
    setDraft(hex);
    setText(null);
  }

  return (
    <>
      <button
        {...props}
        type="button"
        data-color-picker=""
        aria-haspopup="dialog"
        aria-label={props["aria-label"] ?? (props.id ? undefined : title)}
        className={[s.trigger, className].filter(Boolean).join(" ")}
        onClick={() => select(initial)}
      >
        {children ?? <span className={s.sample} style={{ backgroundColor: initial }} />}
      </button>
      {draft !== null &&
        createPortal(
          <dialog
            ref={showPicker}
            className={s.dialog}
            aria-label={title}
            onClose={() => setDraft(null)}
            onKeyDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              if (event.target === event.currentTarget) event.currentTarget.close();
            }}
          >
            <form
              className={s.panel}
              method="dialog"
              onSubmit={(event) => {
                event.stopPropagation();
                if (valid) onChange(draft.toLowerCase());
                else event.preventDefault();
              }}
            >
              <header>
                <strong>{title}</strong>
                <button
                  type="button"
                  aria-label={id ? "Batal" : "Cancel"}
                  onClick={(event) =>
                    event.currentTarget.form?.closest("dialog")?.close()
                  }
                >
                  <X size={18} />
                </button>
              </header>
              <HexColorPicker color={draft} onChange={select} />
              <div className={s.presets}>
                {presets.map((hex) => (
                  <button
                    type="button"
                    key={hex}
                    aria-label={hex}
                    aria-pressed={hex === draft.toLowerCase()}
                    style={{ backgroundColor: hex }}
                    onClick={() => select(hex)}
                  />
                ))}
              </div>
              <div className={s.row}>
                <label>
                  <span style={{ backgroundColor: draft }} />
                  HEX
                  <input
                    aria-label="HEX"
                    spellCheck={false}
                    aria-invalid={!valid}
                    value={text ?? draft.toUpperCase()}
                    onChange={(event) => {
                      const raw = event.target.value;
                      setText(raw);
                      if (/^#?[\da-f]{6}$/i.test(raw))
                        setDraft("#" + raw.replace("#", ""));
                    }}
                  />
                </label>
                <button type="submit" disabled={!valid}>
                  <Check size={16} />
                  {id ? "Terapkan" : "Apply"}
                </button>
              </div>
            </form>
          </dialog>,
          document.body
        )}
    </>
  );
}
