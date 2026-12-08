// The one place the interface reads data from. Selectors only: no value is added here that is not in snapshot.json.

import offline from "../snapshot.json";
import { actor } from "./format";
import type { Case, NewerVersion, PolicyVersion, ProcessStep, Snapshot } from "./types";

/** The PAPRIKA connector's address (policy-layer/experiments/live.py). Unset: read the exported file. */
export const live: string | undefined = import.meta.env.VITE_PAPRIKA_LIVE;

async function load(): Promise<unknown> {
  if (!live) return offline;
  try {
    const r = await fetch(`${live}/snapshot`);
    if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
    return await r.json();
  } catch (e) {
    document.body.textContent = `Countersign live: no cases from the PAPRIKA connector at ${live} (${e}). Start it: cd policy-layer && python3 experiments/live.py`;
    throw e;
  }
}

export const snapshot = (await load()) as Snapshot;

export const meta = snapshot.meta;
export const now = new Date(meta.now);
export const signer = actor(meta.recruiter);

const byArrival = (a: Case, b: Case) => a.arrived_at.localeCompare(b.arrived_at);

/** Waiting for a signature, oldest first. */
export const waiting: Case[] = snapshot.cases.filter((c) => c.status === "waiting").sort(byArrival);
export const decided: Case[] = snapshot.cases.filter((c) => c.status === "decided").sort(byArrival);

export const caseById = (id: string): Case | undefined => snapshot.cases.find((c) => c.id === id.toLowerCase());

/** Copies of a record that were changed after the decision: examples of what the checks catch, not cases that happened. */
export const tampered: Case[] = snapshot.tampered_records ?? [];
export const tamperedById = (id: string): Case | undefined => tampered.find((c) => c.id === id.toLowerCase());

/**
 * The prototype's clock: the moment of the snapshot plus the time this page has been open.
 * A signature made in a session takes its time from here, so it follows on the run instead of jumping to today.
 */
export const prototypeNow = (): string => new Date(now.getTime() + performance.now()).toISOString();

export const policyVersion = (id: string, version: number): PolicyVersion | undefined =>
  snapshot.policies.find((p) => p.id === id && p.version === version);

/** One entry per policy: the version now in effect. */
export const policiesInEffect: PolicyVersion[] = snapshot.policies.filter((p) => p.in_effect);

export const versionsOf = (id: string): PolicyVersion[] =>
  snapshot.policies.filter((p) => p.id === id).sort((a, b) => a.version - b.version);

const stepKinds = new Map<string, ProcessStep["kind"]>(snapshot.steps.map((s) => [s.id, s.kind]));

/** Has a person done a step on this case yet? */
export const touchedByPerson = (c: Case): boolean => c.steps.some((s) => stepKinds.get(s.step) === "person");

/** How long the case has been waiting since its last step, at the moment of the snapshot. */
export const waitedMs = (c: Case): number => now.getTime() - new Date(c.last_step_at).getTime();

/**
 * The top of the score scale. The scoring policy gives each criterion a share of the total;
 * the export turns a share into points with the same factor (see score_rows in export_snapshot.py).
 */
export function scoreScale(c: Case): number {
  if (c.score_rows.length > 0) return c.score_rows.reduce((sum, r) => sum + r.max_points, 0);
  const weights = policyVersion(c.scoring_policy.id, c.scoring_policy.version)?.rules.weights;
  if (weights && typeof weights === "object" && !Array.isArray(weights)) {
    return Math.round(100 * Object.values(weights).reduce((sum, w) => sum + w, 0));
  }
  return c.band.invite_at;
}

/** Where a score stands against the two thresholds of the escalation policy the case started on. */
export type Standing = "invite" | "review" | "reject" | "unscored";
export function standing(c: Case): Standing {
  if (c.score === null) return "unscored";
  if (c.score >= c.band.invite_at) return "invite";
  if (c.score < c.band.reject_below) return "reject";
  return "review";
}

export interface ChangeWhileWaiting extends NewerVersion {
  /** The newer version, as published. */
  policy: PolicyVersion | undefined;
  /** Cases in the list that started on the older version. */
  cases: Case[];
}

/** Policy versions that came into effect after the given cases took their policy set, grouped per change. */
export function changesWhileWaiting(cases: Case[]): ChangeWhileWaiting[] {
  const groups = new Map<string, ChangeWhileWaiting>();
  for (const c of cases) {
    for (const n of c.newer_versions) {
      const key = `${n.id}:${n.applied}:${n.in_effect}`;
      const group = groups.get(key);
      if (group) group.cases.push(c);
      else groups.set(key, { ...n, policy: policyVersion(n.id, n.in_effect), cases: [c] });
    }
  }
  return [...groups.values()].sort((a, b) => a.effective_from.localeCompare(b.effective_from));
}
