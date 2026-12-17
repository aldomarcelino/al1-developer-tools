"use client";

import { useState } from "react";
import { Delete, X } from "lucide-react";
import styles from "../styles.module.css";

type KeyboardGroup = "basic" | "functions" | "algebra" | "calculus";

interface MathKeyboardProps {
  open: boolean;
  onClose: () => void;
  onInsert: (snippet: string) => void;
  onBackspace: () => void;
  labels: {
    title: string;
    basic: string;
    functions: string;
    algebra: string;
    calculus: string;
    close: string;
    backspace: string;
  };
}

const KEY_GROUPS: Record<KeyboardGroup, Array<{ label: string; insert: string }>> = {
  basic: [
    { label: "7", insert: "7" },
    { label: "8", insert: "8" },
    { label: "9", insert: "9" },
    { label: "÷", insert: "/" },
    { label: "(", insert: "(" },
    { label: ")", insert: ")" },
    { label: "4", insert: "4" },
    { label: "5", insert: "5" },
    { label: "6", insert: "6" },
    { label: "×", insert: "*" },
    { label: "x", insert: "x" },
    { label: "^", insert: "^" },
    { label: "1", insert: "1" },
    { label: "2", insert: "2" },
    { label: "3", insert: "3" },
    { label: "−", insert: "-" },
    { label: "π", insert: "pi" },
    { label: "e", insert: "e" },
    { label: "0", insert: "0" },
    { label: ".", insert: "." },
    { label: "=", insert: " = " },
    { label: "+", insert: "+" },
    { label: "x²", insert: "^2" },
    { label: "|x|", insert: "abs()" },
  ],
  functions: [
    { label: "sin", insert: "sin(" },
    { label: "cos", insert: "cos(" },
    { label: "tan", insert: "tan(" },
    { label: "asin", insert: "asin(" },
    { label: "acos", insert: "acos(" },
    { label: "atan", insert: "atan(" },
    { label: "ln", insert: "ln(" },
    { label: "log", insert: "log(" },
    { label: "√", insert: "sqrt(" },
    { label: "cbrt", insert: "cbrt(" },
    { label: "abs", insert: "abs(" },
    { label: "exp", insert: "exp(" },
  ],
  algebra: [
    { label: "x²", insert: "^2" },
    { label: "x³", insert: "^3" },
    { label: "xⁿ", insert: "^" },
    { label: "a/b", insert: "/" },
    { label: "f(x)=", insert: "f(x) = " },
    { label: "y=", insert: "y = " },
    { label: "a", insert: "a" },
    { label: "b", insert: "b" },
    { label: "c", insert: "c" },
    { label: "θ", insert: "theta" },
    { label: "π", insert: "pi" },
    { label: "!", insert: "!" },
  ],
  calculus: [
    { label: "x", insert: "x" },
    { label: "e^x", insert: "e^x" },
    { label: "ln(x)", insert: "ln(x)" },
    { label: "sin(x)", insert: "sin(x)" },
    { label: "cos(x)", insert: "cos(x)" },
    { label: "∞", insert: "inf" },
    { label: "-∞", insert: "-inf" },
    { label: "√x", insert: "sqrt(x)" },
  ],
};

export function MathKeyboard({
  open,
  onClose,
  onInsert,
  onBackspace,
  labels,
}: MathKeyboardProps) {
  const [group, setGroup] = useState<KeyboardGroup>("basic");

  if (!open) return null;

  return (
    <div className={styles.keyboardPanel} role="region" aria-label={labels.title}>
      <div className={styles.keyboardTop}>
        <div className={styles.keyboardTabs} role="tablist">
          {(["basic", "functions", "algebra", "calculus"] as const).map((g) => (
            <button
              key={g}
              type="button"
              role="tab"
              aria-selected={group === g}
              className={`${styles.keyboardTab} ${group === g ? styles.keyboardTabActive : ""}`}
              onClick={() => setGroup(g)}
            >
              {labels[g]}
            </button>
          ))}
        </div>
        <div className={styles.keyboardActions}>
          <button
            type="button"
            className={styles.keyboardIconBtn}
            onClick={onBackspace}
            aria-label={labels.backspace}
          >
            <Delete size={15} />
          </button>
          <button
            type="button"
            className={styles.keyboardIconBtn}
            onClick={onClose}
            aria-label={labels.close}
          >
            <X size={15} />
          </button>
        </div>
      </div>

      <div className={styles.keyboardGrid}>
        {KEY_GROUPS[group].map((key) => (
          <button
            key={`${group}-${key.label}`}
            type="button"
            className={styles.keyBtn}
            onClick={() => onInsert(key.insert)}
          >
            {key.label}
          </button>
        ))}
      </div>
    </div>
  );
}
