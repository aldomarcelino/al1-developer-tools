import assert from "node:assert/strict";
import test from "node:test";
import indonesianGuides from "../../seo/tool-guides-id.json" with { type: "json" };
import { toolGuides } from "../../seo/tool-guides.ts";
import { loadDictionary } from "./index.ts";

function messagePlaceholders(messages: object, prefix = ""): [string, string[]][] {
  return Object.entries(messages).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") {
      assert.ok(value.trim(), `${path} is empty`);
      return [[path, (value.match(/\{[\w-]+\}/g) ?? []).sort()]];
    }
    return messagePlaceholders(value, path);
  });
}

test("both dictionaries provide the same message keys and interpolation parameters", async () => {
  const [english, indonesian] = await Promise.all([loadDictionary("en"), loadDictionary("id")]);
  assert.deepEqual(
    Object.fromEntries(messagePlaceholders(indonesian)),
    Object.fromEntries(messagePlaceholders(english))
  );
});

test("every tool guide has Indonesian instructions and limits", () => {
  assert.deepEqual(Object.keys(indonesianGuides).sort(), Object.keys(toolGuides).sort());
  for (const [slug, guide] of Object.entries(indonesianGuides)) {
    assert.equal(guide.steps.length, 3, slug);
    for (const text of [...guide.steps, guide.note]) assert.ok(text.trim(), slug);
  }
});
