import test from "node:test";
import assert from "node:assert/strict";
import { contentSecurityPolicy } from "./csp.ts";

test("production script policy uses nonces and rejects inline event handlers", () => {
  const policy = contentSecurityPolicy("abcDEF0123+/=");
  const script = policy.split(";").find((part) => part.trim().startsWith("script-src "))!;
  assert.match(script, /'nonce-abcDEF0123\+\/='/);
  assert.match(script, /'strict-dynamic'/);
  assert.ok(!script.includes("unsafe-inline") && !script.includes("unsafe-eval"));
  assert.match(policy, /script-src-attr 'none'/);
  assert.match(policy, /worker-src 'self' blob:/);
});

test("static assets do not receive a fixed nonce; eval is development only", () => {
  assert.ok(!contentSecurityPolicy().includes("nonce-"));
  assert.ok(!contentSecurityPolicy().includes("unsafe-eval"));
  assert.ok(contentSecurityPolicy("abc", true).includes("unsafe-eval"));
  assert.throws(() => contentSecurityPolicy("x'; script-src *"), /Invalid/);
});

test("locally recorded video blobs can play without allowing remote media", () => {
  const directive = contentSecurityPolicy("testNonce")
    .split(";")
    .find((p) => p.trim().startsWith("media-src "))
    ?.trim();
  assert.equal(directive, "media-src 'self' blob:");
});

test("the dedicated LaTeX frame allows its WebAssembly runtime while main pages stay protected", () => {
  const frame = contentSecurityPolicy("abc", false, true);
  assert.match(frame, /script-src 'self' 'nonce-abc' blob: 'wasm-unsafe-eval'/);
  assert.match(frame, /connect-src 'self' blob: https:\/\/packages\.siglum\.org/);
  assert.match(frame, /frame-ancestors 'self'/);
  assert.ok(!frame.includes(" 'unsafe-eval'"));
  const main = contentSecurityPolicy("abc");
  assert.match(main, /frame-ancestors 'none'/);
  assert.doesNotMatch(main, /packages\.siglum\.org|wasm-unsafe-eval/);
});
