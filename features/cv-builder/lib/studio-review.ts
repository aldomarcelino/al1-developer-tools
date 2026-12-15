import type { NamespaceMap } from "@/lib/i18n/dictionaries/types";
import { hasEntry, richText, safeLink, sectionTitle, type Studio } from "./studio";
import { getTemplate } from "./templates";

export type CvReviewMessages = NamespaceMap["cvBuilder"]["reviewIssues"];

export function review(doc: Studio, pages: number, messages: CvReviewMessages) {
  const issues: { text: string; section?: string; profile?: boolean }[] = [];
  const add = (text: string, section?: string, profile?: boolean) =>
    issues.push({ text, section, profile });
  const { profile } = doc;
  if (!profile.name.trim()) add(messages.missingName, undefined, true);
  if (!profile.email.trim() && !profile.phone.trim())
    add(messages.missingContact, undefined, true);
  if (profile.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email))
    add(messages.invalidEmail, undefined, true);
  if (
    profile.website &&
    (!/^https?:\/\//i.test(profile.website) || !safeLink(profile.website))
  )
    add(messages.invalidWebsite, undefined, true);
  if (pages > doc.layout.targetPages)
    add(messages.exceedsTargetPages.replace("{target}", String(doc.layout.targetPages)));
  if (doc.design.size < 13) add(messages.smallText);
  if (doc.design.leading < 1.25 || doc.design.spacing < 8) add(messages.tightSpacing);
  if (getTemplate(doc.template).columns === 2) add(messages.twoColumnsAts);
  if (doc.profile.photo && getTemplate(doc.template).photo)
    add(messages.photoCheck, undefined, true);
  for (const section of doc.sections.filter(({ hidden }) => !hidden)) {
    const heading = sectionTitle(section, doc.language);
    if (!section.entries.some(hasEntry))
      add(messages.emptySection.replace("{heading}", heading), section.id);
    if (section.kind === "custom" && !section.title.trim())
      add(messages.customHeading, section.id);
    if (section.kind === "experience" && section.title.trim())
      add(messages.renamedExperience, section.id);
    if (section.kind !== "experience") continue;
    for (const item of section.entries.filter(hasEntry)) {
      if (!item.title.trim() || !item.organization.trim() || !item.period.trim())
        add(messages.incompleteExperience, section.id);
      if (!richText(item.body)) add(messages.missingExperienceResult, section.id);
      const years = item.period.match(/\b(?:19|20)\d{2}\b/g);
      if (years?.length === 2 && years[0] > years[1])
        add(messages.experienceDateOrder, section.id);
    }
  }
  return issues;
}
export function documentText(doc: Studio) {
  const { name, headline, email, phone, location, website, websiteLabel } = doc.profile;
  const lines = [
    name,
    headline,
    [
      email,
      phone,
      location,
      website && (websiteLabel ? `${websiteLabel} (${website})` : website),
    ]
      .filter(Boolean)
      .join(" · "),
  ];
  for (const s of doc.sections.filter(({ hidden }) => !hidden)) {
    const rows = s.entries.filter(hasEntry);
    if (!rows.length) continue;
    lines.push("", sectionTitle(s, doc.language));
    for (const row of rows)
      lines.push(
        ...[
          row.title,
          [row.organization, row.period].filter(Boolean).join(" · "),
          richText(row.body),
        ].filter(Boolean)
      );
  }
  return lines.join("\n").trim();
}
export function keywords(doc: Studio, job: string) {
  const words = (text: string) =>
    text.toLocaleLowerCase(doc.language).match(/[\p{L}\p{N}][\p{L}\p{N}.+#-]*/gu) ?? [];
  const stop = new Set(
    "and the for with are you will our your from this that have has dan yang untuk dari dengan atau dalam pada kami anda bisa dapat".split(
      " "
    )
  );
  const inputs = [
    ...new Set(words(job).filter((word) => word.length > 2 && !stop.has(word))),
  ].slice(0, 80);
  const existing = new Set(words(documentText(doc)));
  return {
    found: inputs.filter((word) => existing.has(word)),
    missing: inputs.filter((word) => !existing.has(word)),
  };
}
