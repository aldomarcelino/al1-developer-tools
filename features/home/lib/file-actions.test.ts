import assert from "node:assert/strict";
import test from "node:test";
import { availableTools } from "../../../config/tools.ts";
import { getFileRoute } from "./file-actions.ts";

test("smart file routing offers compatible actions and uses available tool routes", () => {
  const cases = [
    [
      "document.PDF",
      "",
      ["pdf-editor", "pdf-compressor", "pdf-merge-split", "pdf-to-image"],
    ],
    ["photo.HEIC", "", ["heic-to-jpg"]],
    [
      "data.json",
      "",
      [
        "json-formatter",
        "csv-json-converter",
        "json-yaml-converter",
        "json-to-typescript",
      ],
    ],
    ["data.csv", "", ["csv-json-converter"]],
    ["data.tsv", "", ["csv-json-converter"]],
    ["settings.yaml", "", ["json-yaml-converter"]],
    ["recording.mp4", "", ["screen-recorder"]],
    ["archive.zip", "", ["zip-tool", "hash-generator"]],
    [".env.local", "", ["json-yaml-converter"]],
    ["photo.webp", "", ["image-compressor", "image-resizer"]],
    [
      "download",
      "application/pdf",
      ["pdf-editor", "pdf-compressor", "pdf-merge-split", "pdf-to-image"],
    ],
    ["unknown", "application/octet-stream", ["hash-generator"]],
  ] as const;
  for (const [name, type, expected] of cases) {
    const { actions } = getFileRoute({ name, type });
    assert.deepEqual(
      actions.map(({ tool }) => tool),
      expected,
      name
    );
    assert.ok(
      actions.every(({ tool }) => availableTools.some(({ slug }) => slug === tool)),
      name
    );
  }
});

test("smart file routing supplies the conversion mode for each dataset", () => {
  for (const [filename, tool, mode] of [
    ["data.csv", "csv-json-converter", "csv-to-json"],
    ["data.tsv", "csv-json-converter", "tsv-to-json"],
    ["data.json", "csv-json-converter", "json-to-csv"],
    ["data.json", "json-yaml-converter", "json-to-yaml"],
    ["data.yml", "json-yaml-converter", "yaml-to-json"],
    [".env.production", "json-yaml-converter", "env-to-json"],
  ] as const) {
    assert.equal(
      getFileRoute({ name: filename, type: "" }).actions.find(
        (action) => action.tool === tool
      )?.mode,
      mode
    );
  }
});
