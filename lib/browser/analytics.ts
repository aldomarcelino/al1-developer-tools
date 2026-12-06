type GoogleTag = (...command: unknown[]) => void;

let googleTag: GoogleTag | undefined;
let pageContext: { page_location: string; page_referrer: string } | undefined;
const usedTools = new Set<string>();

export function initializeAnalytics(
  measurementId: string,
  pageLocation: string,
  pageReferrer: string
) {
  if (googleTag) return;

  const browser = window as Window & { dataLayer?: IArguments[] };
  const dataLayer = (browser.dataLayer ??= []);
  googleTag = function () {
    // Google Tag processes the arguments objects queued by its standard snippet.
    dataLayer.push(arguments);
  };

  // Set defaults before the tag initializes so its automatic first view stays off.
  const settings = {
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    page_location: pageLocation,
    page_referrer: pageReferrer,
  };
  googleTag("set", settings);
  googleTag("js", new Date());
  googleTag("config", measurementId, settings);
}

export function trackPageView(pageLocation: string, pageReferrer: string) {
  pageContext = { page_location: pageLocation, page_referrer: pageReferrer };
  usedTools.clear();
  googleTag?.("set", pageContext);
  googleTag?.("event", "page_view", pageContext);
}

export function trackToolUsed(toolId: string) {
  if (!googleTag || !pageContext || usedTools.has(toolId)) return;

  // Count one use per tool page visit, regardless of typing, retries, or batch size.
  usedTools.add(toolId);
  googleTag("event", "tool_used", { ...pageContext, tool_id: toolId });
}
