import assert from "node:assert/strict";
import test from "node:test";
import categories from "./tool-categories.json" with { type: "json" };
import tools from "./tools.json" with { type: "json" };

test("category pages cover every available tool exactly once without empty collections", () => {
  const names = categories.map((category) => category.name);
  const slugs = categories.map((category) => category.slug);
  assert.ok(categories.length <= 9, "Homepage supports at most nine categories");
  assert.equal(new Set(names).size, names.length);
  assert.equal(new Set(slugs).size, slugs.length);
  for (const category of categories) {
    assert.match(category.slug, /^[a-z]+(?:-[a-z]+)*$/);
    assert.ok(category.title && category.description);
    assert.ok(
      tools.some((tool) => tool.category === category.name && tool.status === "available")
    );
  }
  for (const tool of tools.filter((tool) => tool.status === "available")) {
    assert.equal(names.filter((name) => name === tool.category).length, 1, tool.slug);
  }
});
