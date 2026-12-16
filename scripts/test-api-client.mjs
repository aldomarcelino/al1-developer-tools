import assert from "node:assert/strict";
import test from "node:test";
import {
  buildHistoryEntry,
  sanitizeHeadersForHistory,
  sanitizeUrlForHistory,
} from "../features/api-client/lib/history.ts";
import {
  isAllowedProxyOrigin,
  isBlockedIpAddress,
  loadProxyConfig,
  sanitizeOutboundHeaders,
  validateProxyMethod,
  validateProxyTargetUrl,
} from "../features/api-client/lib/proxy-security.ts";
import {
  compileRequest,
  createDefaultRequest,
  createEmptyRow,
  parseQueryParamsFromUrl,
  syncParamsToUrl,
  validateRequestUrl,
} from "../features/api-client/lib/request-engine.ts";
import {
  buildCurlSnippet,
  buildFetchSnippet,
  importFromCurlCommand,
} from "../features/api-client/lib/snippets.ts";

test("URL validation and two-way query param synchronization", () => {
  assert.equal(validateRequestUrl("https://api.example.com/v1/items").valid, true);
  assert.equal(validateRequestUrl("ftp://example.com/file").valid, false);
  assert.equal(validateRequestUrl("https://user:pass@example.com/v1").valid, false);

  const parsed = parseQueryParamsFromUrl("https://api.example.com/items?page=2&sort=asc");
  assert.ok(parsed && parsed.length === 2);
  assert.equal(parsed[0].key, "page");
  assert.equal(parsed[0].value, "2");

  const synced = syncParamsToUrl("https://api.example.com/items?old=1", [
    createEmptyRow("page", "3", true),
    createEmptyRow("draft", "true", false),
  ]);
  assert.equal(synced, "https://api.example.com/items?page=3");
});

test("Auth header & query compilation and JSON body validation", () => {
  const req = createDefaultRequest();
  req.method = "POST";
  req.url = "https://api.example.com/users";
  req.bodyFormat = "json";
  req.bodyText = '{"name":"Ada"}';
  req.auth.type = "bearer";
  req.auth.bearerToken = "tok_secret_123";

  const { compiled, error } = compileRequest(req);
  assert.equal(error, undefined);
  assert.ok(compiled);
  assert.equal(compiled.headers["Authorization"], "Bearer tok_secret_123");
  assert.equal(compiled.headers["Content-Type"], "application/json");
  assert.equal(compiled.hasSensitiveData, true);

  req.bodyText = "{ invalid json";
  const bad = compileRequest(req);
  assert.ok(bad.error?.includes("Invalid JSON"));

  const apiKeyReq = createDefaultRequest();
  apiKeyReq.url = "https://api.example.com/search";
  apiKeyReq.auth.type = "api-key";
  apiKeyReq.auth.apiKeyName = "api_key";
  apiKeyReq.auth.apiKeyValue = "secret999";
  apiKeyReq.auth.apiKeyIn = "query";
  const keyCompiled = compileRequest(apiKeyReq);
  assert.equal(
    keyCompiled.compiled?.url,
    "https://api.example.com/search?api_key=secret999"
  );
});

test("History sanitization strips sensitive tokens, headers, and query params", () => {
  const sanitizedUrl = sanitizeUrlForHistory(
    "https://api.example.com/data?page=1&api_key=abc123&token=xyz&filter=active"
  );
  assert.equal(sanitizedUrl, "https://api.example.com/data?page=1&filter=active");

  const sanitizedHeaders = sanitizeHeadersForHistory([
    createEmptyRow("Accept", "application/json", true),
    createEmptyRow("Authorization", "Bearer topsecret", true),
    createEmptyRow("Cookie", "sid=123", true),
    createEmptyRow("X-API-Key", "k_live_999", true),
  ]);
  assert.equal(sanitizedHeaders.length, 1);
  assert.equal(sanitizedHeaders[0].key, "Accept");

  const req = createDefaultRequest();
  req.url = "https://api.example.com/v1?token=secret&limit=10";
  req.bodyFormat = "json";
  req.bodyText = '{"password":"hidden"}';
  req.auth.type = "bearer";
  req.auth.bearerToken = "super-secret";
  const entry = buildHistoryEntry(req, 200);
  assert.equal(entry.sanitizedUrl, "https://api.example.com/v1?limit=10");
  assert.equal("bodyText" in entry, false);
  assert.equal("auth" in entry, false);
});

