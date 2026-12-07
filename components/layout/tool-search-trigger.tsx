"use client";

import { createContext, useContext } from "react";
import { Search } from "lucide-react";
import { useShortcutModifier } from "@/hooks/use-shortcut-modifier";
import { useI18n } from "@/lib/i18n/context";

export const ToolSearchContext = createContext<((open: boolean) => void) | null>(null);

export function ToolSearchTrigger({ className }: { className: string }) {
  const setSearchOpen = useContext(ToolSearchContext);
  const modifier = useShortcutModifier();
  const { t } = useI18n();
  const label = `${t.nav.searchToolsShortcut} (${modifier}+K)`;

  return (
    <button
      type="button"
      className={`tool-search-trigger ${className}`}
      onClick={() => setSearchOpen?.(true)}
      aria-label={label}
      aria-haspopup="dialog"
      title={label}
    >
      <Search size={15} aria-hidden="true" />
      <span className="search-trigger-text">{t.nav.search}</span>
      <span className="search-trigger-kbd" aria-hidden="true">
        <kbd>{modifier}</kbd>
        <kbd>K</kbd>
      </span>
    </button>
  );
}
