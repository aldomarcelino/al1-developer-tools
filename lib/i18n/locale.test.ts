import assert from "node:assert/strict";
import test from "node:test";
import { detectLocaleFromHeaders, resolveRequestLocale } from "./locale.ts";

test("uses the highest-ranked supported browser language before country", () => {
  const headers = new Headers({
    "accept-language": "fr-FR,id-ID;q=0.5,en-US;q=0.9",
    "cf-ipcountry": "ID",
  });
  assert.equal(detectLocaleFromHeaders(headers), "en");

  headers.set("accept-language", "fr-FR,en;q=0,id;q=0.5");
  headers.set("cf-ipcountry", "US");
  assert.equal(detectLocaleFromHeaders(headers), "id");
});

test("falls back to country, then Indonesian when no language matches", () => {
  const headers = new Headers({
    "accept-language": "eng,id;q=0,*;q=0.5",
    "cf-ipcountry": "XX",
    "x-vercel-ip-country": "US",
  });
  assert.equal(detectLocaleFromHeaders(headers), "en");

  headers.delete("x-vercel-ip-country");
  assert.equal(detectLocaleFromHeaders(headers), "id");
});

test("uses the explicit cookie as the language for the request and keeps automatic detection", () => {
  const headers = new Headers({ "accept-language": "en-US" });
  assert.deepEqual(resolveRequestLocale(headers, " ID-id "), {
    locale: "id",
    automaticLocale: "en",
    preferredLocale: "id",
  });
  assert.deepEqual(resolveRequestLocale(headers, "fr-FR"), {
    locale: "en",
    automaticLocale: "en",
    preferredLocale: undefined,
  });
});
