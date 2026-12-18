const storageKey = "ramupod-analytics-consent";
const changeEvent = "ramupod:analytics-consent-change";

type ConsentChoice = "granted" | "denied";
type Consent = ConsentChoice | "undecided";
let sessionChoice: ConsentChoice | undefined;

export function getAnalyticsConsent(): Consent {
  if (sessionChoice) return sessionChoice;
  try {
    const choice = window.localStorage.getItem(storageKey);
    return choice === "granted" || choice === "denied" ? choice : "undecided";
  } catch {
    return "undecided";
  }
}

export function setAnalyticsConsent(choice: ConsentChoice) {
  try {
    window.localStorage.setItem(storageKey, choice);
    sessionChoice = undefined;
  } catch {
    sessionChoice = choice;
  }
  window.dispatchEvent(new Event(changeEvent));
}

export function subscribeAnalyticsConsent(listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === storageKey || event.key === null) listener();
  };
  window.addEventListener(changeEvent, listener);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(changeEvent, listener);
    window.removeEventListener("storage", onStorage);
  };
}
