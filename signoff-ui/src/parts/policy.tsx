// Small parts every screen uses to name a policy, a version and a person the same way.

import { actor, v } from "../model/format";
import type { InFlight, PolicyCite } from "../model/types";

/** "Human sign-off on rejections v1, section 5.1" */
export function Cite({ policy }: { policy: PolicyCite }) {
  return (
    <a className="cs-cite" href={`#/policies/${policy.id}`}>
      {policy.title} <span className="cs-mono">{v(policy.version)}</span>, section{" "}
      <span className="cs-num">{policy.section}</span>
    </a>
  );
}

/** "v2 → v3", marked: a version that moved. */
export function Moved({ from, to }: { from: number; to: number }) {
  return (
    <mark className="cs-moved cs-mono">
      {v(from)} <span aria-hidden="true">→</span>
      <span className="cs-sr"> to </span> {v(to)}
    </mark>
  );
}

/** The newer version, marked: it changed, and it is not the one this case was judged on. */
export function Newer({ version, since }: { version: number; since?: string }) {
  return (
    <mark className="cs-moved">
      <span className="cs-mono">{v(version)}</span> in effect{since ? ` since ${since}` : " now"}
    </mark>
  );
}

/** What happens to a running case when a newer version comes into effect, as a clause after "…and". */
export const inFlightWords: Record<InFlight, (applied: number, inEffect: number) => string> = {
  keep: (applied) => `keep ${v(applied)}: this policy lets a running case finish on the version it started with`,
  recheck: (_applied, inEffect) =>
    `are checked again under ${v(inEffect)}: this policy stops a rejection at the release gate until the case is screened again`,
};

/** The same, for one case. */
export const inFlightForCase: Record<InFlight, (applied: number, inEffect: number) => string> = {
  keep: (applied) =>
    `This case keeps ${v(applied)}: the policy lets a running case finish on the version it started with.`,
  recheck: (_applied, inEffect) =>
    `This case is checked again under ${v(inEffect)}: the policy stops a rejection at the release gate until the case is screened again.`,
};

/** The name is there, and you may not see it. */
export function Seal({ by }: { by: PolicyCite }) {
  return (
    <>
      Sealed
      <span className="cs-seal__by">
        <Cite policy={by} />
      </span>
    </>
  );
}

/** A person is set in ink; an agent or the system in plain text. */
export function Who({ by, isPerson }: { by: string; isPerson: boolean }) {
  const who = actor(by);
  if (!isPerson) return <span className="cs-who">{by}</span>;
  return (
    <span className="cs-who cs-who--person">
      <span className="cs-who__name">{who.name}</span>
      {who.role ? <span className="cs-who__role">, {who.role}</span> : null}
    </span>
  );
}
