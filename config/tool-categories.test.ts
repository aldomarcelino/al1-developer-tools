import assert from "node:assert/strict";
import test from "node:test";
import categories from "./tool-categories.json" with { type: "json" };
import tools from "./tools.json" with { type: "json" };
import { toolIcons } from "../components/cummon/tool-icons.ts";

test("the directory has ordered categories and every tool belongs to exactly one", () => {
  const names = categories.map((category) => category.name);
  const slugs = categories.map((category) => category.slug);
  assert.deepEqual(
    categories.map(({ filterLabel }) => filterLabel),
    [
      "Images",
      "PDF",
      "Data",
      "Developer",
      "Text",
      "Design",
      "Career",
      "Files",
      "Utilities",
      "Business",
      "Social",
      "Security",
      "Media",
    ]
  );
  assert.equal(new Set(names).size, names.length);
  assert.equal(new Set(slugs).size, slugs.length);
  for (const category of categories) {
    assert.match(category.slug, /^[a-z]+(?:-[a-z]+)*$/);
    assert.ok(category.title && category.description);
    assert.ok(Object.hasOwn(toolIcons, category.icon), category.slug);
  }
  for (const tool of tools) {
    assert.equal(names.filter((name) => name === tool.category).length, 1, tool.slug);
  }
});
