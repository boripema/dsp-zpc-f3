// Review: what the CV says next to what screening counted and the rule, for every knock-out rule and every
// criterion. The screen lays the two side by side and says what was not counted; whether that is right is for
// the reviewer to judge. Only what cannot be a judgement is flagged: evidence that is missing, and something
// counted that the CV does not say. The choice at the end opens only after the evidence has been in view.

import { Button } from "@astryxdesign/core/Button";
import { RadioList, RadioListItem } from "@astryxdesign/core/RadioList";
import { TextArea } from "@astryxdesign/core/TextArea";
import { useEffect, useState } from "react";
import { href, navigate } from "../frame/router";
import {
  countedNotInCv,
  missingEvidence,
  notCounted,
  notCountedSentence,
  say,
  unusedCvFields,
  type MissingEvidence,
  type NotCounted,
} from "../model/evidence";
import { humanize, inSentence } from "../model/format";
import { fieldLabel } from "../model/labels";
import { choose, markOpened, useSession, type ChoiceKind } from "../model/session";
import { prototypeNow, scoreScale } from "../model/snapshot";
import type { Case, KnockoutRow, Proposal, ScoreRow } from "../model/types";
import { Cite } from "../parts/policy";
import { BigScale, Evidence, GateList, Sheet, standingSentence, useEvidenceGate, type Column } from "./parts";

const SECTIONS = [
  { id: "standing", label: "Score against the thresholds" },
  { id: "knockout", label: "Knock-out criteria" },
  { id: "points", label: "Points per criterion" },
];

type PointRow = { criterion: string; row: ScoreRow };

export function ReviewPage({ c }: { c: Case }) {
  useEffect(() => markOpened(c.id), [c.id]);

  const gate = useEvidenceGate(c.id, "review", SECTIONS);
  const missing = missingEvidence(c);
  const uncounted = notCounted(c);
  const rest = unusedCvFields(c);

  // An unscored case has no criteria rows; what is left of its CV is listed under "also in the CV".
  const pointRows: PointRow[] = c.score_rows.map((row) => ({ criterion: row.criterion, row }));

  return (
    <div className="rv">
      <Flags missing={missing} uncounted={uncounted} id="rv-flags" />

      <Evidence
        id="standing"
        title="Score against the thresholds"
        gateRef={gate.register("standing")}
        cite={
          <>
            Thresholds from <Cite policy={c.band.policy} />
          </>
        }
      >
        <div className="rv-standing">
          <div className="rv-standing__figure">
            <p className="rv-standing__score cs-num">
              {c.score === null ? "–" : c.score}
              {c.score === null ? null : <span className="rv-standing__of"> of {scoreScale(c)}</span>}
            </p>
            <p className="rv-standing__words">{standingSentence(c)}</p>
            {c.confidence === "low" ? (
              <p className="rv-standing__low">Low confidence: the score rests on evidence that was not found.</p>
            ) : null}
            <p className="rv-standing__route">
              <strong>{humanize(c.route.kind)}.</strong> {sentence(inSentence(c.route.reason))}.
            </p>
          </div>
          <BigScale c={c} />
        </div>
      </Evidence>

      <Evidence
        id="knockout"
        title="Knock-out criteria"
        gateRef={gate.register("knockout")}
        cite={<Cite policy={c.knockout.policy} />}
      >
        <Sheet<KnockoutRow>
          label="Knock-out criteria: what the rule asks, the CV, what screening read, and the result"
          rows={c.knockout.rows}
          rowKey={(r) => r.rule}
          tone={(r) => (r.passed ? undefined : "flag")}
          columns={[
            { id: "rule", head: "The rule asks for", width: "minmax(0, 1.3fr)", cell: (r) => sentence(r.requires) },
            { id: "cv", head: "The CV says", cell: (r) => <Value v={c.cv[r.cv_field]} /> },
            { id: "read", head: "Screening read", cell: (r) => r.read },
            {
              id: "result",
              head: "Result",
              width: "minmax(0, 0.6fr)",
              cell: (r) => <strong className={r.passed ? undefined : "rv-failed"}>{r.passed ? "Passed" : "Failed"}</strong>,
            },
          ]}
        />
        <p className="rv-result" data-tone={c.knockout.passed ? undefined : "flag"}>
          <strong>{c.knockout.passed ? "Passed all knock-out criteria." : "Failed a knock-out criterion."}</strong>{" "}
          {c.knockout.passed ? null : `${c.knockout.failed_criteria.join("; ")}.`}
        </p>
      </Evidence>

      <Evidence
        id="points"
        title="Points per criterion"
        gateRef={gate.register("points")}
        cite={<Cite policy={c.scoring_policy} />}
      >
        {pointRows.length > 0 ? (
          <Sheet<PointRow>
            label="Points per criterion: the CV, what screening counted, the points and the rule"
            rows={pointRows}
            rowKey={(r) => r.criterion}
            tone={(r) => (r.row.evidence_missing || countedNotInCv(r.row).length > 0 ? "flag" : undefined)}
            columns={pointColumns}
          />
        ) : null}
        {c.score_rows.length === 0 ? (
          <p className="rv-result">
            <strong>No points were given.</strong> {standingSentence(c)}
          </p>
        ) : null}
        {rest.length > 0 ? (
          <dl className="rv-rest">
            <dt>Also in the CV, not read by a rule above</dt>
            {rest.map((key) => (
              <dd key={key}>
                {fieldLabel(key)}: {say(c.cv[key])}
              </dd>
            ))}
          </dl>
        ) : null}
      </Evidence>

      <Decide c={c} sections={SECTIONS} seen={gate.seen} open={gate.open} missing={missing} uncounted={uncounted} />
    </div>
  );
}

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function Value({ v }: { v: unknown }) {
  return <span className={v === null || v === undefined ? "rv-none" : undefined}>{say(v)}</span>;
}

