import assert from "node:assert/strict";
import test from "node:test";
import { parseEnv as parseNodeEnv } from "node:util";
import { convertConfig } from "./config-format.ts";
import { parseEnv } from "./env.ts";

test("dotenv preserves string IDs, comments inside quotes, multiline values and literal references", () => {
  const input = [
    "# settings",
    "export ID=0012 # comment",
    'SECRET="a # b"',
    'MESSAGE="hello\\nworld"',
    "ORIGIN=\${APP_ORIGIN}",
    "EMPTY=",
  ].join("\r\n");
  const expected = {
    ID: "0012",
    SECRET: "a # b",
    MESSAGE: "hello\nworld",
    ORIGIN: "\${APP_ORIGIN}",
    EMPTY: "",
  };
  const json = convertConfig(input, "env", "json").output;
  assert.deepEqual(JSON.parse(json), expected);
  const yaml = convertConfig(input, "env", "yaml").output;
  assert.deepEqual(JSON.parse(convertConfig(yaml, "yaml", "json").output), expected);
  assert.deepEqual(parseEnv(convertConfig(input, "env", "env").output), expected);
});

test("structured configuration writes dotenv that can be read without losing scalar values", () => {
  const value = {
    APP_PORT: 3000,
    FEATURE_ENABLED: false,
    DOUBLE: "'a quoted value'",
    MULTILINE: "a\nb",
    LITERAL: "\\n",
  };
  const json = JSON.stringify(value);
  const env = convertConfig(json, "json", "env").output;
  const expected = Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [key, String(entry)])
  );
  assert.deepEqual({ ...parseNodeEnv(env) }, expected);
  assert.deepEqual(parseEnv(env), expected);
  assert.equal(convertConfig("PORT: 3000", "yaml", "env").output, "PORT=3000\n");
});

test("dotenv rejects invalid or ambiguous assignments and non-flat data", () => {
  assert.throws(() => parseEnv("NAME=a\nNAME=b"), /Duplicate.*line 2/);
  assert.throws(() => parseEnv("API-KEY=test"), /line 1/);
  assert.throws(() => parseEnv('NAME="missing'), /Unclosed/);
  assert.throws(() => parseEnv('NAME="a" invalid'), /Unexpected/);
  assert.throws(() => convertConfig('{"A": []}', "json", "env"), /arrays/);
  assert.throws(() => convertConfig('{"A":1,"A":2}', "json", "env"), /duplicate JSON/);
  assert.throws(() => convertConfig("NAME: null", "yaml", "env"), /null/);
});
