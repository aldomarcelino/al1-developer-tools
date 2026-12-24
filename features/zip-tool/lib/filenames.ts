const deviceName = /^(?:con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i;
const invalidCharacters = /[<>:"/\\|?*\p{Cc}\u202a-\u202e\u2066-\u2069]/u;

export function isPortableFilename(name: string) {
  return (
    !!name &&
    name.length <= 255 &&
    !/[ .]$/.test(name) &&
    !invalidCharacters.test(name) &&
    !deviceName.test(name) &&
    new TextEncoder().encode(name).length <= 255
  );
}

export function filenameKey(name: string) {
  return name.normalize("NFC").toLowerCase();
}

export type RenameOptions = {
  prefix: string;
  suffix: string;
  find: string;
  replacement: string;
  numbered: boolean;
};

export const initialRename: RenameOptions = {
  prefix: "",
  suffix: "",
  find: "",
  replacement: "",
  numbered: false,
};

export function applyRenameRule(
  name: string,
  options: RenameOptions,
  index: number,
  width: number
) {
  const dot = name.lastIndexOf(".");
  const extension = dot > 0 ? name.slice(dot) : "";
  const stem = extension ? name.slice(0, dot) : name;
  const replaced = options.find
    ? stem.replaceAll(options.find, () => options.replacement)
    : stem;
  const number = options.numbered ? String(index + 1).padStart(width, "0") + "-" : "";
  return options.prefix + number + replaced + options.suffix + extension;
}

export function previewNames(names: readonly string[], options: RenameOptions) {
  const width = Math.max(2, String(names.length).length);
  const proposed = names.map((name, index) =>
    applyRenameRule(name, options, index, width)
  );
  const counts = new Map<string, number>();
  for (const name of proposed) {
    const key = filenameKey(name);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return proposed.map((name) => ({
    name,
    error: !isPortableFilename(name)
      ? "Choose a valid filename."
      : (counts.get(filenameKey(name)) ?? 0) > 1
        ? "This filename is used more than once."
        : "",
  }));
}

export type ResolvedArchiveEntry = {
  /** Parent directory segments (empty array for root-level files). */
  dir: string[];
  /** Original basename (or full filename if unsupported/directory). */
  originalBase: string;
  /** Proposed basename (only editable when `editable` is true). */
  name: string;
  /** Resolved full path segments when valid for extraction. */
  fullPath?: string[];
  editable: boolean;
  changed: boolean;
  overridden: boolean;
  error: string;
};

export function resolveArchiveEntryNames(
  items: readonly { path?: string[]; issue?: string; directory: boolean }[],
  options: RenameOptions,
  overrides: Readonly<Record<number, string>> = {}
): ResolvedArchiveEntry[] {
  const fileIndices = items
    .map((item, idx) => (!item.directory && !item.issue && item.path ? idx : -1))
    .filter((idx) => idx >= 0);
  const width = Math.max(2, String(fileIndices.length).length);
  const orderMap = new Map(fileIndices.map((idx, order) => [idx, order]));

  const draft = items.map((item, idx) => {
    if (item.directory || item.issue || !item.path) {
      return {
        dir: item.path ? item.path.slice(0, -1) : [],
        originalBase: item.path?.at(-1) ?? "",
        name: item.path?.at(-1) ?? "",
        fullPath: item.path,
        editable: false,
        changed: false,
        overridden: false,
      };
    }

    const dir = item.path.slice(0, -1);
    const originalBase = item.path[item.path.length - 1];
    const hasOverride = Object.hasOwn(overrides, idx);
    const order = orderMap.get(idx) ?? 0;
    const name = hasOverride
      ? overrides[idx]
      : applyRenameRule(originalBase, options, order, width);

    return {
      dir,
      originalBase,
      name,
      fullPath: [...dir, name],
      editable: true,
      changed: name !== originalBase,
      overridden: hasOverride,
    };
  });

  // Track full-path collisions across all supported files and directories.
  const counts = new Map<string, number>();
  for (const entry of draft) {
    if (!entry.fullPath) continue;
    if (entry.editable && !isPortableFilename(entry.name)) continue;
    const key = filenameKey(entry.fullPath.join("/"));
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  return draft.map((entry) => {
    if (!entry.editable || !entry.fullPath) return { ...entry, error: "" };
    const invalid = !isPortableFilename(entry.name);
    const duplicate =
      !invalid && (counts.get(filenameKey(entry.fullPath.join("/"))) ?? 0) > 1;
    return {
      ...entry,
      error: invalid
        ? "Choose a valid filename."
        : duplicate
          ? "This filename is used more than once."
          : "",
    };
  });
}

export function entryPath(filename: string, directory: boolean) {
  const path = (directory ? filename.replace(/\/$/, "") : filename).split("/");
  return path.length <= 24 && path.every(isPortableFilename) ? path : undefined;
}
