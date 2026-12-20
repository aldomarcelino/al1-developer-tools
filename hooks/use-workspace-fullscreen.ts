"use client";

import { useSearchParams } from "next/navigation";
import { useEffect } from "react";

function setExpanded(expanded: boolean) {
  const url = new URL(window.location.href);
  if (expanded) {
    url.searchParams.set("fullscreen", "1");
  } else {
    url.searchParams.delete("fullscreen");
  }
  window.history.replaceState(null, "", url);
}

export function useWorkspaceFullscreen() {
  const expanded = useSearchParams()?.get("fullscreen") === "1";

  useEffect(() => {
    if (!expanded) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || event.isComposing) return;
      if (
        event.target instanceof Element &&
        event.target.closest('dialog, [role="dialog"]')
      )
        return;
      event.preventDefault();
      setExpanded(false);
    };

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [expanded]);

  return { expanded, setExpanded };
}
