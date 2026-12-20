function tokenizePath(expr: string): string[] {
  const trimmed = expr.trim();
  if (!trimmed.startsWith("$")) {
    throw new Error("JSONPath expression must start with '$'.");
  }
  const rest = trimmed.slice(1);
  const tokens: string[] = [];
  let i = 0;

  while (i < rest.length) {
    if (rest[i] === "." && rest[i + 1] === ".") {
      tokens.push("..");
      i += 2;
      const start = i;
      while (i < rest.length && rest[i] !== "." && rest[i] !== "[") i++;
      if (i > start) tokens.push(rest.slice(start, i));
    } else if (rest[i] === ".") {
      i++;
      const start = i;
      while (i < rest.length && rest[i] !== "." && rest[i] !== "[") i++;
      if (i > start) tokens.push(rest.slice(start, i));
    } else if (rest[i] === "[") {
      const close = rest.indexOf("]", i);
      if (close === -1) throw new Error("Unclosed '[' in JSONPath expression.");
      tokens.push(`[${rest.slice(i + 1, close).trim()}]`);
      i = close + 1;
    } else {
      const start = i;
      while (i < rest.length && rest[i] !== "." && rest[i] !== "[") i++;
      tokens.push(rest.slice(start, i));
    }
  }
  return tokens;
}

function collectRecursive(node: unknown, key: string | null, results: unknown[]) {
  if (node === null || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const item of node) {
      if (key === null) results.push(item);
      collectRecursive(item, key, results);
    }
    return;
  }
  const obj = node as Record<string, unknown>;
  for (const [k, v] of Object.entries(obj)) {
    if (key === null || key === "*" || k === key) {
      results.push(v);
    }
    collectRecursive(v, key, results);
  }
}

export function evaluateJsonPath(data: unknown, expression: string): unknown[] {
  const tokens = tokenizePath(expression);
  let current: unknown[] = [data];

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    const next: unknown[] = [];

    if (token === "..") {
      const targetKey =
        tokens[i + 1] && !tokens[i + 1].startsWith("[") ? tokens[++i] : null;
      for (const node of current) {
        collectRecursive(node, targetKey, next);
      }
      current = next;
      continue;
    }

    if (token === "*") {
      for (const node of current) {
        if (Array.isArray(node)) next.push(...node);
        else if (node && typeof node === "object") next.push(...Object.values(node));
      }
      current = next;
      continue;
    }

    if (token.startsWith("[") && token.endsWith("]")) {
      const inner = token.slice(1, -1).trim();
      if (inner === "*") {
        for (const node of current) {
          if (Array.isArray(node)) next.push(...node);
          else if (node && typeof node === "object") next.push(...Object.values(node));
        }
      } else if (/^-?\d+$/.test(inner)) {
        const idx = Number(inner);
        for (const node of current) {
          if (Array.isArray(node)) {
            const actual = idx < 0 ? node.length + idx : idx;
            if (actual >= 0 && actual < node.length) next.push(node[actual]);
          }
        }
      } else if (inner.includes(":")) {
        const [sRaw, eRaw] = inner.split(":");
        const start = sRaw ? Number(sRaw) : 0;
        const end = eRaw ? Number(eRaw) : undefined;
        for (const node of current) {
          if (Array.isArray(node)) next.push(...node.slice(start, end));
        }
      } else {
        const key = inner.replace(/^['"]|['"]$/g, "");
        for (const node of current) {
          if (node && typeof node === "object" && !Array.isArray(node) && key in node) {
            next.push((node as Record<string, unknown>)[key]);
          }
        }
      }
      current = next;
      continue;
    }

    for (const node of current) {
      if (node && typeof node === "object" && !Array.isArray(node) && token in node) {
        next.push((node as Record<string, unknown>)[token]);
      }
    }
    current = next;
  }

  return current;
}

export function inferJsonSchema(value: unknown, isRoot = true): Record<string, unknown> {
  const base: Record<string, unknown> = isRoot
    ? { $schema: "https://json-schema.org/draft/2020-12/schema" }
    : {};

  if (value === null) return { ...base, type: "null" };
  if (typeof value === "boolean") return { ...base, type: "boolean" };
  if (typeof value === "number") {
    return { ...base, type: Number.isInteger(value) ? "integer" : "number" };
  }
  if (typeof value === "string") {
    if (/^\d{4}-\d{2}-\d{2}T/.test(value))
      return { ...base, type: "string", format: "date-time" };
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))
      return { ...base, type: "string", format: "email" };
    return { ...base, type: "string" };
  }
  if (Array.isArray(value)) {
    return {
      ...base,
      type: "array",
      items: value.length > 0 ? inferJsonSchema(value[0], false) : {},
    };
  }
  if (typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const properties: Record<string, unknown> = {};
    const required: string[] = [];
    for (const [k, v] of Object.entries(obj)) {
      properties[k] = inferJsonSchema(v, false);
      if (v !== null && v !== undefined) required.push(k);
    }
    return {
      ...base,
      type: "object",
      properties,
      ...(required.length > 0 ? { required } : {}),
    };
  }
  return base;
}