test("cURL import and cURL/Fetch snippet generation", () => {
  const imported = importFromCurlCommand(
    `curl -X POST "https://api.example.com/items?env=dev" -H "Authorization: Bearer abc" -d '{"ok":true}'`
  );
  assert.equal(imported.error, undefined);
  assert.ok(imported.config);
  assert.equal(imported.config.method, "POST");
  assert.equal(imported.config.auth.type, "bearer");
  assert.equal(imported.config.auth.bearerToken, "abc");
  assert.equal(imported.config.bodyFormat, "json");

  const curlOut = buildCurlSnippet(imported.config);
  assert.equal(curlOut.hasSensitiveData, true);
  assert.ok(curlOut.code?.includes("Bearer abc"));

  const fetchOut = buildFetchSnippet(imported.config);
  assert.equal(fetchOut.hasSensitiveData, true);
  assert.ok(fetchOut.code?.includes('method: "POST"'));
});

test("Proxy security blocks private/reserved IPs, unsafe URLs, ports, and headers", () => {
  const blockedIps = [
    "127.0.0.1",
    "0.0.0.0",
    "10.0.0.5",
    "172.16.10.2",
    "192.168.1.1",
    "169.254.169.254",
    "100.64.0.1",
    "224.0.0.1",
    "::1",
    "::",
    "::ffff:127.0.0.1",
    "::ffff:169.254.169.254",
    "fe80::1",
    "fc00::1",
    "fd12:3456::1",
    "ff02::1",
  ];
  for (const ip of blockedIps) {
    assert.equal(isBlockedIpAddress(ip), true, `Expected ${ip} to be blocked`);
  }

  assert.equal(isBlockedIpAddress("93.184.216.34"), false);
  assert.equal(isBlockedIpAddress("2606:2800:220:1:248:1893:25c8:1946"), false);

  assert.equal(validateProxyTargetUrl("http://localhost/admin").valid, false);
  assert.equal(
    validateProxyTargetUrl("http://169.254.169.254/latest/meta-data/").valid,
    false
  );
  assert.equal(validateProxyTargetUrl("http://metadata.google.internal/").valid, false);
  assert.equal(validateProxyTargetUrl("https://example.com:8080/api").valid, false);
  assert.equal(validateProxyTargetUrl("https://user:pass@example.com/api").valid, false);
  assert.equal(validateProxyTargetUrl("file:///etc/passwd").valid, false);
  assert.equal(validateProxyTargetUrl("https://api.github.com/zen").valid, true);

  assert.equal(validateProxyMethod("GET"), "GET");
  assert.equal(validateProxyMethod("TRACE"), null);

  const cleanHeaders = sanitizeOutboundHeaders({
    Accept: "application/json",
    Host: "evil.internal",
    Cookie: "session=ramupod",
    "X-Forwarded-For": "127.0.0.1",
    "Proxy-Authorization": "Basic xxx",
    "CF-Connecting-IP": "1.2.3.4",
    "X-Custom": "ok\r\nInjected: bad",
  });
  assert.deepEqual(cleanHeaders, {
    Accept: "application/json",
    "X-Custom": "okInjected: bad",
  });

  const sameOriginHeaders = new Headers({
    origin: "https://ramupod.com",
    "sec-fetch-site": "same-origin",
  });
  assert.equal(
    isAllowedProxyOrigin(sameOriginHeaders, "https://ramupod.com/api/api-client/proxy"),
    true
  );

  const crossOriginHeaders = new Headers({
    origin: "https://evil.example",
    "sec-fetch-site": "cross-site",
  });
  assert.equal(
    isAllowedProxyOrigin(crossOriginHeaders, "https://ramupod.com/api/api-client/proxy"),
    false
  );

  const defaults = loadProxyConfig({});
  assert.equal(defaults.enabled, false);
  assert.equal(defaults.maxRequestsPerMinute, 20);
  assert.equal(defaults.maxRequestsPerDay, 200);
  assert.equal(defaults.maxConcurrentPerIp, 3);
  assert.equal(defaults.timeoutMs, 15_000);
  assert.equal(defaults.maxRequestBodyBytes, 1_048_576);
  assert.equal(defaults.maxResponseBodyBytes, 5_242_880);
});
