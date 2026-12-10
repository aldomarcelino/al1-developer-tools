import type { AudienceToolkit } from "@/config/audiences";
import type { Dictionary } from "@/lib/i18n/dictionaries";

export type AudienceDictionary = Dictionary["home"]["audiences"];

export function applyAudienceCopy<T extends AudienceToolkit>(
  audience: T,
  audiences: AudienceDictionary,
): T {
  const { workflows, ...copy } = audiences[audience.slug];
  return {
    ...audience,
    ...copy,
    workflows: audience.workflows.map((workflow, index) => {
      const translation = workflows[index];
      if (!translation) return workflow;
      return {
        title: translation.title,
        description: translation.description,
        steps: workflow.steps.map((step, stepIndex) => ({
          ...step,
          label: translation.labels[stepIndex] ?? step.label,
        })),
      };
    }),
  };
}
