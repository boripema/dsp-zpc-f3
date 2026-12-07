// One case, three screens: review the evidence, sign, and the decision record.
// The head of the case is the queue row grown large; it carries only what does not stand larger right below.

import { Link } from "@astryxdesign/core/Link";
import type { ReactNode } from "react";
import { href, type CaseView } from "../frame/router";
import { useGlide } from "../frame/useGlide";
import { duration, humanize, inSentence, plural, ruleValue, time, v } from "../model/format";
import { ruleLabel } from "../model/labels";
import { useStudy } from "../study/study";
import { useSession, type CaseSession } from "../model/session";
import { caseById, policyVersion, snapshot, tamperedById, waitedMs } from "../model/snapshot";
import type { Case } from "../model/types";
import { Newer, Seal } from "../parts/policy";
import { RecordPage, recordOf } from "./RecordPage";
import { ReviewPage } from "./ReviewPage";
import { SignPage } from "./SignPage";
import "./case.css";

export type Screen = "review" | "sign" | "record";

export function CasePage({ id, view }: { id: string; view: CaseView }) {
  // An address can also name an example from `tampered_records`: it opens on the record layout, labelled as an example.
  const c = caseById(id) ?? tamperedById(id);
  const session = useSession();

  if (!c) {
    return (
      <div className="cp">
        <div className="ch">
          <h1 className="ch__title">
            <span className="ch__words">
              There is no case <span className="cs-mono">{id}</span> in this snapshot
            </span>
          </h1>
          <p className="ch__lede">
            The snapshot holds {snapshot.cases.map((x) => x.id).join(", ")}.{" "}
            <Link href={href.queue} hasUnderline color="primary">
              Back to the queue
            </Link>
          </p>
        </div>
      </div>
    );
  }

  const mine = c.tampered ? {} : (session[c.id] ?? {});
  const recorded = c.status === "decided" || Boolean(mine.signature);
  const canSign = !recorded && mine.choice !== undefined && mine.choice.kind !== "more";

  // The address asks for a screen; the state of the case decides whether it exists yet.
  let screen: Screen = recorded ? "record" : "review";
  let notice: ReactNode = null;
  if (view === "sign" && canSign) screen = "sign";
  if (view === "sign" && !recorded && !canSign) {
    notice = "There is nothing to sign yet: first look at the evidence and choose what you want to sign.";
  }
  if (view === "record" && !recorded) {
    notice = "This case has no decision record yet: nobody has signed it.";
  }

  return (
    <div className="cp">
      <CaseHead c={c} mine={mine} screen={screen} canSign={canSign} recorded={recorded} />
      {notice ? (
        <p className="cp-notice" role="status">
          {notice}
        </p>
      ) : null}
      {screen === "review" ? <ReviewPage c={c} /> : null}
      {screen === "sign" && mine.choice ? <SignPage c={c} choice={mine.choice} /> : null}
      {screen === "record" ? <RecordPage c={c} /> : null}
    </div>
  );
}

/* ───────── The head: the queue row, grown ───────── */

interface HeadProps {
  c: Case;
  mine: CaseSession;
  screen: Screen;
  canSign: boolean;
  recorded: boolean;
}

