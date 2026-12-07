// Screen 1: what waits for a signature, oldest first.
// There is no way to sign from here, and no way to sign several at once: a signature is given in the case.
// What holds for every row (the policy set, a version that moved) is said once, above the list;
// a row only carries what makes it differ from the rest.

import { Button } from "@astryxdesign/core/Button";
import { Link } from "@astryxdesign/core/Link";
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from "@astryxdesign/core/Table";
import { href } from "../frame/router";
import { useGlide } from "../frame/useGlide";
import { useMediaQuery } from "../frame/useMediaQuery";
import { dateTime, duration, humanize, inSentence, plural, ruleValue, time, v } from "../model/format";
import { setDemo, useDemo } from "../model/demo";
import { notCounted, notCountedSentence } from "../model/evidence";
import { ruleLabel } from "../model/labels";
import { useStudy } from "../study/study";
import { useSession, type CaseSession, type Session } from "../model/session";
import {
  changesWhileWaiting,
  policyVersion,
  scoreScale,
  signer,
  standing,
  touchedByPerson,
  waitedMs,
  type ChangeWhileWaiting,
} from "../model/snapshot";
import { inQueue, signedHere } from "../model/state";
import type { Case, PolicyCite } from "../model/types";
import { Cite, inFlightForCase, Newer } from "../parts/policy";
import "./queue.css";

const WIDE = "(min-width: 1000px)";

/** What still waits: the exported queue without the cases signed in this session. */
const useQueue = (): Case[] => inQueue(useSession());

export function QueuePage() {
  const wide = useMediaQuery(WIDE);
  const session = useSession();
  const demo = useDemo();
  const cases = inQueue(session);
  const signed = signedHere(session);
  const { containerRef, glideRef } = useGlide<HTMLDivElement, HTMLSpanElement>({
    selector: "[data-row]",
    dep: `${wide}:${cases.length}`,
  });

  if (demo.queueFailed) return <QueueFailed />;
  if (cases.length === 0) return <EmptyQueue signed={signed} />;

  // The oldest case nobody has opened yet carries the one main action of the page.
  const next = cases.find((c) => !session[c.id]?.opened) ?? cases[0]!;
  const shared = sharedPolicy(cases);

  return (
    <div className="q">
      <QueueHead signed={signed} />
      <PolicyNotice shared={shared} />

      <section className="q-list">
        <h2 id="q-list-title" className="cs-sr">
          Waiting cases, oldest first
        </h2>
        <div className="q-glidebox" ref={containerRef}>
          <span className="q-glide" ref={glideRef} aria-hidden="true" />
          {shared.scoring || shared.thresholds ? (
            <p className="q-by">
              {shared.scoring ? (
                <>
                  Scores by <Cite policy={shared.scoring} />.{" "}
                </>
              ) : null}
              {shared.thresholds ? (
                <>
                  Thresholds by <Cite policy={shared.thresholds} />.
                </>
              ) : null}
            </p>
          ) : null}
          {wide ? (
            <QueueTable next={next} session={session} shared={shared} />
          ) : (
            <QueueCards next={next} session={session} shared={shared} />
          )}
        </div>
        <Notes />
      </section>
    </div>
  );
}

/* ───────── The head: one figure, who signs, and what the list is made of ───────── */