const pointColumns: Column<PointRow>[] = [
  { id: "criterion", head: "Criterion", width: "minmax(0, 0.7fr)", cell: (r) => <strong>{fieldLabel(r.criterion)}</strong> },
  { id: "cv", head: "The CV says", cell: (r) => <Value v={r.row.cv_value} /> },
  { id: "read", head: "Screening counted", cell: (r) => <Counted row={r.row} /> },
  { id: "points", head: "Points", width: "148px", cell: (r) => <Points row={r.row} /> },
  { id: "rule", head: "The rule", width: "minmax(0, 1.3fr)", cell: (r) => sentence(r.row.rule) },
];

/** Screening's own words for what it read, then, plainly, what from the CV it did not count. */
function Counted({ row }: { row: ScoreRow }) {
  const extra = countedNotInCv(row);
  return (
    <>
      <span>{sentence(row.read)}</span>
      {row.not_counted.length > 0 ? (
        <span className="rv-notcounted">
          {Array.isArray(row.cv_value) && row.not_counted.length === row.cv_value.length
            ? "None of what the CV names was counted."
            : `Not counted: ${row.not_counted.join(", ")}`}
        </span>
      ) : null}
      {extra.length > 0 ? (
        <span className="rv-gap" data-tone="flag">
          Counted, but not in the CV: {extra.join(", ")}
        </span>
      ) : null}
    </>
  );
}

function Points({ row }: { row: ScoreRow }) {
  const share = row.max_points > 0 ? Math.min(100, Math.max(0, (row.points / row.max_points) * 100)) : 0;
  return (
    <span className="rv-points">
      <span className="rv-points__n cs-num">
        <strong>{row.points}</strong> of {row.max_points}
      </span>
      <span className="rv-points__bar" aria-hidden="true">
        <span style={{ width: `${share}%` }} />
      </span>
    </span>
  );
}

/**
 * What a person must look at before choosing: evidence screening could not find, and things the CV names that
 * screening did not count. Shown above the evidence and again right above the choice; nothing when there is neither.
 */
function Flags({
  missing,
  uncounted,
  id,
  again = false,
}: {
  missing: MissingEvidence[];
  uncounted: NotCounted[];
  id: string;
  /** The repeat right above the choice: part of that block, not a landmark of its own. */
  again?: boolean;
}) {
  // A notice only when a criterion got nothing counted while the CV names something for it. Counting, not judging.
  const nothing = uncounted.filter((n) => n.counted === 0);
  if (missing.length === 0 && nothing.length === 0) return null;
  const Box = again ? "div" : "aside";
  const Title = again ? "h3" : "h2";
  const title = missing.length > 0 ? "Evidence is missing on this case" : "Nothing was counted where the CV names something";
  return (
    <Box className="rv-diff" data-tone={missing.length > 0 ? "flag" : undefined} role={again ? "group" : undefined} aria-labelledby={id}>
      <Title className="rv-diff__title" id={id}>
        {again ? `Before you choose: ${title.charAt(0).toLowerCase()}${title.slice(1)}` : title}
      </Title>
      <ul className="rv-diff__list">
        {missing.map((m) => (
          <li key={m.field}>
            <strong>{fieldLabel(m.field)}:</strong> screening did not find this in the CV
            {m.maxPoints === null ? "." : `. No points were given for it; the rule allows up to ${m.maxPoints}.`}
          </li>
        ))}
        {nothing.map((n) => (
          <li key={n.criterion}>{notCountedSentence(n)}</li>
        ))}
      </ul>
    </Box>
  );
}

