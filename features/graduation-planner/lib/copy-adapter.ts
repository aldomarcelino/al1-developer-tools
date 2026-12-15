import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Config, Degree, RoadNode } from "../plan";

type PlannerDict = Dictionary["graduationPlanner"];

export function plannerCopy(
  locale: "en" | "id",
  degree: Degree = "s1",
  dict: PlannerDict
) {
  const degreeLabel = (value: Degree) => dict.degreeNames[value];
  const adapt = (text: string) => {
    if (degree === "s1") return text;
    if (degree === "profession" && text === dict.messages.defense) {
      return dict.professionDefense;
    }
    const pattern = locale === "id" ? /skripsi/gi : /thesis/gi;
    return text.replace(pattern, (match) => {
      const noun = dict.finalWork[degree];
      return match[0] === match[0].toUpperCase()
        ? noun[0].toUpperCase() + noun.slice(1)
        : noun;
    });
  };
  const t = (key: keyof PlannerDict["messages"]) => {
    if (key === "title" && degree !== "s1") {
      return dict.titlesByDegree[degree];
    }
    return adapt(dict.messages[key]);
  };
  const milestones = dict.milestones as Record<
    string,
    { title: string; description: string } | undefined
  >;
  const title = (node: RoadNode, config: Config) => {
    if (node.title) return node.title;
    if (node.id === "pathway") return t(config.pathway);
    if (node.id === "eligibility") return t("eligibilityRules");
    if (node.id === "custom-setup") return t("customSetup");
    if (node.type === "semester") return `${t("semester")} ${node.semester}`;
    if (node.type === "start") return t("start");
    return adapt(milestones[node.id]?.title ?? node.id);
  };
  const dateFormat = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeZone: "UTC",
  });
  return {
    t,
    locale,
    degreeLabel,
    title,
    unit: dict.unit,
    status: (status: keyof PlannerDict["statuses"]) => dict.statuses[status],
    description: (node: RoadNode) => {
      if (node.id === "custom-setup") return t("customSetupHelp");
      const entry = milestones[node.id];
      if (entry) return adapt(entry.description);
      return node.type === "requirement" ? t("requirements") : undefined;
    },
    date: (date: string) => dateFormat.format(new Date(`${date}T00:00:00Z`)),
    days: (days: number) => `${days} ${t(days === 1 ? "day" : "days")}`,
    year: (year: number) => `${year}/${year + 1}`,
  };
}

export type Copy = ReturnType<typeof plannerCopy>;
