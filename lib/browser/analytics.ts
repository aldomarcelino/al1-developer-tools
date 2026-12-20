import { getAnalyticsConsent, subscribeAnalyticsConsent } from "./analytics-consent";
import type { SupportProviderId } from "../../config/support";

type GoogleTag = (...command: unknown[]) => void;

const denied = {
  analytics_storage: "denied",
  ad_storage: "denied",
  ad_user_data: "denied",
  ad_personalization: "denied",
} as const;
const allowed = { ...denied, analytics_storage: "granted" } as const;

let googleTag: GoogleTag | undefined;
let pageContext:
  { page_location: string; page_referrer: string; page_title: string } | undefined;
let sentPageView = false;
const usedTools = new Set<string>();

function externalReferrer() {
  try {
    const url = new URL(document.referrer);
    return url.protocol === "http:" || url.protocol === "https:" ? url.origin : "";
  } catch {
    return "";
  }
}

function initializeAnalytics(measurementId: string, nonce: string): GoogleTag {
  const browser = window as Window & { dataLayer?: IArguments[] };
  const dataLayer = (browser.dataLayer ??= []);
  function tag(..._command: unknown[]) {
    // Google's snippet queues arguments objects.
    dataLayer.push(arguments);
  }

  const disableKey = `ga-disable-${measurementId}`;
  Reflect.set(browser, disableKey, false);
  tag("consent", "default", denied);
  tag("consent", "update", allowed);
  const settings = {
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    ...pageContext,
  };
  tag("set", settings);
  tag("js", new Date());
  tag("config", measurementId, settings);

  let loaded = false;
  subscribeAnalyticsConsent(() => {
    const disabled = getAnalyticsConsent() !== "granted";
    if (Reflect.get(browser, disableKey) === disabled) return;
    Reflect.set(browser, disableKey, disabled);
    if (disabled && !loaded) {
      // Drop unsent measurement queued while the script was loading.
      for (let index = dataLayer.length - 1; index >= 0; index--) {
        if (dataLayer[index][0] === "event") dataLayer.splice(index, 1);
      }
      sentPageView = false;
      usedTools.clear();
    }
    tag("consent", "update", disabled ? denied : allowed);
  });

  const script = document.createElement("script");
  script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
  script.async = true;
  script.nonce = nonce;
  script.onload = () => {
    loaded = true;
  };
  document.head.append(script);
  return tag;
}

export function syncAnalyticsPage(
  measurementId: string,
  pathname: string,
  nonce: string
) {
  const location = window.location.origin + pathname;
  if (pageContext?.page_location !== location) {
    pageContext = {
      page_location: location,
      page_referrer: pageContext?.page_location ?? externalReferrer(),
      page_title: "Ramupod",
    };
    sentPageView = false;
    usedTools.clear();
  }
  if (getAnalyticsConsent() !== "granted" || sentPageView) return;

  googleTag ??= initializeAnalytics(measurementId, nonce);
  googleTag("set", pageContext);
  googleTag("event", "page_view", pageContext);
  if (pathname === "/support") googleTag("event", "support_page_viewed");
  sentPageView = true;
}

function activeTag() {
  if (
    !googleTag ||
    !pageContext ||
    getAnalyticsConsent() !== "granted" ||
    pageContext.page_location !== window.location.origin + window.location.pathname
  )
    return;
  return googleTag;
}

export function trackToolUsed(toolId: string) {
  const tag = activeTag();
  if (!tag || usedTools.has(toolId)) return;

  usedTools.add(toolId);
  tag("event", "tool_used", {
    tool_id: toolId,
    tool_language: document.documentElement.lang === "id" ? "id" : "en",
  });
}

type SupportEvent =
  | ["support_amount_selected", { suggestion: "snack" | "coffee" | "meal" | "custom" }]
  | [
      "support_method_selected" | "support_external_link_clicked",
      { support_provider: SupportProviderId },
    ]
  | ["support_qris_viewed" | "support_qris_downloaded" | "support_share_clicked"];

export function trackSupportEvent(...event: SupportEvent) {
  activeTag()?.("event", ...event);
}
