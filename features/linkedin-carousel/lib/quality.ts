import type { Project, Slide } from "./project";
import { elementInside } from "./render";
import { contrast } from "./typography";

export type QualityKey =
  | "overflow"
  | "missing"
  | "missingCover"
  | "contrast"
  | "lowImage"
  | "outside"
  | "overlap"
  | "noCta"
  | "smallText"
  | "renderError";
export function checkSlide(
  project: Project,
  slide: Slide,
  canvas?: { overflow: boolean }
): QualityKey[] {
  const theme = { ...project.theme, ...slide.override };
  const issues: QualityKey[] = [];
  if (canvas?.overflow) issues.push("overflow");
  if (slide.layout === "cover" && !slide.title.trim() && !project.title.trim())
    issues.push("missingCover");
  else if (
    ![
      slide.title,
      slide.subtitle,
      slide.body,
      slide.cta,
      slide.code,
      slide.emphasis,
    ].some((value) => value.trim()) &&
    !slide.image &&
    !slide.secondImage &&
    !slide.elements.length
  )
    issues.push("missing");
  if (contrast(theme.text, theme.background) < 4.5) issues.push("contrast");
  if (
    [slide.image, slide.secondImage].some(
      (image) => image && Math.min(image.width, image.height) < 400
    )
  )
    issues.push("lowImage");
  if (
    slide.elements.some(
      (element) => !elementInside(element, project.width, project.height)
    )
  )
    issues.push("outside");
  if (
    slide.elements.some((item, index) =>
      slide.elements
        .slice(index + 1)
        .some(
          (other) =>
            Math.min(item.x + item.width, other.x + other.width) -
              Math.max(item.x, other.x) >
              3 &&
            Math.min(item.y + item.height, other.y + other.height) -
              Math.max(item.y, other.y) >
              3
        )
    )
  )
    issues.push("overlap");
  if (theme.scale < 80 || (slide.code && slide.codeSize < 80)) issues.push("smallText");
  if (slide.layout === "cta" && !slide.cta.trim()) issues.push("noCta");
  return issues;
}

export function selectPages(
  project: Project,
  range: "all" | "current" | "selected" | "range",
  current: string,
  selected: Set<string>,
  manual: string
) {
  if (range === "all") return project.slides.filter((slide) => !slide.hidden);
  if (range === "current")
    return project.slides.filter((slide) => !slide.hidden && slide.id === current);
  if (range === "selected")
    return project.slides.filter((slide) => !slide.hidden && selected.has(slide.id));
  if (!manual.trim()) return [];
  const indices = new Set<number>();
  for (const item of manual.split(",")) {
    const match = /^\s*(\d+)(?:\s*[-–]\s*(\d+))?\s*$/.exec(item);
    if (!match) return [];
    const start = Number(match[1]),
      end = Number(match[2] ?? match[1]);
    if (start < 1 || end > project.slides.length || end < start) return [];
    for (let index = start; index <= end; index++) indices.add(index);
  }
  return project.slides.filter((slide, index) => indices.has(index + 1) && !slide.hidden);
}