function QueueHead({ signed }: { signed: Case[] }) {
  const cases = useQueue();
  const oldest = cases[0]!;
  const escalated = cases.filter((c) => c.route.kind === "escalated").length;
  const rejects = cases.filter((c) => c.proposal === "reject").length;
  const sealed = cases.filter((c) => c.name_hidden);
  const seal = sealed[0]?.non_bias;

  return (
    <div className="q-head">
      <div className="q-head__main">
        <h1 className="q-head__title">
          <span className="q-head__figure cs-num">{cases.length}</span>{" "}
          <span className="q-head__words">
            {cases.length === 1 ? "proposal waits" : "proposals wait"} for your signature
          </span>
        </h1>
        <p className="q-head__lede">
          You sign as <strong className="q-head__signer">{signer.name}</strong>
          {signer.role ? `, ${signer.role}` : ""}. Oldest first: <span className="cs-mono">{oldest.id}</span> has waited{" "}
          <span className="cs-num">{duration(waitedMs(oldest))}</span>. Each case is opened and signed on its own.
        </p>
        <SignedHere signed={signed} />
      </div>
      <dl className="q-facts">
        <div>
          <dt>Agent proposes</dt>
          <dd>
            {plural(rejects, "rejection")}, {plural(cases.length - rejects, "invitation")}
          </dd>
        </div>
        <div>
          <dt>Route</dt>
          <dd>
            {escalated} escalated for review, {cases.length - escalated} clear
          </dd>
        </div>
        <div>
          <dt>Candidate names</dt>
          <dd>
            {sealed.length === cases.length ? "Sealed" : `Sealed on ${sealed.length} of ${cases.length}`}
            {seal ? (
              <>
                {" "}
                by <Cite policy={seal} />
              </>
            ) : null}
          </dd>
        </div>
      </dl>
    </div>
  );
}

/** Cases signed in this session have left the queue; say where they went. */
function SignedHere({ signed }: { signed: Case[] }) {
  if (signed.length === 0) return null;
  return (
    <p className="q-head__signed">
      {plural(signed.length, "case")} signed in this session ({signed.map((c) => c.id).join(", ")}):{" "}
      <Link href={href.records} hasUnderline color="primary">
        see {signed.length === 1 ? "its record" : "their records"}
      </Link>
      . Not part of the exported run.
    </p>
  );
}

/* ───────── What holds for every row: the policy set, and versions that moved ───────── */

interface Shared {
  /** The policy-set id, when every case has the same one. */
  setId: string | null;
  from: string;
  to: string;
  /** Changes that reach most or all waiting cases: said once, above the list. The other rows say they differ. */
  common: ChangeWhileWaiting[];
  /** Changes that reach a few: said in those rows. */
  partial: ChangeWhileWaiting[];
  /** One version for every case, per policy that puts a number in the list; null when the cases differ. */
  thresholds: PolicyCite | null;
  scoring: PolicyCite | null;
  knockout: PolicyCite | null;
  /** The thresholds themselves, when every case has the same. */
  band: Case["band"] | null;
}

const sameCite = (list: PolicyCite[]): PolicyCite | null =>
  list.length > 0 && list.every((p) => p.id === list[0]!.id && p.version === list[0]!.version) ? list[0]! : null;

function sharedPolicy(cases: Case[]): Shared {
  const changes = changesWhileWaiting(cases);
  const taken = cases.map((c) => c.policy_set.taken_at).sort();
  const first = cases[0]!;
  const sameBand = cases.every(
    (c) =>
      c.band.invite_at === first.band.invite_at &&
      c.band.reject_below === first.band.reject_below &&
      scoreScale(c) === scoreScale(first),
  );
  return {
    setId: cases.every((c) => c.policy_set.id === first.policy_set.id) ? first.policy_set.id : null,
    from: taken[0]!,
    to: taken[taken.length - 1]!,
    common: changes.filter((change) => change.cases.length * 2 > cases.length),
    partial: changes.filter((change) => change.cases.length * 2 <= cases.length),
    thresholds: sameCite(cases.map((c) => c.band.policy)),
    scoring: sameCite(cases.map((c) => c.scoring_policy)),
    knockout: sameCite(cases.map((c) => c.knockout.policy)),
    band: sameBand ? first.band : null,
  };
}

