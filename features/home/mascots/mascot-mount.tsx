"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const LazyMascotLayer = dynamic(
  () => import("./mascot-layer").then((mod) => mod.MascotLayer),
  { ssr: false }
);

/**
 * Defers mascot bundle hydration until the browser is idle after initial hero paint
 * so hero rendering, SSR, and LCP remain completely unaffected.
 * Skipped on compact mobile viewports to preserve touch target clarity and battery.
 */
export function MascotMount() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const mobileQuery = window.matchMedia("(max-width: 640px)");
    let idleId: number | null = null;
    let timerId: ReturnType<typeof setTimeout> | null = null;

    const cancelPending = () => {
      if (idleId !== null && "cancelIdleCallback" in window) {
        window.cancelIdleCallback(idleId);
        idleId = null;
      }
      if (timerId !== null) {
        globalThis.clearTimeout(timerId);
        timerId = null;
      }
    };

    const sync = () => {
      cancelPending();
      if (mobileQuery.matches) {
        setReady(false);
        return;
      }
      if ("requestIdleCallback" in window) {
        idleId = window.requestIdleCallback(() => setReady(true), {
          timeout: 600,
        });
      } else {
        timerId = globalThis.setTimeout(() => setReady(true), 120);
      }
    };

    sync();
    mobileQuery.addEventListener("change", sync);
    return () => {
      cancelPending();
      mobileQuery.removeEventListener("change", sync);
    };
  }, []);

  return ready ? <LazyMascotLayer /> : null;
}
