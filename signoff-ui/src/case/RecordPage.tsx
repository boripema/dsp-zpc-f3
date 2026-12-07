// The decision record. It opens with what an independent reviewer asks when a candidate objects:
// which policy and version governed the decision, what evidence was used, and who took the final action and when.

import type { ReactNode } from "react";
import { href } from "../frame/router";
import { useMediaQuery } from "../frame/useMediaQuery";
import { countedNotInCv, missingEvidence, notCounted, notCountedSentence } from "../model/evidence";
import { dateTime, inSentence, plainPoints, plural, v } from "../model/format";
import { fieldLabel, routeWords, stepName } from "../model/labels";
import type { CaseSession } from "../model/session";
import { useSession } from "../model/session";
import { policyVersion, scoreScale, snapshot } from "../model/snapshot";
import type { Case, CaseStep, LetterSlots, PolicyRef, Proposal } from "../model/types";
import { Cite, Newer, Who } from "../parts/policy";
import { Letter, Sheet, SignatureLine, standingSentence, versionRows, type VersionRow } from "./parts";

/* ───────── One shape for a record from the exported run and one signed in this session ───────── */

export interface RecordData {
  source: "export" | "session";
  outcome: string;
  decision: Proposal;
  /** null: the record names nobody (a tampered example). */
  signedBy: string | null;
  signedAt: string;
  mode: string | null;
  changed: boolean;
  note: string;
  reasons: string[];
  letter: string | null;
  letterSlots: LetterSlots | undefined;
  sentAt: string | null;
  objectionUntil: string | null;
  steps: (CaseStep & { inSession?: boolean })[];
  /** null: the policy layer has not checked this record. */
  checks: Case["checks"] | null;
}

const kinds = new Map(snapshot.steps.map((s) => [s.id, s.kind]));
const isPerson = (step: string) => kinds.get(step) === "person";

/** A step the reviewer did in this session, written the way the policy layer writes a step. */
function sessionStep(c: Case, id: string, by: string, at: string): (CaseStep & { inSession: true }) | null {
  const step = snapshot.steps.find((s) => s.id === id);
  if (!step) return null;
  const policies: PolicyRef[] = step.policies
    .map((policyId) => c.policy_set.policies.find((p) => p.id === policyId))
    .filter((p): p is PolicyRef => p !== undefined);
  return { step: id, name: step.name, by, at, route: null, policies, name_shown: !c.name_hidden, inSession: true };
}

export function recordOf(c: Case, mine: CaseSession): RecordData | null {
  if (c.decision) {
    return {
      source: "export",
      outcome: c.decision.outcome,
      decision: c.decision.decision,
      signedBy: c.decision.signed_off_by,
      signedAt: c.decision.signed_at,
      mode: c.decision.mode,
      changed: c.decision.decision !== c.proposal,
      note: "",
      reasons: c.decision.reasons,
      letter: c.decision.letter ?? null,
      letterSlots: c.decision.letter_slots,
      sentAt: c.decision.sent_at ?? null,
      objectionUntil: c.decision.objection_until ?? null,
      steps: c.steps,
      checks: c.checks,
    };
  }
  const s = mine.signature;
  if (!s) return null;
  const done = [
    c.route.kind === "escalated" ? sessionStep(c, "t_review", s.by, s.reviewedAt) : null,
    sessionStep(c, "t_signoff", s.by, s.at),
  ].filter((step): step is CaseStep & { inSession: true } => step !== null);
  return {
    source: "session",
    outcome: `${s.decision === "reject" ? "rejection" : "invitation"} signed, nothing sent`,
    decision: s.decision,
    signedBy: s.by,
    signedAt: s.at,
    mode: null,
    changed: s.changed,
    note: s.note,
    reasons: s.reasons,
    letter: s.letter,
    letterSlots: c.letter_preview?.slots,
    sentAt: null,
    objectionUntil: null,
    steps: [...c.steps, ...done],
    checks: null,
  };
}

/* ───────── The screen ───────── */

