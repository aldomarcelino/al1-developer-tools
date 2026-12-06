"use client";

import { usePathname } from "next/navigation";
import Script from "next/script";
import { useEffect, useRef } from "react";
import { initializeAnalytics, trackPageView } from "@/lib/browser/analytics";

export function GoogleAnalytics({
  measurementId,
  nonce,
}: {
  measurementId: string;
  nonce: string;
}) {
  const pathname = usePathname();
  const previousPage = useRef<string>(null);

  useEffect(() => {
    const page = window.location.origin + pathname;
    if (previousPage.current === page) return;

    const referrer =
      previousPage.current ??
      (document.referrer ? new URL(document.referrer).origin : "");
    initializeAnalytics(measurementId, page, referrer);
    trackPageView(page, referrer);
    previousPage.current = page;
  }, [measurementId, pathname]);

  return (
    <Script
      src={`https://www.googletagmanager.com/gtag/js?id=${measurementId}`}
      nonce={nonce}
    />
  );
}
