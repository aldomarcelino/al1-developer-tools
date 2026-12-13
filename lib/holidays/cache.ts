import { HolidayDataError, type Cached } from "./types.ts";

const DAY = 86_400_000;

export function createHolidayCache({
  freshFor = DAY,
  staleFor = 7 * DAY,
  maxEntries = 128,
  now = Date.now,
} = {}) {
  const entries = new Map<string, Cached<unknown>>();
  const inFlight = new Map<string, Promise<Cached<unknown>>>();

  return function read<T>(key: string, load: () => Promise<T>): Promise<Cached<T>> {
    const cached = entries.get(key) as Cached<T> | undefined;
    if (cached) {
      entries.delete(key);
      entries.set(key, cached);
      if (now() - cached.checkedAt < freshFor) return Promise.resolve(cached);
    }

    const pending = inFlight.get(key) as Promise<Cached<T>> | undefined;
    if (pending) return pending;

    const request = Promise.resolve()
      .then(load)
      .then((data): Cached<T> => {
        const entry: Cached<T> = { data, checkedAt: now(), freshness: "fresh" };
        entries.delete(key);
        entries.set(key, entry);
        if (entries.size > maxEntries) entries.delete(entries.keys().next().value!);
        return entry;
      })
      .catch((cause: unknown) => {
        if (
          cached &&
          now() - cached.checkedAt <= staleFor &&
          cause instanceof HolidayDataError &&
          (cause.code === "unavailable" || cause.code === "incomplete")
        ) {
          return { ...cached, freshness: "stale" as const };
        }
        throw cause;
      })
      .finally(() => inFlight.delete(key));

    inFlight.set(key, request);
    return request;
  };
}