export function RecordPage({ c }: { c: Case }) {
  const session = useSession();
  const record = recordOf(c, session[c.id] ?? {});
  if (!record) return null;

  const rows = versionRows(c);
  const moved = rows.filter((r) => r.newer);
  const missing = missingEvidence(c);
  const contradicted = c.score_rows.filter((row) => countedNotInCv(row).length > 0);
  const last = record.steps[record.steps.length - 1];
  const oneDocument = rows.length > 0 && rows.every((r) => r.document === rows[0]!.document) ? rows[0]!.document : null;
  const problems = record.checks?.problems ?? [];
  const warnings = record.checks?.warnings ?? [];

  return (
    <div className="rc">
      {c.tampered ? (
        <p className="rc-session" role="note">
          <strong>An example, not a case that happened.</strong> This is a copy of the record of{" "}
          <a href={href.record(c.tampered.based_on)}>{c.tampered.based_on}</a> that was changed after the decision, to show
          what the checks catch. What was changed: {c.tampered.what_was_changed}
        </p>
      ) : null}
      {record.source === "session" ? (
        <p className="rc-session" role="note">
          <strong>Signed in this session.</strong> This record is not part of the exported run. It is kept in this browser tab
          only and is gone when the tab closes; the policy layer has not checked it, and no letter was sent. Its times come
          from the prototype's clock: the moment of the snapshot plus the time this page had been open.
        </p>
      ) : null}

      {problems.length > 0 ? (
        <aside className="rc-alert" data-tone="flag" aria-labelledby="rc-problems-title">
          <h2 className="rc-alert__title" id="rc-problems-title">
            This record fails {plural(problems.length, "check")}
          </h2>
          <ul>
            {problems.map((p) => (
              <li key={p}>{sentence(p)}</li>
            ))}
          </ul>
        </aside>
      ) : null}

      <div className="rc-sheet">
      {/* The three questions */}
      <div className="rc-three">
        <section className="rc-q" aria-labelledby="rc-q1">
          <h2 className="rc-q__title" id="rc-q1">
            Which policy and version governed the decision
          </h2>
          <p className="rc-q__lead">
            Policy set <span className="cs-mono">{c.policy_set.id}</span>, fixed on{" "}
            <time dateTime={c.policy_set.taken_at}>{dateTime(c.policy_set.taken_at)}</time>
          </p>
          <ul className="rc-set">
            {rows.map((r) => (
              <li key={r.ref.id} data-moved={r.newer ? "true" : undefined}>
                <span className="rc-set__name">{r.title}</span>
                <span className="cs-mono rc-set__v">{v(r.ref.version)}</span>
              </li>
            ))}
          </ul>
          {moved.map((r) => (
            <p key={r.ref.id} className="rc-q__note">
              <strong>
                {r.title}: <span className="cs-mono">{v(r.ref.version)}</span> was used.
              </strong>{" "}
              <Newer version={r.newer!.in_effect} since={dateTime(r.newer!.effective_from)} />
            </p>
          ))}
        </section>

        <section className="rc-q" aria-labelledby="rc-q2">
          <h2 className="rc-q__title" id="rc-q2">
            What evidence was used
          </h2>
          <p className="rc-q__lead">
            {c.score === null ? (
              "No score."
            ) : (
              <>
                Score <strong className="cs-num">{c.score}</strong> of <span className="cs-num">{scoreScale(c)}</span>.
              </>
            )}{" "}
            {standingSentence(c)}
          </p>
          <ul className="rc-ev">
            <li>
              <span className="rc-ev__name">Knock-out</span>
              <span>{c.knockout.passed ? "passed" : `failed: ${c.knockout.failed_criteria.join("; ")}`}</span>
            </li>
            {c.score_rows.map((row) => (
              <li key={row.criterion} data-tone={row.evidence_missing ? "flag" : undefined}>
                <span className="rc-ev__name">{fieldLabel(row.criterion)}</span>
                <span>
                  <span className="cs-num">
                    {row.points} of {row.max_points}
                  </span>
                  : {row.read}
                </span>
              </li>
            ))}
          </ul>
          {missing.length > 0 ? (
            <p className="rc-q__note rc-q__note--flag">
              Evidence was missing: {missing.map((m) => fieldLabel(m.field)).join(", ")}.
            </p>
          ) : null}
          {contradicted.length > 0 ? (
            <p className="rc-q__note rc-q__note--flag">
              Counted, but not in the CV: {contradicted.map((row) => fieldLabel(row.criterion)).join(", ")}.
            </p>
          ) : null}
          {notCounted(c).map((n) => (
            <p key={n.criterion} className="rc-q__note">
              {notCountedSentence(n)} Not counted: {n.items.join(", ")}.
            </p>
          ))}
        </section>

        <section className="rc-q rc-q--who" aria-labelledby="rc-q3">
          <h2 className="rc-q__title" id="rc-q3">
            Who took the final action, and when
          </h2>
          <div>
            <SignatureLine
              by={record.signedBy}
              at={record.signedAt}
              label={`${record.decision === "reject" ? "Rejection" : "Invitation"} signed by`}
            />
          </div>
          <p className="rc-q__note">
            {record.changed ? `Changed from the agent's proposal to ${c.proposal}. ` : "As the agent proposed. "}
            {record.mode ? `Sign-off mode: ${record.mode}. ` : ""}
            {record.source === "session" ? "The prototype's clock." : ""}
          </p>
          {record.note ? (
            <p className="rc-q__note">
              <strong>Note of the signer:</strong> {record.note}
            </p>
          ) : null}
          {last && last.step !== "t_signoff" ? (
            <p className="rc-q__note">
              Last step: {stepName(last.name)}, by <Who by={last.by} isPerson={isPerson(last.step)} /> on{" "}
              <time dateTime={last.at}>{dateTime(last.at)}</time>.
            </p>
          ) : null}
        </section>
      </div>

      {/* Reasons, letter, objection */}
      <section className="rc-sec" aria-labelledby="rc-letter">
        <h2 className="rc-sec__title" id="rc-letter">
          {record.decision === "reject" ? "Reasons given to the candidate, and the letter" : "What the candidate was told"}
        </h2>
        {record.decision === "reject" ? (
          <div className="sn-letter">
            {record.letter ? (
              <Letter text={record.letter} slots={record.letterSlots} />
            ) : (
              <p className="sn-noletter">
                <strong>No letter in this record.</strong>
              </p>
            )}
            <dl className="sn-letter__facts">
              <div>
                <dt>Reasons in the record</dt>
                {record.reasons.length > 0 ? (
                  record.reasons.map((reason) => <dd key={reason}>{plainPoints(reason)}</dd>)
                ) : (
                  <dd>None in this record.</dd>
                )}
              </div>
              <div>
                <dt>Time to object</dt>
                <dd>
                  <strong className="cs-num">{c.objection.days} days</strong>
                  {record.objectionUntil ? (
                    <>
                      , until <time dateTime={record.objectionUntil}>{dateTime(record.objectionUntil)}</time>
                    </>
                  ) : (
                    ", counted from the day the letter is sent. It has not been sent, so there is no end date."
                  )}
                </dd>
                <dd className="sn-letter__sub">
                  Set by <Cite policy={c.objection.policy} />.
                </dd>
              </div>
              <div>
                <dt>Letter sent</dt>
                <dd>{record.sentAt ? <time dateTime={record.sentAt}>{dateTime(record.sentAt)}</time> : "Not sent."}</dd>
              </div>
            </dl>
          </div>
        ) : (
          <p className="sn-noletter">
            <strong>No letter.</strong> The decision is to invite, and the process this prototype runs ends at the invitation:
            there is no invitation letter. No objection period starts.
          </p>
        )}
      </section>

      {/* Policy versions, and where each is kept */}
      <Fold id="rc-versions" title="Policy versions, and where each is kept">
        {oneDocument ? <p className="rc-kept">All kept in: {oneDocument}.</p> : null}
        <Sheet<VersionRow>
          label="Policy versions this decision was taken on, and where each is kept"
          rows={rows}
          rowKey={(r) => r.ref.id}
          columns={[
            {
              id: "policy",
              head: "Policy",
              width: "minmax(0, 1.5fr)",
              cell: (r) => (
                <>
                  <a className="cs-cite" href={href.policy(r.ref.id)}>
                    <strong>{r.title}</strong>
                  </a>
                  <span className="sh__sub">{r.owner}</span>
                </>
              ),
            },
            { id: "version", head: "Version", width: "72px", cell: (r) => <span className="cs-mono sn-v">{v(r.ref.version)}</span> },
            {
              id: "kept",
              head: "Kept in",
              width: "minmax(0, 1.5fr)",
              cell: (r) => (
                <>
                  {oneDocument ? null : `${r.document}, `}Section <span className="cs-num">{r.section}</span>
                  <span className="sh__sub cs-mono">{r.file}</span>
                </>
              ),
            },
            {
              id: "steps",
              head: "Steps of this case it governed",
              width: "minmax(0, 1.4fr)",
              cell: (r) => {
                const names = record.steps.filter((s) => s.policies.some((p) => p.id === r.ref.id)).map((s) => stepName(s.name));
                return names.length > 0 ? names.join("; ") : "None so far";
              },
            },
          ]}
        />
      </Fold>

      {/* Steps */}
      <Fold id="rc-steps" title="What happened, step by step">
        <Sheet
          label="The steps of this case: who, when, the route taken and the policy versions used"
          rows={record.steps.map((step, index) => ({ ...step, n: index + 1 }))}
          rowKey={(s) => `${s.n}-${s.step}`}
          columns={[
            { id: "n", head: "Step", width: "44px", cell: (s) => <span className="cs-num">{s.n}</span> },
            {
              id: "name",
              head: "What",
              width: "minmax(0, 1.6fr)",
              cell: (s) => (
                <>
                  {stepName(s.name)}
                  {s.inSession ? <span className="sh__sub">In this session, not in the exported run</span> : null}
                </>
              ),
            },
            { id: "by", head: "Done by", cell: (s) => (s.by ? <Who by={s.by} isPerson={isPerson(s.step)} /> : <span className="rv-failed">Nobody named</span>) },
            { id: "at", head: "When", cell: (s) => <time dateTime={s.at}>{dateTime(s.at)}</time> },
            { id: "route", head: "Route", width: "minmax(0, 0.8fr)", cell: (s) => routeWords(s.route) || <span className="rv-none">–</span> },
            {
              id: "policies",
              head: "Policy versions",
              width: "minmax(0, 1.5fr)",
              cell: (s) =>
                s.policies.length === 0 ? (
                  <span className="rv-none">Follows no policy</span>
                ) : (
                  <span className="rc-steps__p">
                    {s.policies.map((p) => (
                      <span key={p.id}>
                        {policyVersion(p.id, p.version)?.title ?? inSentence(p.id)}{" "}
                        <span className="cs-mono">{v(p.version)}</span>
                      </span>
                    ))}
                  </span>
                ),
            },
          ]}
        />
      </Fold>

      {/* Checks */}
      <section className="rc-sec" aria-labelledby="rc-checks">
        <h2 className="rc-sec__title" id="rc-checks">
          Checks on this record
        </h2>
        {record.checks === null ? (
          <p className="rc-check" data-tone="none">
            <strong>Not checked.</strong> The policy layer checks a record when a run is exported. This record exists in this
            session only.
          </p>
        ) : problems.length === 0 && warnings.length === 0 ? (
          <p className="rc-check" data-tone="clean">
            <strong>Clean.</strong> The policy layer reports no problems and no warnings for this record.
          </p>
        ) : (
          <ul className="rc-checks">
            {problems.map((p) => (
              <li key={p} className="rc-check" data-tone="flag">
                <Check text={p} kind="problem" c={c} />
              </li>
            ))}
            {warnings.map((w) => (
              <li key={w} className="rc-check" data-tone="moved">
                <Check text={w} kind="warning" c={c} />
              </li>
            ))}
          </ul>
        )}
        <p className="rc-limit">
          The checks compare this record with the policy set and with the steps the engine recorded. They do not prove who
          pressed the button.
        </p>
      </section>
      </div>
    </div>
  );
}

