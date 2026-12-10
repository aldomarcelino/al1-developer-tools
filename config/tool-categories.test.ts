import assert from "node:assert/strict";
import test from "node:test";
import categories from "./tool-categories.json" with { type: "json" };
import tools from "./tools.json" with { type: "json" };
import { toolIcons } from "../components/cummon/tool-icons.ts";

test("the directory has ordered categories and every tool belongs to at least one valid category", () => {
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
    if ("secondaryCategories" in tool && tool.secondaryCategories !== undefined) {
      assert.ok(Array.isArray(tool.secondaryCategories), `${tool.slug}: secondaryCategories must be an array`);
      assert.equal(
        new Set(tool.secondaryCategories).size,
        tool.secondaryCategories.length,
        `${tool.slug}: duplicate secondaryCategories`
      );
      for (const secondary of tool.secondaryCategories) {
        assert.ok(names.includes(secondary), `${tool.slug}: unknown secondary category ${secondary}`);
        assert.notEqual(secondary, tool.category, `${tool.slug}: secondary category duplicates primary`);
      }
    }
  }
});
