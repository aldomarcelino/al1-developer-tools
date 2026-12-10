import assert from "node:assert/strict";
import test from "node:test";
import { audienceToolkits, findAudienceToolkit } from "./audiences.ts";
import { tools } from "./tools.ts";

test("audience toolkits reference valid available tools without duplicates or cross-toolkit overlap", () => {
  const available = new Set(
    tools.filter((tool) => tool.status === "available").map((tool) => tool.slug)
  );
  const seenAcrossToolkits = new Map<string, string>();

  assert.equal(audienceToolkits.length, 4);

  for (const audience of audienceToolkits) {
    assert.ok(
      audience.tools.length >= 6,
      `${audience.slug} should list at least 6 tools`
    );
    assert.equal(
      new Set(audience.toolSlugs).size,
      audience.toolSlugs.length,
      `${audience.slug} has duplicate toolSlugs`
    );

    const toolkitSet = new Set(audience.toolSlugs);
    for (const slug of audience.toolSlugs) {
      assert.ok(
        available.has(slug),
        `${audience.slug} references unavailable tool ${slug}`
      );
      const previousOwner = seenAcrossToolkits.get(slug);
      assert.equal(
        previousOwner,
        undefined,
        `Tool ${slug} is duplicated across toolkits (${previousOwner} and ${audience.slug})`
      );
      seenAcrossToolkits.set(slug, audience.slug);
    }

    for (const workflow of audience.workflows) {
      for (const step of workflow.steps) {
        assert.ok(
          available.has(step.slug),
          `${audience.slug} workflow references unavailable tool ${step.slug}`
        );
        assert.ok(
          toolkitSet.has(step.slug),
          `${audience.slug} workflow step ${step.slug} must belong to ${audience.slug}`
        );
      }
    }
  }
});

test("findAudienceToolkit resolves known slugs and returns undefined for unknown", () => {
  assert.equal(findAudienceToolkit("students")?.slug, "students");
  assert.equal(findAudienceToolkit("job-seekers")?.slug, "job-seekers");
  assert.equal(findAudienceToolkit("creators")?.slug, "creators");
  assert.equal(findAudienceToolkit("developers")?.slug, "developers");
  assert.equal(findAudienceToolkit("unknown"), undefined);
});