/** A section that is open on a desk and folded on a phone: what a reviewer does not need first. */
function Fold({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  const narrow = useMediaQuery("(max-width: 760px)");
  if (!narrow) {
    return (
      <section className="rc-sec" aria-labelledby={id}>
        <h2 className="rc-sec__title" id={id}>
          {title}
        </h2>
        {children}
      </section>
    );
  }
  return (
    <details className="rc-sec rc-fold">
      <summary>
        <h2 className="rc-sec__title" id={id}>
          {title}
        </h2>
      </summary>
      {children}
    </details>
  );
}

/**
 * A check by its name, then what it found. The policy layer writes a check as "name: what it found"; a check
 * without a colon is its own name. The one about an older version is said with the policy's title and a date.
 */
function Check({ text, kind, c }: { text: string; kind: "problem" | "warning"; c: Case }) {
  const at = text.indexOf(":");
  const name = at < 0 ? text : text.slice(0, at);
  let found = at < 0 ? "" : sentence(text.slice(at + 1));
  // Which version was used and which is in effect stands once on the record, under the first question.
  if (/older version/i.test(name) && c.newer_versions.length > 0) {
    found = `${c.newer_versions.map((n) => policyVersion(n.id, n.applied)?.title ?? inSentence(n.id)).join("; ")}: named under the first question, with both versions.`;
  }
  return (
    <>
      <strong>{sentence(name).replace(/\.$/, "")}</strong> <span className="rc-check__kind">{kind}</span>
      {found ? <span className="rc-check__found">{found}</span> : null}
    </>
  );
}

const sentence = (text: string) => {
  const t = text.trim();
  return t.charAt(0).toUpperCase() + t.slice(1) + (/[.!?]$/.test(t) ? "" : ".");
};
