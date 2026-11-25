import test from "node:test";
import assert from "node:assert/strict";
import { parseStringifiedHtml } from "./parse-stringified-html.ts";

test("parses double-quoted JSON-stringified HTML", () => {
  const input = '"<div class=\\"card\\">\\n  <h1>Hello</h1>\\n</div>"';
  assert.equal(parseStringifiedHtml(input), '<div class="card">\n  <h1>Hello</h1>\n</div>');
});

test("parses JSON-stringified HTML with unicode escapes like \\u003c", () => {
  const input = '"\\u003cdiv\\u003eHi\\u003c/div\\u003e"';
  assert.equal(parseStringifiedHtml(input), "<div>Hi</div>");
});

test("parses single-quoted JS-stringified HTML", () => {
  const input = "'<p class=\"lead\">Test</p>\\n<span>Ok</span>'";
  assert.equal(parseStringifiedHtml(input), '<p class="lead">Test</p>\n<span>Ok</span>');
});

test("parses unquoted escaped HTML snippet copied from inside JSON", () => {
  const input = '<div class=\\"box\\">\\n  <p>Content</p>\\n</div>';
  assert.equal(parseStringifiedHtml(input), '<div class="box">\n  <p>Content</p>\n</div>');
});

test("returns null for normal unescaped HTML", () => {
  const input = '<div class="card">\n  <h1>Hello</h1>\n</div>';
  assert.equal(parseStringifiedHtml(input), null);
});

test("returns null for plain non-HTML stringified text", () => {
  assert.equal(parseStringifiedHtml('"hello\\nworld"'), null);
});
