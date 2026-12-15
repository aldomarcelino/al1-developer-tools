import type { QuestionItem } from "../../types";
import { BEHAVIORAL_QUESTIONS } from "./behavioral";
import { BUSINESS_ROLE_QUESTIONS } from "./business-roles";
import { GENERAL_HR_QUESTIONS } from "./general-hr";
import { TECH_ROLE_QUESTIONS } from "./tech-roles";

export const CURATED_QUESTIONS: QuestionItem[] = [
  ...GENERAL_HR_QUESTIONS,
  ...BEHAVIORAL_QUESTIONS,
  ...TECH_ROLE_QUESTIONS,
  ...BUSINESS_ROLE_QUESTIONS,
];
