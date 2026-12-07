// The shape of snapshot.json, as written by policy-layer/experiments/export_snapshot.py.
// Nothing in the interface is typed by hand: every number, date and version comes from this file.

export type RuleValue = string | number | boolean | string[] | Record<string, number>;

export interface PolicyRef {
  id: string;
  version: number;
}

export interface PolicyCite extends PolicyRef {
  title: string;
  section: string;
}

export interface RuleChange {
  rule: string;
  from: RuleValue;
  to: RuleValue;
}

export type InFlight = "keep" | "recheck";

export interface PolicyVersion extends PolicyCite {
  summary: string;
  owner: string;
  document: string;
  effective_from: string;
  in_flight: InFlight;
  change_note: string;
  applies_to: string[];
  rules: Record<string, RuleValue>;
  file: string;
  in_effect: boolean;
  changed_from_previous: RuleChange[];
}

export interface NewerVersion {
  id: string;
  applied: number;
  in_effect: number;
  effective_from: string;
  in_flight: InFlight;
  change_note: string;
  changes: RuleChange[];
}

export interface ScoreRow {
  criterion: string;
  points: number;
  max_points: number;
  read: string;
  rule: string;
  /** The CV field this criterion reads, and its counterpart in the evidence. */
  cv_field: string;
  evidence_field: string;
  cv_value: unknown;
  /** What screening counted for this criterion, and what from the CV it did not. */
  counted: unknown;
  not_counted: string[];
  evidence_missing: boolean;
}

export interface KnockoutRow {
  rule: string;
  /** What the rule asks for, in words. */
  requires: string;
  cv_field: string;
  evidence_field: string;
  read: string;
  passed: boolean;
}

/** The exact placeholder strings the export leaves in a letter. */
export interface LetterSlots {
  name?: string;
  signer?: string;
}

export interface CaseStep {
  step: string;
  name: string;
  by: string;
  at: string;
  route: string | null;
  policies: PolicyRef[];
  name_shown: boolean | null;
}

export interface Decision {
  outcome: string;
  decision: Proposal;
  /** null in a record whose signer was removed (a tampered example). */
  signed_off_by: string | null;
  signed_at: string;
  mode: string;
  reasons: string[];
  letter?: string;
  letter_slots?: LetterSlots;
  sent_at?: string;
  objection_until?: string;
}

export type Proposal = "invite" | "reject";
export type RouteKind = "clear" | "escalated";

export interface Case {
  id: string;
  status: "waiting" | "decided";
  arrived_at: string;
  last_step_at: string;
  name_hidden: boolean;
  sealed_fields: string[];
  non_bias: PolicyCite;
  cv: Record<string, unknown>;
  evidence: Record<string, unknown>;
  missing_fields: string[];
  /** True for a case that was added to the run for the review task. */
  added_for_test?: boolean;
  source_note?: string | null;
  knockout: {
    passed: boolean;
    failed_criteria: string[];
    rows: KnockoutRow[];
    rules: Record<string, RuleValue>;
    policy: PolicyCite;
  };
  score: number | null;
  confidence: "high" | "low" | null;
  score_rows: ScoreRow[];
  scoring_policy: PolicyCite;
  band: { invite_at: number; reject_below: number; policy: PolicyCite };
  proposal: Proposal;
  route: { kind: RouteKind; reason: string };
  policy_set: { id: string; taken_at: string; policies: PolicyRef[] };
  newer_versions: NewerVersion[];
  objection: { days: number; policy: PolicyCite };
  steps: CaseStep[];
  checks: { problems: string[]; warnings: string[] };
  /** The letter if the case is rejected. There is no invitation letter: the process slice ends at the invitation. */
  letter_preview?: { text: string; reasons: string[]; slots?: LetterSlots };
  decision?: Decision;
  /** Only on an example in `tampered_records`: a copy of a record that was changed after the decision. */
  tampered?: { based_on: string; what_was_changed: string };
}

export interface ProcessStep {
  id: string;
  name: string;
  kind: "agent" | "decision" | "person" | "system";
  policies: string[];
}

export interface Snapshot {
  meta: {
    source: string;
    synthetic: string;
    vacancy: string;
    recruiter: string;
    now: string;
    generated_by: string;
    added_cases?: string[];
    added_note?: string;
  };
  /** Examples of what the checks catch. Not cases that happened. */
  tampered_records?: Case[];
  steps: ProcessStep[];
  policies: PolicyVersion[];
  cases: Case[];
}