/** The conclusion first: which version these cases keep. Then what is in effect now, with the mark on what changed. */
function PolicyNotice({ shared }: { shared: Shared }) {
  const cases = useQueue();
  const all = `All ${plural(cases.length, "case")}`;
  const count = (change: ChangeWhileWaiting) =>
    change.cases.length === cases.length ? all : `${change.cases.length} of ${plural(cases.length, "case")}`;
  // Rows that do not follow what is said here: a change of their own, or not reached by a change most rows share.
  const differing = cases.filter(
    (c) =>
      shared.partial.some((change) => change.cases.includes(c)) ||
      shared.common.some((change) => !change.cases.includes(c)),
  );

  return (
    <aside className="q-change" aria-labelledby="q-change-title">
      <h2 className="q-change__title" id="q-change-title">
        {shared.setId ? (
          <>
            Policy set <span className="cs-mono">{shared.setId}</span>
          </>
        ) : (
          "Policy sets differ between cases"
        )}
        , fixed for each case when it arrived (<time dateTime={shared.from}>{time(shared.from)}</time>
        {shared.from === shared.to ? null : (
          <>
            {" "}
            to <time dateTime={shared.to}>{time(shared.to)}</time>
          </>
        )}
        )
      </h2>

      {shared.common.length === 0 && shared.partial.length === 0 ? (
        <p className="q-change__policy">
          <strong>{all} are on the versions in effect now.</strong>
        </p>
      ) : null}

      <ul className="q-change__list">
        {shared.common.map((change) => {
          const title = change.policy?.title ?? humanize(change.id);
          return (
            <li key={`${change.id}-${change.in_effect}`} className="q-change__item">
              <div className="q-change__text">
                <p className="q-change__policy">
                  <strong>
                    {count(change)} {change.in_flight === "keep" ? "keep" : "started on"}{" "}
                    <span className="cs-mono">{v(change.applied)}</span> of {title}
                  </strong>
                </p>
                <p className="q-change__what">
                  <Newer version={change.in_effect} since={dateTime(change.effective_from)} />
                  {change.policy ? <> (section <span className="cs-num">{change.policy.section}</span>)</> : null}.{" "}
                  {change.in_flight === "keep"
                    ? "The policy lets a running case finish on the version it started with."
                    : `The policy stops a rejection at the release gate until the case is screened again under ${v(change.in_effect)}.`}{" "}
                  <ChangedRules change={change} />
                </p>
              </div>
              <p className="q-change__link">
                <Link href={href.policy(change.id)} isStandalone hasUnderline color="primary">
                  Open the policy
                </Link>
              </p>
            </li>
          );
        })}
      </ul>

      {differing.length > 0 ? (
        <p className="q-change__what">
          {differing.length === 1 ? "1 case differs" : `${differing.length} cases differ`} from this; each says so in its
          row.
        </p>
      ) : null}
    </aside>
  );
}

/** "Days to object: these cases 28, v3 gives 21": what holds first, the mark on what changed. */
function ChangedRules({ change }: { change: ChangeWhileWaiting }) {
  if (change.changes.length === 0) return <>{change.change_note}</>;
  return (
    <>
      {change.changes.map((r, i) => (
        <span key={r.rule} className="q-change__rule">
          {i > 0 ? "; " : null}
          {ruleLabel(r.rule)}: these cases <span className="cs-num">{ruleValue(r.from)}</span>, {v(change.in_effect)} gives{" "}
          <mark className="cs-num">{ruleValue(r.to)}</mark>
        </span>
      ))}
    </>
  );
}

/* ───────── The list, wide: a table with one shared score scale ───────── */

interface ListProps {
  next: Case;
  session: Session;
  shared: Shared;
}

