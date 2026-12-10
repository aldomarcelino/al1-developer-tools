export const maxSlides = 60;
export const maxElements = 16;
export const maxBackupBytes = 32_000_000;
export const linkedInPdfBytes = 100_000_000;
export const layouts = [
  "cover",
  "text",
  "numbered",
  "bullets",
  "quote",
  "stat",
  "comparison",
  "code",
  "image",
  "checklist",
  "process",
  "cta",
  "blank",
] as const;
export type Layout = (typeof layouts)[number];
export const fonts = [
  "sans",
  "serif",
  "mono",
  "geometric",
  "condensed",
  "professional",
] as const;
export type Font = (typeof fonts)[number];
export const shapes = [
  "rectangle",
  "rounded",
  "circle",
  "ellipse",
  "triangle",
  "line",
  "arrow",
  "semicircle",
  "star",
  "pill",
] as const;
export const symbols = ["check", "spark", "arrow", "code", "book", "chart"] as const;
export const patterns = ["none", "dots", "grid"] as const;
export const variantNames = [
  "pop",
  "editorial",
  "terminal",
  "clean",
  "dark",
  "bento",
  "profile",
  "data",
  "notes",
  "contrast",
] as const;
export const codeLanguages = [
  "plain",
  "javascript",
  "typescript",
  "python",
  "html",
  "css",
  "json",
  "sql",
  "bash",
  "java",
  "go",
] as const;
export const dimensions = [
  { label: "4:5", width: 1080, height: 1350 },
  { label: "1:1", width: 1080, height: 1080 },
  { label: "3:4", width: 1080, height: 1440 },
  { label: "9:16", width: 1080, height: 1920 },
  { label: "16:9", width: 1920, height: 1080 },
] as const;

export type Theme = {
  background: string;
  text: string;
  primary: string;
  secondary: string;
  accent: string;
  border: string;
  font: Font;
  bodyFont: Font;
  scale: number;
  lineHeight: number;
  tracking: number;
  radius: number;
  spacing: number;
  stroke: number;
  pattern: (typeof patterns)[number];
  variant: (typeof variantNames)[number];
};
export type Asset = { data: string; width: number; height: number };
export type Brand = {
  name: string;
  author: string;
  role: string;
  handle: string;
  site: string;
  photo: Asset | null;
  logo: Asset | null;
  footer: boolean;
  numbers: boolean;
  progress: boolean;
};
type Placement = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  locked: boolean;
  color: string;
  group?: string;
};
export type Element =
  | (Placement & { type: "shape"; shape: (typeof shapes)[number] })
  | (Placement & { type: "label"; value: string; font: Font })
  | (Placement & { type: "icon"; icon: (typeof symbols)[number] })
  | (Placement & {
      type: "chart";
      chart: "bar" | "line" | "donut" | "progress";
      value: string;
    });
export type Slide = {
  id: string;
  layout: Layout;
  title: string;
  subtitle: string;
  body: string;
  emphasis: string;
  notes: string;
  cta: string;
  code: string;
  language: (typeof codeLanguages)[number];
  filename: string;
  codeWrap: boolean;
  lineNumbers: boolean;
  tabWidth: number;
  highlighted: string;
  codeSize: number;
  codeDark: boolean;
  image: Asset | null;
  secondImage: Asset | null;
  imagePosition: "bottom" | "side" | "full";
  cropX: number;
  cropY: number;
  imageOpacity: number;
  imageRadius: number;
  align: "left" | "center" | "right";
  override: Partial<Theme>;
  hideFooter: boolean;
  hidden: boolean;
  elements: Element[];
};
export type Project = {
  version: 1;
  id: string;
  name: string;
  title: string;
  language: "en" | "id";
  width: number;
  height: number;
  template: string;
  theme: Theme;
  brand: Brand;
  slides: Slide[];
  caption: string;
  hook: string;
  postCta: string;
  hashtags: string;
  documentTitle: string;
  updated: number;
};

