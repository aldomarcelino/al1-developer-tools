"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { syncAnalyticsPage } from "@/lib/browser/analytics";
import { AnalyticsPreferences, useAnalyticsConsent } from "./analytics-preferences";

export function GoogleAnalytics({
  measurementId,
  nonce,
}: {
  measurementId: string;
  nonce: string;
}) {
  const pathname = usePathname();
  const consent = useAnalyticsConsent();

  useEffect(() => {
    if (pathname) syncAnalyticsPage(measurementId, pathname, nonce);
  }, [consent, measurementId, nonce, pathname]);

  return <AnalyticsPreferences banner />;
}
