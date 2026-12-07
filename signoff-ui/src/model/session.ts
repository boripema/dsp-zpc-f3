// What the reviewer did in this browser tab: opened a case, had evidence in view, chose, signed.
// It is the reviewer's own trail, not case data. The policy layer has no field for any of it, so it is kept
// for this session only (sessionStorage) and never presented as part of the exported run.

import { useSyncExternalStore } from "react";
import type { Proposal } from "./types";

export type ChoiceKind = "confirm" | "change" | "more";

export interface Choice {
  kind: ChoiceKind;
  /** What the reviewer wants to sign (for "more": still the agent's proposal). */
  decision: Proposal;
  note: string;
  /** This device's clock, ISO. */
  at: string;
}

export interface Signature {
  decision: Proposal;
  /** True when the reviewer changed the agent's proposal. */
  changed: boolean;
  note: string;
  /** The actor as the policy layer writes it, e.g. "recruiter:A. Jansen". */
  by: string;
  reviewedAt: string;
  at: string;
  /** The letter as it was shown on the sign screen, with the signer filled in; null when no letter leaves. */
  letter: string | null;
  reasons: string[];
}

export interface CaseSession {
  opened?: boolean;
  /** Evidence sections that have been in view, as "screen:section". */
  seen?: string[];
  choice?: Choice;
  signature?: Signature;
}

export type Session = Readonly<Record<string, CaseSession>>;

const KEY = "countersign.session";
const listeners = new Set<() => void>();

function read(): Session {
  try {
    const raw = sessionStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? (parsed as Session) : {};
  } catch {
    return {};
  }
}

let current: Session = read();

function write(next: Session) {
  current = next;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* private mode: kept in memory for this visit */
  }
  listeners.forEach((notify) => notify());
}

function update(id: string, change: (was: CaseSession) => CaseSession) {
  write({ ...current, [id]: change(current[id] ?? {}) });
}

export function markOpened(id: string) {
  if (current[id]?.opened) return;
  update(id, (was) => ({ ...was, opened: true }));
}

export function markSeen(id: string, section: string) {
  if (current[id]?.seen?.includes(section)) return;
  update(id, (was) => ({ ...was, seen: [...(was.seen ?? []), section] }));
}

export function choose(id: string, choice: Choice) {
  update(id, (was) => ({ ...was, choice }));
}

export function sign(id: string, signature: Signature) {
  update(id, (was) => ({ ...was, signature }));
}

/** Start over, for the next person at this screen. */
export function forgetSession() {
  write({});
}

/** The session as it is now, for code that runs outside a render. */
export const getSession = (): Session => current;

export function useSession(): Session {
  return useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    () => current,
  );
}

export const hasSession = (session: Session): boolean => Object.keys(session).length > 0;