export function createId() {
  return crypto.randomUUID();
}
export const defaultBrand: Brand = {
  name: "",
  author: "",
  role: "",
  handle: "",
  site: "",
  photo: null,
  logo: null,
  footer: true,
  numbers: true,
  progress: false,
};
export function makeSlide(layout: Layout, data: Partial<Slide> = {}): Slide {
  return {
    id: createId(),
    layout,
    title: "",
    subtitle: "",
    body: "",
    emphasis: "",
    notes: "",
    cta: "",
    code: "",
    language: "plain",
    filename: "",
    codeWrap: true,
    lineNumbers: true,
    tabWidth: 2,
    highlighted: "",
    codeSize: 100,
    codeDark: true,
    image: null,
    secondImage: null,
    imagePosition: "bottom",
    cropX: 50,
    cropY: 50,
    imageOpacity: 100,
    imageRadius: 20,
    align: "left",
    override: {},
    hideFooter: false,
    hidden: false,
    elements: [],
    ...data,
  };
}
export function makeProject(
  language: Project["language"],
  theme: Theme,
  template: string,
  slides: Slide[]
): Project {
  return {
    version: 1,
    id: createId(),
    language,
    width: 1080,
    height: 1350,
    template,
    theme,
    brand: { ...defaultBrand },
    slides,
    name: language === "id" ? "Carousel tanpa judul" : "Untitled carousel",
    title: "",
    caption: "",
    hook: "",
    postCta: "",
    hashtags: "",
    documentTitle: "",
    updated: Date.now(),
  };
}
export function cloneSlide(slide: Slide): Slide {
  return {
    ...slide,
    id: createId(),
    elements: slide.elements.map((element) => ({ ...element, id: createId() })),
  };
}
export function moveSlide(slides: Slide[], from: number, to: number) {
  if (from === to || from < 0 || to < 0 || from >= slides.length || to >= slides.length)
    return slides;
  const next = slides.slice();
  next.splice(to, 0, next.splice(from, 1)[0]);
  return next;
}
export function validDimensions(width: number, height: number) {
  return (
    Number.isInteger(width) &&
    Number.isInteger(height) &&
    width >= 480 &&
    height >= 480 &&
    width <= 2400 &&
    height <= 2400 &&
    width * height <= 4_000_000
  );
}
export function captionText(project: Project) {
  return [project.hook, project.caption, project.postCta, project.hashtags]
    .map((part) => part.trim())
    .filter(Boolean)
    .join("\n\n");
}

const color = (value: unknown) =>
  typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
const text = (value: unknown, limit = 64000) =>
  typeof value === "string" && value.length <= limit;
const range = (value: unknown, min: number, max: number) =>
  typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
const on = (value: unknown) => typeof value === "boolean";
const object = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const member = (value: unknown, values: readonly string[]) =>
  typeof value === "string" && values.includes(value);
