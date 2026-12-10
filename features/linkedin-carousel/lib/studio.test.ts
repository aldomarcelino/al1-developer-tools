import assert from "node:assert/strict";
import { test } from "node:test";
import { parseContent, readingStats } from "./content.ts";
import {
  captionText,
  cloneSlide,
  makeSlide,
  moveSlide,
  validateProject,
  validDimensions,
} from "./project.ts";
import { startProject, templates } from "./templates.ts";

test("Markdown splitting retains body text and fenced code indentation", () => {
  const text =
    "# Akar masalah\n\nCoba **satu** hal, lalu lanjutkan. 👋\n===\n## Code\n\n```ts\n  const x = 1;\n  // keep --- inside code\n```";
  const slides = parseContent(text, "smart");
  assert.equal(slides.length, 2);
  assert.equal(slides[0].title, "Akar masalah");
  assert.equal(slides[0].body, "Coba **satu** hal, lalu lanjutkan. 👋");
  assert.equal(slides[1].layout, "code");
  assert.equal(slides[1].language, "typescript");
  assert.match(slides[1].code, /^  const/);
  assert.equal(parseContent("First\n\nSecond", "paragraphs").length, 2);
  assert.equal(parseContent("Text\n---\nMore", "separators").length, 2);
  assert.equal(parseContent("Text\n<!-- slide -->\nMore", "manual").length, 2);
});

test("versioned projects round-trip all templates, keep content, and reject unsafe images and duplicate IDs", () => {
  for (const template of templates) {
    const project = startProject("id", template, true);
    assert.equal(project.slides.length, 4);
    assert.deepEqual(validateProject(JSON.parse(JSON.stringify(project))), project);
  }
  const project = startProject("en");
  const image = { data: "data:image/svg+xml;base64,PHN2Zz4=", width: 1, height: 1 };
  assert.throws(
    () => validateProject({ ...project, brand: { ...project.brand, logo: image } }),
    /invalid-project/
  );
  assert.throws(
    () => validateProject({ ...project, slides: [project.slides[0], project.slides[0]] }),
    /invalid-project/
  );
  assert.throws(
    () =>
      validateProject({
        ...project,
        theme: { ...project.theme, text: "url(javascript:1)" },
      }),
    /invalid-project/
  );
  assert.throws(() => validateProject({ ...project, width: 2500 }), /invalid-project/);
  assert.equal(validDimensions(1080, 1350), true);
  assert.equal(validDimensions(2400, 2400), false);
});

test("slide operations preserve explicit order and assign distinct IDs", () => {
  const slides = [
    makeSlide("cover"),
    makeSlide("code", { code: "  const x = 1;" }),
    makeSlide("cta"),
  ];
  assert.deepEqual(
    moveSlide(slides, 2, 0).map(({ layout }) => layout),
    ["cta", "cover", "code"]
  );
  assert.equal(moveSlide(slides, 0, -1), slides);
  const clone = cloneSlide(slides[1]);
  assert.notEqual(clone.id, slides[1].id);
  assert.equal(clone.code, slides[1].code);
  assert(readingStats(slides).words > 0);
  const project = startProject("id");
  assert.equal(
    captionText({ ...project, hook: "Halo", caption: "isi", hashtags: "#Ramupod" }),
    "Halo\n\nisi\n\n#Ramupod"
  );
});
