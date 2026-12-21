export async function asset(url) {
  const cache = await self.caches?.open("supertonic-3").catch(() => null);
  const cached = await cache?.match(url).catch(() => null);
  if (cached) return cached;
  const response = await fetch(url, {
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });
  if (!response.ok) throw Error("Model asset HTTP " + response.status);
  await cache?.put(url, response.clone()).catch(() => {});
  return response;
}