const fields = (
  value: Record<string, unknown>,
  names: string[],
  test: (value: unknown) => boolean
) => names.every((name) => test(value[name]));
function validAsset(value: unknown) {
  return (
    value === null ||
    (object(value) &&
      range(value.width, 1, 2400) &&
      range(value.height, 1, 2400) &&
      typeof value.data === "string" &&
      value.data.length < 3_000_000 &&
      /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value.data))
  );
}
const themeChecks: Record<keyof Theme, (value: unknown) => boolean> = {
  background: color,
  text: color,
  primary: color,
  secondary: color,
  accent: color,
  border: color,
  font: (value) => member(value, fonts),
  bodyFont: (value) => member(value, fonts),
  scale: (value) => range(value, 65, 155),
  lineHeight: (value) => range(value, 100, 170),
  tracking: (value) => range(value, -4, 12),
  radius: (value) => range(value, 0, 90),
  spacing: (value) => range(value, 4, 18),
  stroke: (value) => range(value, 0, 12),
  pattern: (value) => member(value, patterns),
  variant: (value) => member(value, variantNames),
};
function validTheme(value: unknown, partial = false) {
  if (!object(value)) return false;
  const keys = Object.keys(themeChecks) as (keyof Theme)[];
  return (
    Object.keys(value).every((key) => Object.hasOwn(themeChecks, key)) &&
    keys.every(
      (key) => (partial && !Object.hasOwn(value, key)) || themeChecks[key](value[key])
    )
  );
}
function validElement(value: unknown): value is Element {
  if (
    !object(value) ||
    !text(value.id, 100) ||
    !color(value.color) ||
    !on(value.locked) ||
    !range(value.x, 0, 100) ||
    !range(value.y, 0, 100) ||
    !range(value.width, 2, 100) ||
    !range(value.height, 2, 100) ||
    !range(value.rotation, -180, 180) ||
    !range(value.opacity, 0, 100) ||
    (value.group !== undefined && !text(value.group, 100))
  )
    return false;
  switch (value.type) {
    case "shape":
      return member(value.shape, shapes);
    case "label":
      return text(value.value, 1000) && member(value.font, fonts);
    case "icon":
      return member(value.icon, symbols);
    case "chart":
      return (
        member(value.chart, ["bar", "line", "donut", "progress"]) &&
        text(value.value, 500)
      );
    default:
      return false;
  }
}
function validSlide(value: unknown): value is Slide {
  if (!object(value) || !text(value.id, 100) || !member(value.layout, layouts))
    return false;
  return (
    fields(
      value,
      ["title", "subtitle", "body", "emphasis", "notes", "cta", "code", "filename"],
      (part) => text(part)
    ) &&
    text(value.highlighted, 500) &&
    range(value.tabWidth, 2, 8) &&
    range(value.codeSize, 65, 155) &&
    member(value.language, codeLanguages) &&
    fields(value, ["codeWrap", "lineNumbers", "codeDark", "hideFooter", "hidden"], on) &&
    fields(value, ["cropX", "cropY", "imageOpacity"], (part) => range(part, 0, 100)) &&
    range(value.imageRadius, 0, 90) &&
    validAsset(value.image) &&
    validAsset(value.secondImage) &&
    member(value.imagePosition, ["bottom", "side", "full"]) &&
    member(value.align, ["left", "center", "right"]) &&
    validTheme(value.override, true) &&
    Array.isArray(value.elements) &&
    value.elements.length <= maxElements &&
    value.elements.every(validElement) &&
    new Set(value.elements.map((element) => element.id)).size === value.elements.length
  );
}
export function validateProject(value: unknown): Project {
  if (
    !object(value) ||
    value.version !== 1 ||
    !text(value.id, 100) ||
    !member(value.language, ["en", "id"]) ||
    !fields(
      value,
      [
        "name",
        "title",
        "caption",
        "hook",
        "postCta",
        "hashtags",
        "documentTitle",
        "template",
      ],
      (part) => text(part)
    ) ||
    typeof value.width !== "number" ||
    typeof value.height !== "number" ||
    !validDimensions(value.width, value.height) ||
    !range(value.updated, 0, 9e15) ||
    !validTheme(value.theme) ||
    !object(value.brand) ||
    !fields(value.brand, ["name", "author", "role", "handle", "site"], (part) =>
      text(part, 500)
    ) ||
    !fields(value.brand, ["photo", "logo"], validAsset) ||
    !fields(value.brand, ["footer", "numbers", "progress"], on) ||
    !Array.isArray(value.slides) ||
    value.slides.length < 1 ||
    value.slides.length > maxSlides ||
    !value.slides.every(validSlide) ||
    new Set(value.slides.map((slide) => slide.id)).size !== value.slides.length
  ) {
    throw new Error("invalid-project");
  }
  // Rebuild the public model instead of trusting prototypes or unknown backup keys.
  const project = value as Project;
  const safeSlides = project.slides.map((slide) => {
    const safe = makeSlide(slide.layout);
    for (const key of Object.keys(safe) as (keyof Slide)[])
      Object.assign(safe, { [key]: slide[key] });
    return safe;
  });
  const safe = makeProject(project.language, project.theme, project.template, safeSlides);
  for (const key of Object.keys(safe) as (keyof Project)[]) {
    if (key !== "slides") Object.assign(safe, { [key]: project[key] });
  }
  return safe;
}