/* ───────── The choice ───────── */

const other = (p: Proposal): Proposal => (p === "invite" ? "reject" : "invite");

interface DecideProps {
  c: Case;
  sections: { id: string; label: string }[];
  seen: Set<string>;
  open: boolean;
  missing: MissingEvidence[];
  uncounted: NotCounted[];
}

function Decide({ c, sections, seen, open, missing, uncounted }: DecideProps) {
  const session = useSession();
  const kept = session[c.id]?.choice;
  const [kind, setKind] = useState<ChoiceKind | "">(kept?.kind ?? "");
  const [note, setNote] = useState(kept?.note ?? "");
  const [tried, setTried] = useState(false);

  const needsNote = kind === "change" || kind === "more";
  const noteMissing = needsNote && note.trim().length === 0;
  const why = !open
    ? "Opens when all the evidence above has been in view."
    : kind === ""
      ? "Choose one of the three first."
      : noteMissing
        ? "Write the note first."
        : "";

  function go() {
    setTried(true);
    if (why !== "" || kind === "") return;
    choose(c.id, {
      kind,
      decision: kind === "change" ? other(c.proposal) : c.proposal,
      note: needsNote ? note.trim() : "",
      at: prototypeNow(),
    });
    if (kind !== "more") navigate(href.sign(c.id));
  }

  const asked = kept?.kind === "more" && kind === "more" && kept.note === note.trim();

  return (
    <section className="dc" aria-labelledby="dc-title">
      <div className="dc__head">
        <h2 className="dc__title" id="dc-title">
          Your decision
        </h2>
        <p className="dc__lede">
          {open
            ? "All the evidence has been in view. Nothing is signed on this screen."
            : "The choice opens when each block above has been on screen from its first line to its last, long enough to read it. The blocks are counted one after the other."}
        </p>
        <GateList sections={sections} seen={seen} />
      </div>

      <div className="dc__form">
        <Flags missing={missing} uncounted={uncounted} id="dc-flags" again />
        <RadioList
          label={`The agent proposes to ${c.proposal}. What do you want to do?`}
          value={kind}
          onChange={(value) => {
            setKind(value as ChoiceKind);
            setTried(false);
          }}
          isDisabled={!open}
          disabledMessage="Opens when all the evidence above has been in view."
        >
          <RadioListItem
            value="confirm"
            label={`Confirm the proposal: ${c.proposal}`}
            description="Goes to the sign screen, where you sign it with your name."
          />
          <RadioListItem
            value="change"
            label={`Change it to ${other(c.proposal)}`}
            description="Needs a note that says why. The note goes into the decision record."
          />
          <RadioListItem
            value="more"
            label="Ask for more"
            description="A design proposal: the policy layer has no step for this yet. Nothing is sent; the case stays in the queue with your question, in this session only."
          />
        </RadioList>

        <div className="dc__note" data-open={needsNote} inert={!needsNote}>
          <div className="dc__note-in">
            <TextArea
              label={kind === "more" ? "What do you need to know?" : `Why ${other(c.proposal)} and not ${c.proposal}?`}
              value={note}
              onChange={setNote}
              rows={3}
              isRequired
              status={tried && noteMissing ? { type: "error", message: "A note is needed here." } : undefined}
            />
          </div>
        </div>

        <div className="dc__go">
          <Button
            label={kind === "more" ? "Keep the question" : "Continue to sign"}
            variant="primary"
            isDisabled={why !== ""}
            tooltip={why || undefined}
            onClick={go}
          />
          <p className="dc__why" role="status">
            {asked ? "Your question is kept for this session. The case stays in the queue." : why}
          </p>
        </div>
      </div>
    </section>
  );
}
