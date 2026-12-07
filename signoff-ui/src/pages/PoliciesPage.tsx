// The policy library: each policy with its versions next to each other and what changed per rule, who owns it and
// where it is kept, what happens to a running case, which steps of the process it governs, and which waiting cases
// still run on an older version. At the end: all steps of the process, with the ones that follow no policy.

import "../case/case.css";
import { Sheet, type Column } from "../case/parts";
import { href } from "../frame/router";
import { useEffect } from "react";
import { dateTime, humanize, ruleValue, v } from "../model/format";
import { ruleLabel, stepName } from "../model/labels";
import { useSession } from "../model/session";
import { policiesInEffect, snapshot, versionsOf } from "../model/snapshot";
import { inQueue } from "../model/state";
import type { Case, InFlight, PolicyVersion, ProcessStep, RuleValue } from "../model/types";
import { PageHead } from "./parts";
import "./pages.css";

const kindWords: Record<ProcessStep["kind"], string> = {
  agent: "An agent",
  decision: "A decision point",
  person: "A person",
  system: "The system",
};

const inFlightWords: Record<InFlight, string> = {
  keep: "It keeps the version it started on, until it is decided.",
  recheck: "It is stopped at the release gate and screened again under the new version.",
};

export function PoliciesPage({ id }: { id?: string }) {
  const session = useSession();
  const waiting = inQueue(session);
  const free = snapshot.steps.filter((s) => s.policies.length === 0);
  // What holds for every policy is said once, above the list; a policy only says it when it differs.
  const sameInFlight = policiesInEffect.every((p) => p.in_flight === policiesInEffect[0]?.in_flight) ? policiesInEffect[0]?.in_flight : undefined;
  const behindCount = policiesInEffect.filter((p) => waiting.some((c) => c.newer_versions.some((n) => n.id === p.id))).length;

  // An address that names a policy lands on that policy.
  useEffect(() => {
    if (!id) return;
    // After the router has put the new screen at its top and the focus on its heading.
    const timer = window.setTimeout(() => {
      const target = document.getElementById(`policy-${id}`);
      target?.scrollIntoView({ block: "start" });
      target?.focus({ preventScroll: true });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [id]);

  return (
    <div className="pg">
      <PageHead
        count={policiesInEffect.length}
        words={policiesInEffect.length === 1 ? "policy is in effect" : "policies are in effect"}
        lede={`They govern ${snapshot.steps.length - free.length} of the ${snapshot.steps.length} steps of the process; ${
          free.length === 0 ? "no step is" : free.length === 1 ? "1 step is" : `${free.length} steps are`
        } left without a policy.`}
      />

      <p className="pl-common">
        {sameInFlight ? `In every policy here, a case that is already running when a new version arrives: ${inFlightWords[sameInFlight].charAt(0).toLowerCase()}${inFlightWords[sameInFlight].slice(1)} ` : ""}
        {behindCount === 0
          ? "No waiting case runs on an older version of any policy."
          : `Waiting cases run on an older version of ${behindCount === 1 ? "one policy" : `${behindCount} policies`}; that policy says which.`}
      </p>

      <nav className="pl-index" aria-label="Policies on this page">
        {policiesInEffect.map((p) => (
          <a key={p.id} href={`#policy-${p.id}`} onClick={(e) => jump(e, `policy-${p.id}`)}>
            {p.title} <span className="cs-mono">{v(p.version)}</span>
          </a>
        ))}
        <a href="#steps" onClick={(e) => jump(e, "steps")}>
          The {snapshot.steps.length} steps
        </a>
      </nav>

      {policiesInEffect.map((p) => (
        <Policy key={p.id} current={p} waiting={waiting} sayInFlight={!sameInFlight} />
      ))}

      <section className="ev pl" id="steps" tabIndex={-1} aria-labelledby="steps-title">
        <div className="ev__head">
          <h2 className="ev__title" id="steps-title">
            {free.length === 0
              ? `All ${snapshot.steps.length} steps of the process follow a policy`
              : `${free.length} of the ${snapshot.steps.length} steps follow no policy`}
          </h2>
          <p className="ev__cite">The process, in the order of the model</p>
        </div>
        <Sheet<ProcessStep & { n: number }>
          label="The steps of the process and the policies each one follows"
          rows={snapshot.steps.map((s, i) => ({ ...s, n: i + 1 }))}
          rowKey={(s) => s.id}
          tone={(s) => (s.policies.length === 0 ? "none" : undefined)}
          columns={[
            { id: "n", head: "Step", width: "44px", cell: (s) => <span className="cs-num">{s.n}</span> },
            { id: "name", head: "What", width: "minmax(0, 1.4fr)", cell: (s) => stepName(s.name) },
            {
              id: "kind",
              head: "Done by",
              width: "minmax(0, 0.7fr)",
              cell: (s) => <span className={s.kind === "person" ? "cs-who--person" : undefined}><span className="cs-who__name">{kindWords[s.kind]}</span></span>,
            },
            {
              id: "follows",
              head: "Follows",
              width: "minmax(0, 1.8fr)",
              cell: (s) =>
                s.policies.length === 0 ? (
                  <strong>No policy</strong>
                ) : (
                  <span className="rc-steps__p">
                    {s.policies.map((id) => {
                      const p = policiesInEffect.find((x) => x.id === id);
                      return (
                        <span key={id}>
                          {p?.title ?? humanize(id)} {p ? <span className="cs-mono">{v(p.version)}</span> : null}
                        </span>
                      );
                    })}
                  </span>
                ),
            },
          ]}
        />
      </section>
    </div>
  );
}

function jump(event: React.MouseEvent, id: string) {
  event.preventDefault();
  const target = document.getElementById(id);
  if (!target) return;
  const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
  target.focus({ preventScroll: true });
}

/** Case numbers in a sentence; a long list is cut short and counted. */
function caseList(cases: Case[], max = 8): string {
  const ids = cases.map((c) => c.id);
  return ids.length <= max ? ids.join(", ") : `${ids.slice(0, max).join(", ")} and ${ids.length - max} more`;
}

type RuleRow = { label: string; cells: { text: string; changed: boolean }[] };

function Policy({ current, waiting, sayInFlight }: { current: PolicyVersion; waiting: Case[]; sayInFlight: boolean }) {
  const versions = versionsOf(current.id);
  const steps = snapshot.steps.filter((s) => s.policies.includes(current.id));
  const behind = waiting.filter((c) => {
    const applied = c.policy_set.policies.find((p) => p.id === current.id)?.version;
    return applied !== undefined && applied !== current.version;
  });
  // Which older versions those cases run on, e.g. "v2".
  const behindOn = [...new Set(behind.map((c) => c.policy_set.policies.find((p) => p.id === current.id)!.version))].sort();

  const ruleKeys = [...new Set(versions.flatMap((p) => Object.keys(p.rules)))];
  const rows: RuleRow[] = [
    { label: "In effect from", cells: versions.map((p) => ({ text: dateTime(p.effective_from), changed: false })) },
    { label: "Why this version", cells: versions.map((p) => ({ text: p.change_note, changed: false })) },
    ...ruleKeys.map((key) => ({
      label: ruleLabel(key),
      cells: versions.map((p) => ({
        text: key in p.rules ? ruleValue(p.rules[key] as RuleValue) : "not in this version",
        changed: p.changed_from_previous.some((change) => change.rule === key),
      })),
    })),
  ];
  const columns: Column<RuleRow>[] = [
    { id: "rule", head: "Rule", width: "minmax(0, 0.9fr)", cell: (r) => <strong>{r.label}</strong> },
    ...versions.map((p, i) => ({
      id: `v${p.version}`,
      head: p.in_effect ? `${v(p.version)}, in effect now` : v(p.version),
      cell: (r: RuleRow) => (r.cells[i]!.changed ? <mark>{r.cells[i]!.text}</mark> : r.cells[i]!.text),
    })),
  ];

  return (
    <section className="ev pl" id={`policy-${current.id}`} tabIndex={-1} aria-labelledby={`policy-${current.id}-title`}>
      <div className="ev__head">
        <h2 className="ev__title" id={`policy-${current.id}-title`}>
          {current.title}
        </h2>
        <p className="ev__cite">
          Section <span className="cs-num">{current.section}</span>, {current.owner}
        </p>
      </div>
      <p className="pl__summary">{current.summary}</p>

      <dl className="pl__facts">
        <div>
          <dt>In effect</dt>
          <dd>
            <span className="cs-mono pl__v">{v(current.version)}</span> since{" "}
            <time dateTime={current.effective_from}>{dateTime(current.effective_from)}</time>
          </dd>
        </div>
        {sayInFlight ? (
          <div>
            <dt>A case that is already running when a new version arrives</dt>
            <dd>{inFlightWords[current.in_flight]}</dd>
          </div>
        ) : null}
        {behind.length === 0 ? null : (
          <div>
            <dt>Waiting cases on an older version</dt>
            <dd>
              <>
                <strong>
                  {behind.length} of {waiting.length}
                </strong>{" "}
                still run on {behindOn.map(v).join(" or ")}: {caseList(behind)}.{" "}
                <a href={href.queue}>See them in the queue</a>
              </>
            </dd>
          </div>
        )}
        <div>
          <dt>Kept in</dt>
          <dd>
            {current.document}, section <span className="cs-num">{current.section}</span>
            <span className="pg-sub cs-mono">{current.file}</span>
          </dd>
        </div>
        <div className="pl__governs">
          <dt>
            Governs {steps.length} of the {snapshot.steps.length} steps
          </dt>
          <dd>{steps.length === 0 ? "No step follows this policy." : steps.map((s) => stepName(s.name)).join("; ")}</dd>
        </div>
      </dl>

      <Sheet<RuleRow>
        label={`Versions of ${current.title}, next to each other`}
        rows={rows}
        rowKey={(r) => r.label}
        columns={columns}
      />
    </section>
  );
}
