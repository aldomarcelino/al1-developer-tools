"use client";

import { useEffect, useEffectEvent } from "react";
import {
  takeToolFile,
  type FileRouteMode,
  type FileRouteTarget,
} from "@/lib/browser/tool-file-handoff";

export function useToolFile(
  target: FileRouteTarget,
  onFile: (file: File, mode: FileRouteMode) => void
) {
  const receive = useEffectEvent(onFile);

  useEffect(() => {
    let mounted = true;
    // Let the destination initialize its own lifecycle before invoking file intake.
    queueMicrotask(() => {
      if (!mounted) return;
      const handoff = takeToolFile(target);
      if (handoff) receive(handoff.file, handoff.mode);
    });
    return () => {
      mounted = false;
    };
  }, [target]);
}

export function useToolText(target: FileRouteTarget, onText: (text: string) => void) {
  useToolFile(target, (file) => {
    void file.text().then(onText, () => {
      // Leave the editor available for manual entry if the local file is no longer readable.
    });
  });
}

/** Pass a local file to a conditional panel without re-reading it on remount. */
export function stageToolFile(file: File, mode?: FileRouteMode) {
  let pending: { file: File; mode: FileRouteMode } | undefined = { file, mode };
  return {
    take() {
      const value = pending;
      pending = undefined;
      return value;
    },
  };
}

export type StagedToolFile = ReturnType<typeof stageToolFile>;

export function useStagedToolFile(
  staged: StagedToolFile | undefined,
  onFile: (file: File, mode: FileRouteMode) => void
) {
  const receive = useEffectEvent(onFile);
  useEffect(() => {
    const pending = staged?.take();
    if (pending) receive(pending.file, pending.mode);
  }, [staged]);
}
