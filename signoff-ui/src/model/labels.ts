// Plain words for keys the snapshot uses. These are names, not values: a key that is not listed here is shown
// as it is written, with its underscores turned into spaces, so a new field or rule never disappears.

import { humanize, ruleValue } from "./format";
import type { RuleValue } from "./types";

const fields: Record<string, string> = {
  work_permit: "Work permit",
  education: "Education",
  education_level: "Education",
  languages: "Languages",
  skills: "Skills",
  skills_found: "Skills",
  years_experience: "Years of experience",
  experience: "Experience",
  domain: "Domain",
};

export const fieldLabel = (key: string): string => fields[key] ?? humanize(key);

const rules: Record<string, (value: RuleValue) => string> = {
  work_permit_required: (v) => (v === true ? "A work permit is required" : "A work permit is not required"),
  min_education: (v) => `Education: ${ruleValue(v)} or higher`,
  languages_any: (v) => `Speaks at least one of: ${ruleValue(v)}`,
};

/** A knock-out rule as a sentence: "Education: mbo or higher". */
export const ruleSentence = (key: string, value: RuleValue): string =>
  rules[key]?.(value) ?? `${humanize(key)}: ${ruleValue(value)}`;

/** A route as the process names it ("knockout_pass"), in words. */
export const routeWords = (route: string | null): string => (route ? humanize(route) : "");

const ruleNames: Record<string, string> = {
  work_permit_required: "Work permit required",
  min_education: "Lowest education level",
  languages_any: "Speaks at least one of",
  pass_score: "Invite at a score of",
  fail_score: "Reject below a score of",
  escalate_on_missing_data: "Escalate when evidence is missing",
  signer_prefix: "Role of the signer",
  reviewer_must_differ_from_signer: "A contest goes to someone else",
  blind_fields: "Hidden from screening",
  reviewer_sees_name: "Reviewer sees the name",
  objection_days: "Days to object",
  max_reasons: "Reasons in the letter, at most",
  skills: "Skills that count",
  weights: "Weights",
  experience_cap_years: "Years for full experience points",
  domains: "Domains that count",
};

/** A rule by the name a reviewer would use; an unknown key is shown as it is written. */
export const ruleLabel = (key: string): string => ruleNames[key] ?? humanize(key);

/** A step without the code the process model gives it ("D11 Draft rejection" → "Draft rejection"). */
export const stepName = (name: string): string => name.replace(/^D\d+\s+/, "");
