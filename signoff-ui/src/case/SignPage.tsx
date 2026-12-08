// Sign: which versions this case was judged on against what is in effect now, the letter as it will leave,
// and the name that goes under it. The signature opens only after both have been in view.

import { Button } from "@astryxdesign/core/Button";
import { Link } from "@astryxdesign/core/Link";
import { href, navigate } from "../frame/router";
import { actor, humanize, plainPoints, ruleValue, v } from "../model/format";
import { notCounted, notCountedSentence } from "../model/evidence";
import { sign, type Choice } from "../model/session";
import { useState } from "react";
import { live, meta, policyVersion, prototypeNow } from "../model/snapshot";
import type { Case } from "../model/types";
import { Cite } from "../parts/policy";
import {
  Evidence,
  fillLetter,
  GateList,
  Letter,
  MovedNote,
  Sheet,
  SignatureLine,
  useEvidenceGate,
  versionRows,
  type VersionRow,
} from "./parts";

const SECTIONS = [
  { id: "versions", label: "Policy versions" },
  { id: "letter", label: "What leaves when you sign" },
];

/** The rule of the applied sign-off policy that says who may sign. */
function mayNotSign(c: Case, signer: string): string | null {
  const ref = c.policy_set.policies.find((p) => p.id === "human-sign-off");
  const policy = ref ? policyVersion(ref.id, ref.version) : undefined;
  const prefix = policy?.rules.signer_prefix;
  if (typeof prefix !== "string" || signer.startsWith(prefix)) return null;
  return `${signer} may not sign off: ${policy?.title ?? "the sign-off policy"} ${v(ref?.version ?? 0)} asks for a signer whose role is “${prefix.replace(/:$/, "")}”.`;
}

