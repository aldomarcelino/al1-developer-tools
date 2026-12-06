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
