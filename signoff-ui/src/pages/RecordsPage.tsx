// Decision records: every case with a record, from the exported run and from this session.
// Below them, under their own heading: examples of changed records. They are not cases that happened.

import "../case/case.css";
import { Sheet } from "../case/parts";
import { recordOf, type RecordData } from "../case/RecordPage";
import { href } from "../frame/router";
import { dateTime, humanize, plural, v } from "../model/format";
import { useSession } from "../model/session";
import { policyVersion, tampered } from "../model/snapshot";
import { recorded } from "../model/state";
import type { Case } from "../model/types";
import { Newer, Who } from "../parts/policy";
import { PageHead } from "./parts";
import "./pages.css";

type Row = { c: Case; record: RecordData };

export function RecordsPage() {
  const session = useSession();
  const rows: Row[] = recorded(session).flatMap((c) => {
    const record = recordOf(c, session[c.id] ?? {});
    return record ? [{ c, record }] : [];
  });

  return (
    <div className="pg">
      <PageHead
        count={rows.length}
        words={rows.length === 1 ? "decision is on record" : "decisions are on record"}
        lede="Signed cases, with the name under each decision and the policy versions it was taken on."
      />
      {rows.length > 0 ? (
        <div className="pg-sheet">
          <Sheet<Row>
            label="Decided cases"
            rows={rows}
            rowKey={(r) => r.c.id}
            rowId={(r) => r.c.id}
            columns={[
              {
                id: "case",
                head: "Case",
                width: "minmax(0, 0.5fr)",
                cell: ({ c }) => (
                  <a className="pg-id cs-mono" href={href.record(c.id)}>
                    {c.id}
                  </a>
                ),
              },
              {
                id: "outcome",
                head: "Outcome",
                width: "minmax(0, 1.2fr)",
                cell: ({ record }) => (
                  <>
                    {sentence(record.outcome)}
                    {record.source === "session" ? <span className="pg-sub">Signed in this session, not in the exported run</span> : null}
                  </>
                ),
              },
              { id: "by", head: "Signed by", cell: ({ record }) => (record.signedBy ? <Who by={record.signedBy} isPerson /> : "Nobody named") },
              { id: "at", head: "Signed", cell: ({ record }) => <time dateTime={record.signedAt}>{dateTime(record.signedAt)}</time> },
              {
                id: "versions",
                head: "Policy versions",
                width: "minmax(0, 1.6fr)",
                cell: ({ c }) =>
                  c.newer_versions.length === 0
                    ? `All ${plural(c.policy_set.policies.length, "policy", "policies")} as now in effect`
                    : c.newer_versions.map((n) => (
                        <span key={n.id} className="pg-moved">
                          {policyVersion(n.id, n.applied)?.title ?? humanize(n.id)}: taken on{" "}
                          <span className="cs-mono">{v(n.applied)}</span>. <Newer version={n.in_effect} />
                        </span>
                      )),
              },
              {
                id: "checks",
                head: "Checks",
                width: "minmax(0, 0.8fr)",
                cell: ({ record }) => {
                  const problems = record.checks?.problems.length ?? 0;
                  const warnings = record.checks?.warnings.length ?? 0;
                  if (record.checks === null) return "Not checked";
                  if (problems + warnings === 0) return "Clean";
                  return [problems > 0 ? plural(problems, "problem") : null, warnings > 0 ? plural(warnings, "warning") : null]
                    .filter(Boolean)
                    .join(", ");
                },
              },
            ]}
          />
        </div>
      ) : null}

      {tampered.length > 0 ? (
        <section className="pg-sec" aria-labelledby="pg-examples">
          <h2 className="pg-sec__title" id="pg-examples">
            Examples of what the checks catch
          </h2>
          <p className="pg-sec__lede">
            Not cases that happened. Each is a copy of a real record that was changed after the decision, so you can see how
            a record looks when it fails its checks.
          </p>
          <div className="pg-sheet">
            <Sheet<Case>
              label="Examples of changed records"
              rows={tampered}
              rowKey={(c) => c.id}
              rowId={(c) => c.id}
              columns={[
                {
                  id: "example",
                  head: "Example",
                  width: "minmax(0, 0.6fr)",
                  cell: (c) => (
                    <a className="pg-id" href={href.record(c.id)}>
                      Copy of <span className="cs-mono">{c.tampered?.based_on}</span>
                    </a>
                  ),
                },
                { id: "what", head: "What was changed after the decision", width: "minmax(0, 1.4fr)", cell: (c) => c.tampered?.what_was_changed },
                {
                  id: "checks",
                  head: "What the checks say",
                  width: "minmax(0, 1.2fr)",
                  cell: (c) =>
                    c.checks.problems.map((problem) => (
                      <span key={problem} className="pg-problem">
                        Problem: {problem}
                      </span>
                    )),
                },
              ]}
            />
          </div>
        </section>
      ) : null}
    </div>
  );
}

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