export function SignPage({ c, choice }: { c: Case; choice: Choice }) {
  const gate = useEvidenceGate(c.id, "sign", SECTIONS);
  const signer = meta.recruiter;
  const who = actor(signer);
  const changed = choice.kind === "change";
  const rejecting = choice.decision === "reject";
  const letter = rejecting ? c.letter_preview : undefined;
  const refused = mayNotSign(c, signer);
  const rows = versionRows(c);
  const moved = rows.filter((r) => r.newer);

  const [failed, setFailed] = useState("");
  const why = refused ?? (gate.open ? "" : "Opens when the versions and the letter have been in view.");

  async function signNow() {
    if (why !== "") return;
    if (live) {
      // Live: the signature goes to PAPRIKA first. Nothing is recorded here unless PAPRIKA took it.
      const body = JSON.stringify({ id: c.id, decision: choice.decision, by: signer, note: choice.note });
      const r = await fetch(`${live}/signoff`, { method: "POST", headers: { "Content-Type": "application/json" }, body }).catch((e: unknown) => e);
      if (!(r instanceof Response) || !r.ok) {
        setFailed(`PAPRIKA did not take the signature: ${r instanceof Response ? await r.text() : String(r)}`);
        return;
      }
      // Show PAPRIKA's own record of this case, not a copy kept in the browser.
      window.location.hash = href.record(c.id);
      window.location.reload();
      return;
    }
    const signature = {
      decision: choice.decision,
      changed,
      note: choice.note,
      by: signer,
      reviewedAt: choice.at,
      at: prototypeNow(),
      letter: letter ? fillLetter(letter.text, letter.slots, signer) : null,
      reasons: letter?.reasons ?? [],
    };
    // The signature is written inside the move to the record, so the record does not appear before the screen changes.
    navigate(href.record(c.id), () => sign(c.id, signature));
  }

  return (
    <div className="sn">
      <div className="sn-what">
        <p className="sn-what__lede">
          <strong>
            {changed
              ? `The agent proposed to ${c.proposal}. You changed it to ${choice.decision}.`
              : `You sign what the agent proposed: ${choice.decision}.`}
          </strong>{" "}
          <Link href={href.case(c.id)} hasUnderline color="primary">
            Back to the evidence
          </Link>
        </p>
        {changed ? (
          <p className="sn-what__note">
            <span className="sn-what__label">Your note, for the record</span>
            {choice.note}
          </p>
        ) : null}
      </div>

      <Evidence
        id="versions"
        title="Policy versions: applied to this case, and in effect now"
        gateRef={gate.register("versions")}
        cite={
          <>
            Policy set <span className="cs-mono">{c.policy_set.id}</span>
          </>
        }
      >
        {moved.length > 0 ? (
          <p className="sn-moved">
            {moved.length === 1 ? "One policy has" : `${moved.length} policies have`} a newer version than this case was judged
            on.
          </p>
        ) : null}
        {rows.length > moved.length ? (
          <p className="sn-equal">
            {moved.length === 0 ? "All" : "The other"} {rows.length - moved.length} are at the version this case was judged on:{" "}
            {rows
              .filter((r) => !r.newer)
              .map((r) => `${r.title} ${v(r.ref.version)}`)
              .join("; ")}
            .
          </p>
        ) : null}
        {moved.length > 0 ? (
        <Sheet<VersionRow>
          label="The policy with a newer version than this case was judged on"
          rows={moved}
          rowKey={(r) => r.ref.id}
          tone={(r) => (r.newer ? "moved" : undefined)}
          note={(r) => (r.newer ? <MovedNote row={r} /> : null)}
          columns={[
            {
              id: "policy",
              head: "Policy",
              width: "minmax(0, 1.6fr)",
              cell: (r) => (
                <>
                  <strong>{r.title}</strong>
                  <span className="sh__sub">
                    Section <span className="cs-num">{r.section}</span>, {r.owner}
                  </span>
                </>
              ),
            },
            {
              id: "applied",
              head: "Applied to this case",
              cell: (r) => <span className="cs-mono sn-v">{v(r.ref.version)}</span>,
            },
            {
              id: "now",
              head: "In effect now",
              cell: (r) =>
                r.newer ? (
                  <mark className="cs-mono sn-v">{v(r.newer.in_effect)}</mark>
                ) : (
                  <span className="cs-mono sn-v">{v(r.ref.version)}</span>
                ),
            },
          ]}
        />
        ) : null}
      </Evidence>

      <Evidence
        id="letter"
        title={letter ? "The letter as it will leave" : "What leaves when you sign"}
        gateRef={gate.register("letter")}
        cite={rejecting ? <Cite policy={c.objection.policy} /> : undefined}
      >
        {letter ? (
          <div className="sn-letter">
            <Letter text={letter.text} slots={letter.slots} signer={signer} />
            <dl className="sn-letter__facts">
              <div>
                <dt>Reasons given to the candidate</dt>
                {letter.reasons.map((reason) => (
                  <dd key={reason}>{plainPoints(reason)}</dd>
                ))}
                {notCounted(c)
                  .filter((n) => n.counted === 0)
                  .map((n) => (
                    <dd key={n.criterion} className="sn-letter__sub">
                      {notCountedSentence(n)}
                    </dd>
                  ))}
              </div>
              <div>
                <dt>Time to object</dt>
                <dd>
                  <strong className="cs-num">{c.objection.days} days</strong>, counted from the day the letter is sent.
                </dd>
                <Objection c={c} />
              </div>
              <div>
                <dt>Signed off by, in the letter</dt>
                <dd>
                  <span className="lt__signer">{signer}</span>. The letter names you.
                </dd>
              </div>
            </dl>
          </div>
        ) : rejecting ? (
          <p className="sn-noletter">
            <strong>The export holds no letter for this case.</strong> A rejection gives {c.objection.days} days to object (
            <Cite policy={c.objection.policy} />
            ).
          </p>
        ) : (
          <p className="sn-noletter">
            <strong>No letter leaves from here.</strong> You sign an invitation. There is no invitation letter to show: the
            process this prototype runs ends at the invitation. No objection period starts.
          </p>
        )}
      </Evidence>

      <section className="sn-sign" aria-labelledby="sn-sign-title">
        <div className="sn-sign__text">
          <h2 className="sn-sign__title" id="sn-sign-title">
            Your signature
          </h2>
          <p className="sn-sign__lede">
            {gate.open
              ? live
                ? "Your signature goes to PAPRIKA. The release gate checks it, and only then does the letter leave."
                : "The record is written in this session only: it is not added to the exported run."
              : "The signature opens when both blocks above have been on screen from first line to last, long enough to read them."}
          </p>
          <GateList sections={SECTIONS} seen={gate.seen} />
        </div>
        <div className="sn-sign__act">
          <SignatureLine by={signer} />
          <Button
            label={`Sign ${choice.decision === "reject" ? "the rejection" : "the invitation"} as ${who.name}`}
            variant="primary"
            size="lg"
            isDisabled={why !== ""}
            tooltip={why || undefined}
            onClick={signNow}
          />
          <p className="sn-sign__why" role="status">
            {failed || why}
          </p>
        </div>
      </section>
    </div>
  );
}

/** Which version sets the objection period for this case, and what the version in effect now would give. */
function Objection({ c }: { c: Case }) {
  const newer = c.newer_versions.find((n) => n.id === c.objection.policy.id);
  if (!newer) {
    return (
      <dd className="sn-letter__sub">
        Set by <Cite policy={c.objection.policy} />, the version in effect now.
      </dd>
    );
  }
  return (
    <dd className="sn-letter__sub">
      Set by <Cite policy={c.objection.policy} />, the version this case keeps.{" "}
      <span className="cs-mono">{v(newer.in_effect)}</span>, in effect now, says{" "}
      {newer.changes.map((r) => `${humanize(r.rule).toLowerCase()} ${ruleValue(r.to)}`).join("; ")}
      {newer.changes.length > 0 ? ". That does not apply to this case." : ""}
    </dd>
  );
}