function CaseHead({ c, mine, screen, canSign, recorded }: HeadProps) {
  const record = recorded ? recordOf(c, mine) : null;
  const participant = useStudy().participantMode;
  const back = recorded
    ? { to: href.records, label: "Decision records" }
    : { to: href.queue, label: "Sign-off queue" };
  const words =
    screen === "record" && record
      ? record.outcome
      : screen === "sign" && mine.choice
        ? `you are about to sign: ${mine.choice.decision}`
        : `agent proposes to ${c.proposal}`;

  // In the document the heading comes first; on screen the way back and the trail stay above it (see .ch__top).
  return (
    <div className="ch" style={{ viewTransitionName: `row-${c.id}` }}>
      <h1 className="ch__title">
        <span className="ch__id cs-mono">{c.tampered ? c.tampered.based_on : c.id}</span>{" "}
        {c.tampered ? <span className="ch__example">example of a changed record</span> : null}{" "}
        <span className="ch__words">{words}</span>
      </h1>

      <div className="ch__top">
        <p className="ch__back">
          <Link href={back.to} hasUnderline color="secondary">
            {back.label}
          </Link>
        </p>
        {c.status === "waiting" ? <Trail c={c} screen={screen} canSign={canSign} recorded={recorded} /> : null}
      </div>

      <dl className="ch__facts">
        {record ? null : (
          <>
            <div>
              <dt>Waiting</dt>
              <dd className="cs-num">
                {duration(waitedMs(c))}
                <span className="ch__sub">
                  since <time dateTime={c.last_step_at}>{time(c.last_step_at)}</time>
                </span>
              </dd>
            </div>
            <div>
              <dt>Route</dt>
              <dd>
                {humanize(c.route.kind)}
                <span className="ch__sub">{inSentence(c.route.reason)}</span>
              </dd>
            </div>
            <div className="ch__policy">
              <dt>Policy set</dt>
              <dd>
                {c.newer_versions.length === 0 ? (
                  <>All {plural(c.policy_set.policies.length, "policy", "policies")} as now in effect</>
                ) : (
                  c.newer_versions.map((n) => (
                    <span key={n.id} className="ch__moved">
                      {policyVersion(n.id, n.in_effect)?.title ?? humanize(n.id)}: {n.in_flight === "keep" ? "keeps" : "started on"}{" "}
                      <span className="cs-mono ch__applied">{v(n.applied)}</span>{" "}
                      <Newer version={n.in_effect} since={time(n.effective_from)} />
                      <span className="ch__sub">
                        {n.in_flight === "keep"
                          ? "The policy lets a running case finish on the version it started with."
                          : "The policy has a running case screened again under the new version."}{" "}
                        {n.changes.map((r) => `${ruleLabel(r.rule)}: ${ruleValue(r.from)} for this case; ${v(n.in_effect)} gives ${ruleValue(r.to)}.`).join(" ")}
                      </span>
                    </span>
                  ))
                )}
                <span className="ch__sub">
                  {plural(c.policy_set.policies.length, "policy", "policies")}, fixed at{" "}
                  <time dateTime={c.policy_set.taken_at}>{time(c.policy_set.taken_at)}</time>
                </span>
              </dd>
            </div>
          </>
        )}
        {c.added_for_test && !c.tampered && !participant ? (
          <div>
            <dt>This case</dt>
            <dd>Added for testing</dd>
          </div>
        ) : null}
        {c.name_hidden ? (
          <div>
            <dt>Candidate name</dt>
            <dd>
              <Seal by={c.non_bias} />
            </dd>
          </div>
        ) : null}
      </dl>
    </div>
  );
}

/* ───────── The way to a signature runs through the evidence ───────── */

function Trail({ c, screen, canSign, recorded }: { c: Case; screen: Screen; canSign: boolean; recorded: boolean }) {
  const { containerRef, glideRef } = useGlide<HTMLElement, HTMLSpanElement>({
    selector: ".tr__step[href]",
    rest: '.tr__step[aria-current="step"]',
    dep: `${c.id}:${screen}`,
    axis: "x",
  });

  const steps: { id: Screen; label: string; to: string | null; why: string }[] = [
    {
      id: "review",
      label: "Review",
      to: recorded ? null : href.case(c.id),
      why: "This case is signed; the evidence is in its record.",
    },
    {
      id: "sign",
      label: "Sign",
      to: canSign ? href.sign(c.id) : null,
      why: recorded ? "This case is signed." : "Opens after you have chosen what to sign.",
    },
    {
      id: "record",
      label: "Record",
      to: recorded ? href.record(c.id) : null,
      why: "There is a record once the case is signed.",
    },
  ];

  return (
    <nav className="tr" aria-label={`Steps for case ${c.id}`} ref={containerRef}>
      <span className="tr__glide" ref={glideRef} aria-hidden="true" />
      <ol className="tr__list">
        {steps.map((s) => (
          <li key={s.id}>
            {s.to ? (
              <a className="tr__step" href={s.to} aria-current={screen === s.id ? "step" : undefined}>
                {s.label}
              </a>
            ) : (
              <span className="tr__step" aria-disabled="true" title={s.why}>
                {s.label}
                <span className="cs-sr">. {s.why}</span>
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
