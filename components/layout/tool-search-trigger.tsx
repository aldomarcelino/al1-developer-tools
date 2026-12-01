"use client";

import { createContext, useContext } from "react";
import { Search } from "lucide-react";
import { useShortcutModifier } from "@/hooks/use-shortcut-modifier";

export const ToolSearchContext = createContext<((open: boolean) => void) | null>(null);

export function ToolSearchTrigger({ className }: { className: string }) {
  const setSearchOpen = useContext(ToolSearchContext);
  const modifier = useShortcutModifier();
  const label = `Search tools (${modifier}+K)`;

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
      <span className="search-trigger-text">Search…</span>
      <span className="search-trigger-kbd" aria-hidden="true">
        <kbd>{modifier}</kbd>
        <kbd>K</kbd>
      </span>
    </button>
  );
}
