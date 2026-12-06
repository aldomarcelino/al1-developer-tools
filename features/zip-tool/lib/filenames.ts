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

export function previewNames(names: readonly string[], options: RenameOptions) {
  const width = Math.max(2, String(names.length).length);
  const proposed = names.map((name, index) => {
    const dot = name.lastIndexOf(".");
    const extension = dot > 0 ? name.slice(dot) : "";
    const stem = extension ? name.slice(0, dot) : name;
    const replaced = options.find
      ? stem.replaceAll(options.find, () => options.replacement)
      : stem;
    const number = options.numbered ? String(index + 1).padStart(width, "0") + "-" : "";
    return options.prefix + number + replaced + options.suffix + extension;
  });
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

export function entryPath(filename: string, directory: boolean) {
  const path = (directory ? filename.replace(/\/$/, "") : filename).split("/");
  return path.length <= 24 && path.every(isPortableFilename) ? path : undefined;
}
