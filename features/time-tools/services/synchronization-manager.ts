import type { PersistedTimeToolsState } from "../types";
import { TIME_TOOLS_STORAGE_KEY } from "./persistence-manager";

const CHANNEL_NAME = "ramupod-time-tools-sync";

export function subscribeCrossTabSync(
  onRemoteState: (state: PersistedTimeToolsState) => void
): {
  broadcast: (state: PersistedTimeToolsState) => void;
  cleanup: () => void;
} {
  let channel: BroadcastChannel | null = null;

  if (typeof window !== "undefined" && "BroadcastChannel" in window) {
    try {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channel.onmessage = (event) => {
        const data = event.data as PersistedTimeToolsState | undefined;
        if (data && data.version === 1) {
          onRemoteState(data);
        }
      };
    } catch {
      channel = null;
    }
  }

  const onStorage = (event: StorageEvent) => {
    if (event.key !== TIME_TOOLS_STORAGE_KEY || !event.newValue) return;
    try {
      const parsed = JSON.parse(event.newValue) as PersistedTimeToolsState;
      if (parsed && parsed.version === 1) {
        onRemoteState(parsed);
      }
    } catch {
      /* ignore malformed storage event */
    }
  };

  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }

  return {
    broadcast(state: PersistedTimeToolsState) {
      try {
        channel?.postMessage(state);
      } catch {
        /* ignore closed channel */
      }
    },
    cleanup() {
      channel?.close();
      if (typeof window !== "undefined") {
        window.removeEventListener("storage", onStorage);
      }
    },
  };
}
