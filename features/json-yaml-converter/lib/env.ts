const keyPattern = /^[A-Za-z_][A-Za-z0-9_]*$/;
const assignment = /^[ \t]*(?:export[ \t]+)?([A-Za-z_][A-Za-z0-9_]*)[ \t]*=[ \t]*/;
const quotes = ["'", '"', "\x60"];

export function parseEnv(input: string): Record<string, string> {
  const lines = input.replace(/^\uFEFF/, "").split(/\r?\n/);
  const variables = new Map<string, string>();
  for (let row = 0; row < lines.length; row++) {
    const line = lines[row];
    if (!line.trim() || /^[ \t]*#/.test(line)) continue;
    const match = assignment.exec(line);
    const start = row + 1;
    if (!match) throw new Error("Expected a KEY=value assignment on line " + start + ".");
    const key = match[1];
    if (variables.has(key))
      throw new Error("Duplicate environment variable on line " + start + ".");

    const raw = line.slice(match[0].length);
    const quote = raw[0];
    if (!quotes.includes(quote)) {
      variables.set(key, raw.split("#", 1)[0].trim());
      continue;
    }

    const parts: string[] = [];
    let remaining = raw.slice(1);
    let end = remaining.indexOf(quote);
    while (end === -1 && row + 1 < lines.length) {
      parts.push(remaining);
      remaining = lines[++row];
      end = remaining.indexOf(quote);
    }
    if (end === -1) throw new Error("Unclosed quoted value on line " + start + ".");
    if (!/^[ \t]*(?:#.*)?$/.test(remaining.slice(end + 1)))
      throw new Error("Unexpected text after a quoted value on line " + (row + 1) + ".");
    parts.push(remaining.slice(0, end));
    const value = parts.join("\n");
    variables.set(key, quote === '"' ? value.replace(/\\n/g, "\n") : value);
  }
  if (!variables.size) throw new Error("Enter at least one environment variable.");
  return Object.fromEntries(variables);
}

function quoteEnvValue(value: string, line: number) {
  if (/[\0\r]/.test(value))
    throw new Error(
      "A value contains a null or carriage-return character at entry " + line + "."
    );
  if (/^[A-Za-z0-9_./:@%+,-]*$/.test(value)) return value;

  const quote = quotes.find(
    (candidate) =>
      !value.includes(candidate) && (candidate !== '"' || !value.includes("\\n"))
  );
  if (!quote)
    throw new Error(
      "A value cannot be quoted losslessly at entry " +
        line +
        ". Use JSON or YAML for this value."
    );
  return quote + value + quote;
}

export function stringifyEnv(value: unknown): string {
  if (value === null || typeof value !== "object" || Array.isArray(value))
    throw new Error(
      "To convert to .env, use a flat object with environment variable names."
    );

  const entries = Object.entries(value);
  if (!entries.length) throw new Error("Enter at least one environment variable.");
  return entries
    .map(([key, entry], index) => {
      const line = index + 1;
      if (!keyPattern.test(key))
        throw new Error(
          "Invalid environment variable name at entry " +
            line +
            ". Use letters, digits, and underscores, starting with a letter or underscore."
        );
      if (
        typeof entry !== "string" &&
        typeof entry !== "number" &&
        typeof entry !== "boolean"
      )
        throw new Error(
          "Use a string, number, or boolean at entry " +
            line +
            ". .env cannot preserve arrays, nested objects, or null."
        );
      return key + "=" + quoteEnvValue(String(entry), line) + "\n";
    })
    .join("");
}
