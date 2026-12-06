import { parseTree } from "jsonc-parser";
import { parseEnv, stringifyEnv } from "./env.ts";
import {
  parseStructuredConfig,
  stringifyStructuredConfig,
  validateConfigInput,
  validateConfigOutput,
  yamlFormattingWarning,
  type Conversion,
} from "./yaml.ts";

export type ConfigFormat = "json" | "yaml" | "env";

export function convertConfig(
  input: string,
  from: ConfigFormat,
  to: ConfigFormat
): Conversion {
  validateConfigInput(input);
  const value = from === "env" ? parseEnv(input) : parseStructuredConfig(input, from);

  if (from === "json" && to === "env") {
    const root = parseTree(input);
    if (root?.type === "object") {
      const keys = root.children?.map((property) => property.children?.[0].value) ?? [];
      if (new Set(keys).size !== keys.length)
        throw new Error("Remove duplicate JSON keys before converting to .env.");
    }
  }

  const output =
    to === "env" ? stringifyEnv(value) : stringifyStructuredConfig(value, to);
  validateConfigOutput(output);

  const warnings: string[] = [];
  if (from === "yaml") warnings.push(yamlFormattingWarning);
  if (from === "env")
    warnings.push(
      ".env values stay strings. Comments and export prefixes are omitted. Variable references stay literal."
    );
  if (to === "env" && from !== "env")
    warnings.push(
      "Numbers and booleans become strings in .env. Quoting follows Node-style dotenv rules."
    );
  return { output, warnings };
}