function QueueTable({ next, session, shared }: ListProps) {
  const cases = useQueue();
  const scale = scoreScale(cases[0]!);

  return (
    <Table density="balanced" dividers="rows" verticalAlign="top" className="q-table" aria-labelledby="q-list-title">
      <TableHeader>
        <TableRow isHeaderRow>
          <TableHeaderCell scope="col" className="q-th q-th--case">
            Case
          </TableHeaderCell>
          <TableHeaderCell scope="col" className="q-th q-th--proposal">
            Agent proposes
          </TableHeaderCell>
          <TableHeaderCell scope="col" className="q-th q-th--score">
            Score
          </TableHeaderCell>
          <TableHeaderCell scope="col" className={shared.band ? "q-th q-th--track" : "q-th q-th--track q-th--track-plain"}>
            {shared.band ? (
              <ScaleHead band={shared.band} scale={scale} />
            ) : (
              "Against each case's own thresholds"
            )}
          </TableHeaderCell>
          <TableHeaderCell scope="col" className="q-th q-th--why">
            Why it is here
          </TableHeaderCell>
          <TableHeaderCell scope="col" className="q-th q-th--sign">
            Your signature
          </TableHeaderCell>
        </TableRow>
      </TableHeader>
      <TableBody>
        {cases.map((c) => (
          <TableRow key={c.id} data-row={c.id}>
            <TableCell className="q-td q-td--case">
              <CaseId c={c} />
              <Waited c={c} />
            </TableCell>
            <TableCell className="q-td q-td--proposal">
              <Proposal c={c} />
            </TableCell>
            <TableCell className="q-td q-td--score">
              <Score c={c} by={shared.scoring ? null : c.scoring_policy} />
            </TableCell>
            <TableCell className="q-td q-td--track">
              <ScoreTrack c={c} labelled={!shared.band} />
            </TableCell>
            <TableCell className="q-td q-td--why">
              <Why c={c} shared={shared} />
            </TableCell>
            <TableCell className="q-td q-td--sign">
              <Signature c={c} isNext={c.id === next.id} mine={session[c.id]} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** The version of the policy a number comes from, right where the number stands. */
function By({ policy }: { policy: PolicyCite }) {
  return (
    <span className="q-by" title={`${policy.title} ${v(policy.version)}, section ${policy.section}`}>
      <span className="cs-mono">{v(policy.version)}</span>
      <span className="cs-sr">
        {" "}
        of {policy.title}, section {policy.section}
      </span>
    </span>
  );
}

/** The header of the scale: the policy version the two thresholds come from, three zones, the two figures. */
function ScaleHead({ band, scale }: { band: Case["band"]; scale: number }) {
  const lo = (band.reject_below / scale) * 100;
  const hi = (band.invite_at / scale) * 100;
  return (
    <span className="q-scale">
      <span className="cs-sr">
        Score against the thresholds: reject below {band.reject_below}, a person reviews from {band.reject_below}, invite at{" "}
        {band.invite_at}.
      </span>
      <span className="q-scale__zones" aria-hidden="true">
        <span className="q-scale__zone" style={{ left: 0, width: `${lo}%` }}>
          reject
        </span>
        <span className="q-scale__zone q-scale__zone--review" style={{ left: `${lo}%`, width: `${hi - lo}%` }}>
          review
        </span>
        <span className="q-scale__zone" style={{ left: `${hi}%`, width: `${100 - hi}%` }}>
          invite
        </span>
        <span className="q-scale__at cs-num" style={{ left: `${lo}%` }}>
          {band.reject_below}
        </span>
        <span className="q-scale__at cs-num" style={{ left: `${hi}%` }}>
          {band.invite_at}
        </span>
      </span>
    </span>
  );
}

/* ───────── The list, narrow: the same parts, one case under the other ───────── */

function QueueCards({ next, session, shared }: ListProps) {
  const cases = useQueue();
  return (
    <ul className="q-cards">
      {cases.map((c) => (
        <li key={c.id} className="q-card" data-row={c.id}>
          <div className="q-card__top">
            <CaseId c={c} />
            <Waited c={c} />
          </div>
          <div className="q-card__proposal">
            <span className="q-label">Agent proposes</span>
            <Proposal c={c} />
          </div>
          <div className="q-card__score">
            <span className="q-label">Score</span>
            <Score c={c} by={null} withConfidence />
          </div>
          <div className="q-card__track">
            <ScoreTrack c={c} labelled noteOnTrack={false} />
          </div>
          <div className="q-card__why">
            <Why c={c} shared={shared} />
          </div>
          <div className="q-card__sign">
            <Signature c={c} isNext={c.id === next.id} mine={session[c.id]} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/* ───────── The parts of a row ───────── */

function CaseId({ c }: { c: Case }) {
  return (
    <span className="q-case__id cs-mono">{c.id}</span>
  );
}

function Waited({ c }: { c: Case }) {
  return (
    <span className="q-sub cs-num">
      waiting {duration(waitedMs(c))}
      <span className="cs-sr">, since {dateTime(c.last_step_at)}</span>
    </span>
  );
}

function Proposal({ c }: { c: Case }) {
  return <span className="q-proposal">{humanize(c.proposal)}</span>;
}

function Score({ c, by, withConfidence = false }: { c: Case; by: PolicyCite | null; withConfidence?: boolean }) {
  if (c.score === null) {
    return (
      <span className="q-score q-score--none">
        <span aria-hidden="true">–</span>
        <span className="cs-sr">not scored</span>
      </span>
    );
  }
  return (
    <span className="q-score">
      <span className="q-score__n cs-num">{c.score}</span>
      {by ? <By policy={by} /> : null}
      {withConfidence && c.confidence === "low" ? <span className="q-sub">low confidence</span> : null}
    </span>
  );
}

const standingWords = {
  invite: (c: Case) => `at or above the invite line of ${c.band.invite_at}`,
  review: (c: Case) => `in the review band, ${c.band.reject_below} to ${c.band.invite_at - 1}`,
  reject: (c: Case) => `below the reject line of ${c.band.reject_below}`,
  unscored: () => "not scored",
} as const;

/** The score on a scale every row shares, with the band in which a person must review. */
function ScoreTrack({
  c,
  labelled = false,
  noteOnTrack = true,
}: {
  c: Case;
  /** Print the two thresholds under the line (when no header does it for all rows). */
  labelled?: boolean;
  /** Say "low confidence" under the dot; off where the figure next to the track says it. */
  noteOnTrack?: boolean;
}) {
  const scale = scoreScale(c);
  const lo = (c.band.reject_below / scale) * 100;
  const hi = (c.band.invite_at / scale) * 100;
  const where = standing(c);
  const at = c.score === null ? 0 : Math.min(100, Math.max(0, (c.score / scale) * 100));
  const low = c.confidence === "low";
  const label =
    c.score === null
      ? "Not scored"
      : `Score ${c.score} of ${scale}: ${standingWords[where](c)}${low ? ", low confidence" : ""}`;

  return (
    <span className="q-track" role="img" aria-label={label} data-standing={where} data-labelled={labelled || undefined}>
      <span className="q-track__band" style={{ left: `${lo}%`, width: `${hi - lo}%` }} />
      <span className="q-track__rail" />
      {c.score === null ? (
        <span className="q-track__none">not scored</span>
      ) : (
        <>
          <span className="q-track__dot" data-confidence={c.confidence ?? undefined} style={{ left: `${at}%` }} />
          {low && noteOnTrack ? (
            <span className="q-track__note" data-side={at < 25 ? "start" : at > 75 ? "end" : "middle"} style={{ left: `${at}%` }}>
              low confidence
            </span>
          ) : null}
        </>
      )}
      {labelled ? (
        <>
          <span className="q-track__at cs-num" style={{ left: `${lo}%` }}>
            {c.band.reject_below}
          </span>
          <span className="q-track__at cs-num" style={{ left: `${hi}%` }}>
            {c.band.invite_at}
          </span>
        </>
      ) : null}
    </span>
  );
}

/** Why the case is here, the policy version behind a knock-out, and only what makes this row differ from the rest. */
function Why({ c, shared }: { c: Case; shared: Shared }) {
  const reason = inSentence(c.route.reason);
  const own = c.newer_versions.filter((n) => shared.partial.some((p) => p.id === n.id && p.in_effect === n.in_effect));
  const current = shared.common.filter((change) => !c.newer_versions.some((n) => n.id === change.id));
  const otherSet = shared.setId === null;
  const participant = useStudy().participantMode;

  return (
    <span className="q-why">
      <span className="q-why__kind">{humanize(c.route.kind)}</span>
      <span className="q-why__reason">
        {reason.charAt(0).toUpperCase() + reason.slice(1)}.
        {c.knockout.passed ? null : (
          <>
            {" "}
            <span className="q-why__by">
              <Cite policy={c.knockout.policy} />.
            </span>
          </>
        )}
        {c.route.kind === "clear" && !touchedByPerson(c) ? " No person has looked at it yet." : null}
      </span>
      {own.map((n) => (
        <span key={n.id} className="q-why__differs">
          {n.in_flight === "keep" ? "Keeps" : "Started on"} <span className="cs-mono">{v(n.applied)}</span> of{" "}
          {policyVersion(n.id, n.in_effect)?.title ?? humanize(n.id)}. <Newer version={n.in_effect} since={time(n.effective_from)} />{" "}
          {n.in_flight === "recheck" ? inFlightForCase.recheck(n.applied, n.in_effect) : null}
        </span>
      ))}
      {current.map((change) => (
        <span key={change.id} className="q-why__differs">
          <mark>
            On <span className="cs-mono">{v(change.in_effect)}</span>
          </mark>{" "}
          of {change.policy?.title ?? humanize(change.id)}, unlike most.
        </span>
      ))}
      {otherSet ? (
        <span className="q-why__differs">
          Policy set <span className="cs-mono">{c.policy_set.id}</span>
        </span>
      ) : null}
      {notCounted(c)
        .filter((n) => n.counted === 0)
        .map((n) => (
          <span key={n.criterion} className="q-why__differs q-why__counted">
            {notCountedSentence(n)}
          </span>
        ))}
      {c.added_for_test && !participant ? <span className="q-why__differs q-why__added">Added for testing</span> : null}
    </span>
  );
}

/** What this session knows about a case. None of it is in a record, and "not opened" is not worth a word. */
function sessionState(mine: CaseSession | undefined): string | null {
  if (mine?.choice?.kind === "more") return "More asked";
  if (mine?.choice) return "Chosen, not signed";
  if (mine?.opened) return "Opened";
  return null;
}

function Signature({ c, isNext, mine }: { c: Case; isNext: boolean; mine: CaseSession | undefined }) {
  const state = sessionState(mine);
  return (
    <span className="q-sign">
      <span className="q-sign__state">{state}</span>
      <Button href={href.case(c.id)} label={`Review ${c.id}`} variant={isNext ? "primary" : "secondary"} size="sm">
        Review
      </Button>
    </span>
  );
}

/* ───────── Under the list: how to read the scale, and what the session keeps ───────── */

function Notes() {
  const cases = useQueue();
  const anyLow = cases.some((c) => c.confidence === "low");
  return (
    <div className="q-notes">
      <ul className="q-legend">
        <li>
          <span className="q-key q-key--band" aria-hidden="true" />
          <span>In the shaded band a person reviews. Outside it the agent proposes on the score alone.</span>
        </li>
        {anyLow ? (
          <li>
            <span className="q-key q-key--open" aria-hidden="true" />
            <span>An open dot is a score with low confidence: evidence was missing.</span>
          </li>
        ) : null}
      </ul>
      <p>
        “Opened”, “Chosen” and “More asked” are a trace of this browser session only. They are not written to any record,
        and nothing here is signed until you sign it in the case.
      </p>
    </div>
  );
}

/** The waiting cases could not be read. This must never look like an empty queue: no figure, no "0". */
function QueueFailed() {
  return (
    <div className="q">
      <div className="q-failed" role="alert">
        <h1 className="q-failed__title">The queue did not load</h1>
        <p>
          <strong>This is not an empty queue.</strong> The waiting cases could not be read, so it is not known how many
          wait. Nothing was signed, sent or changed.
        </p>
        <p>
          Decision records and policies were read and can be opened:{" "}
          <Link href={href.records} hasUnderline color="primary">
            Decision records
          </Link>
          ,{" "}
          <Link href={href.policies} hasUnderline color="primary">
            Policies
          </Link>
          .
        </p>
        <p>
          <Button label="Try again" variant="primary" onClick={() => setDemo({ queueFailed: false })} />
        </p>
      </div>
    </div>
  );
}

function EmptyQueue({ signed }: { signed: Case[] }) {
  return (
    <div className="q q--empty">
      <div className="q-head">
        <div className="q-head__main">
          <h1 className="q-head__title">
            <span className="q-head__figure cs-num">0</span>{" "}
            <span className="q-head__words">proposals wait for your signature</span>
          </h1>
          <p className="q-head__lede">
            Nothing is waiting. Signed cases are in{" "}
            <Link href={href.records} hasUnderline>
              Decision records
            </Link>
            .
          </p>
          <SignedHere signed={signed} />
        </div>
      </div>
    </div>
  );
}
