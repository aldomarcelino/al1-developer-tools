"use client";
import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const serverSnapshot = () => "Ctrl";
function browserSnapshot() {
  const { userAgent, userAgentData } = navigator as Navigator & {
    userAgentData?: { platform?: string };
  };
  const platform = userAgentData?.platform || userAgent;
  return /Mac|iPhone|iPad|iPod/i.test(platform) ? "⌘" : "Ctrl";
}
/** Keep server rendering deterministic, then use the device's keyboard convention. */
export function useShortcutModifier() {
  return useSyncExternalStore(subscribe, browserSnapshot, serverSnapshot);
}
