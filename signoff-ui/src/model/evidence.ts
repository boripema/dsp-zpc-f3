// What the CV says, next to what screening counted. The export says which CV field each rule and criterion
// reads and what was and was not counted; nothing here guesses or decides.

import { fieldLabel } from "./labels";
import { policyVersion } from "./snapshot";
import type { Case, ScoreRow } from "./types";

/** A value from the CV or the evidence, in words. */
export function say(v: unknown): string {
  if (v === null || v === undefined) return "not given";
  if (typeof v === "boolean") return v ? "yes" : "no";
  if (Array.isArray(v)) return v.length === 0 ? "none" : v.join(", ");
  return String(v);
}

const norm = (v: unknown): string => String(v).trim().toLowerCase();
const list = (v: unknown): string[] | null => (Array.isArray(v) ? v.map(String) : null);

/** Things screening counted for a criterion that the CV does not say. That is a contradiction, not a judgement. */
export function countedNotInCv(row: ScoreRow): string[] {
  const counted = list(row.counted);
  const cv = list(row.cv_value);
  if (counted && cv) {
    const inCv = new Set(cv.map(norm));
    return counted.filter((item) => !inCv.has(norm(item)));
  }
  if (counted || cv) return [];
  const blank = (v: unknown) => v === null || v === undefined;
  if (blank(row.counted) || blank(row.cv_value)) return [];
  return norm(row.counted) === norm(row.cv_value) ? [] : [say(row.counted)];
}

export interface MissingEvidence {
  field: string;
  /** The points the rule allows for it, when a criterion reads this field. */
  maxPoints: number | null;
}

/** Fields screening could not find in the CV. */
export function missingEvidence(c: Case): MissingEvidence[] {
  const fromRows = c.score_rows.filter((r) => r.evidence_missing).map((r) => ({ field: r.cv_field, maxPoints: r.max_points }));
  const known = new Set(c.score_rows.flatMap((r) => (r.evidence_missing ? [r.cv_field, r.evidence_field] : [])));
  const other = c.missing_fields.filter((f) => !known.has(f)).map((field) => ({ field, maxPoints: null }));
  return [...fromRows, ...other];
}

/** CV fields that no knock-out rule and no criterion reads. */
export function unusedCvFields(c: Case): string[] {
  const read = new Set([...c.knockout.rows.map((r) => r.cv_field), ...c.score_rows.map((r) => r.cv_field)]);
  return Object.keys(c.cv).filter((key) => !read.has(key));
}

/** The CV names something for a criterion that screening did not count. That is counting, not judging. */
export interface NotCounted {
  criterion: string;
  /** How many things the CV names for this criterion, and how many of them screening counted. */
  named: number;
  counted: number;
  items: string[];
  /** What the scoring policy lists for this criterion, when it lists anything. */
  listed: string[] | null;
}

export function notCounted(c: Case): NotCounted[] {
  const rules = policyVersion(c.scoring_policy.id, c.scoring_policy.version)?.rules ?? {};
  return c.score_rows
    .filter((row) => row.not_counted.length > 0)
    .map((row) => {
      const named = list(row.cv_value)?.length ?? row.not_counted.length;
      return {
        criterion: row.criterion,
        named,
        counted: Math.max(0, named - row.not_counted.length),
        items: row.not_counted,
        listed: list(rules[row.cv_field]),
      };
    });
}

/** "Skills: the CV names 3, screening counted 0." */
export const notCountedSentence = (n: NotCounted): string =>
  `${fieldLabel(n.criterion)}: the CV names ${n.named}, screening counted ${n.counted}.`;
