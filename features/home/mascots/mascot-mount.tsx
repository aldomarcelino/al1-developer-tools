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
 */
export function MascotMount() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if ("requestIdleCallback" in window) {
      const idleId = window.requestIdleCallback(() => setReady(true), {
        timeout: 600,
      });
      return () => window.cancelIdleCallback(idleId);
    }
    const timer = globalThis.setTimeout(() => setReady(true), 120);
    return () => globalThis.clearTimeout(timer);
  }, []);

  return ready ? <LazyMascotLayer /> : null;
}
