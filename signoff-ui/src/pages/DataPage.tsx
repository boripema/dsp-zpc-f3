// Where the data is explained: what the export is, which cases were added to the run and why, which records
// are examples, how time is shown, and what this session keeps. The switches for the wrong states live here too.

import { Button } from "@astryxdesign/core/Button";
import { href, navigate } from "../frame/router";
import { setDemo, useDemo } from "../model/demo";
import { missingEvidence } from "../model/evidence";
import { dateTime } from "../model/format";
import { forgetSession, hasSession, useSession } from "../model/session";
import { meta, snapshot, tampered, waiting } from "../model/snapshot";
import "./pages.css";

export function DataPage() {
  const demo = useDemo();
  const session = useSession();
  const added = snapshot.cases.filter((c) => c.added_for_test);
  const withMissing = waiting.find((c) => missingEvidence(c).length > 0);

  return (
    <div className="pg">
      <div className="pg-head">
        <h1 className="pg-head__title">
          <span className="pg-head__words">About the data</span>
        </h1>
        <p className="pg-head__lede">{meta.synthetic}</p>
      </div>

      <section className="pg-sec pg-about" aria-labelledby="da-source">
        <h2 className="pg-sec__title" id="da-source">
          Where it comes from
        </h2>
        <p>{meta.source}</p>
        <p>
          Written by <span className="cs-mono">{meta.generated_by}</span> into one snapshot of{" "}
          <time dateTime={meta.now}>{dateTime(meta.now)}</time>: {snapshot.cases.length} cases, {snapshot.policies.length}{" "}
          policy versions and the {snapshot.steps.length} steps of the process. Every figure, date and version on these
          screens is read from it.
        </p>
      </section>

      {added.length > 0 ? (
        <section className="pg-sec pg-about" aria-labelledby="da-added">
          <h2 className="pg-sec__title" id="da-added">
            Cases added to the run
          </h2>
          <ul className="pg-list">
            {added.map((c) => (
              <li key={c.id}>
                <a className="pg-id cs-mono" href={href.case(c.id)}>
                  {c.id}
                </a>{" "}
                {c.source_note ?? meta.added_note}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {tampered.length > 0 ? (
        <section className="pg-sec pg-about" aria-labelledby="da-examples">
          <h2 className="pg-sec__title" id="da-examples">
            Records that are examples
          </h2>
          <p>
            These are copies of a real record that were changed after the decision, to show what the checks catch. They are
            not cases that happened, and they are listed apart from the decision records.
          </p>
          <ul className="pg-list">
            {tampered.map((c) => (
              <li key={c.id}>
                <a className="pg-id" href={href.record(c.id)}>
                  Copy of <span className="cs-mono">{c.tampered?.based_on}</span>
                </a>{" "}
                {c.tampered?.what_was_changed}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="pg-sec pg-about" aria-labelledby="da-time">
        <h2 className="pg-sec__title" id="da-time">
          Time
        </h2>
        <p>
          A moment is shown in the offset it was written in. The run is in UTC; a policy that starts at midnight local time
          reads as that day. Waiting times are counted up to the moment of the snapshot.
        </p>
        <p>
          A signature made here takes its time from the prototype's clock: the moment of the snapshot plus the time this
          page has been open.
        </p>
      </section>

      <section className="pg-sec pg-about" aria-labelledby="da-session">
        <h2 className="pg-sec__title" id="da-session">
          This session
        </h2>
        <p>
          What you open, choose, ask and sign is kept in this browser tab only. None of it is written to the export, and a
          record signed here is marked as signed in this session.
        </p>
        {hasSession(session) ? (
          <p>
            <Button label="Forget this session" variant="secondary" size="sm" onClick={forgetSession} />
          </p>
        ) : (
          <p className="pg-sub">Nothing is kept yet.</p>
        )}
      </section>

      <section className="pg-sec pg-about" aria-labelledby="da-wrong">
        <h2 className="pg-sec__title" id="da-wrong">
          See what happens when something is wrong
        </h2>
        <ul className="pg-list">
          <li>
            <strong>The queue did not load.</strong>{" "}
            {demo.queueFailed ? "The queue is now shown as not loaded." : "Shows the queue as it looks when the waiting cases cannot be read."}{" "}
            <Button
              label={demo.queueFailed ? "Load the queue again" : "Show the queue as not loaded"}
              variant="secondary"
              size="sm"
              onClick={() => {
                const next = !demo.queueFailed;
                setDemo({ queueFailed: next });
                if (next) navigate(href.queue);
              }}
            />
          </li>
          {withMissing ? (
            <li>
              <strong>Evidence is missing on a case.</strong> Screening could not find something in the CV of{" "}
              <a className="pg-id cs-mono" href={href.case(withMissing.id)}>
                {withMissing.id}
              </a>
              .
            </li>
          ) : null}
          {tampered.length > 0 ? (
            <li>
              <strong>A record fails its checks.</strong>{" "}
              {tampered.map((c, i) => (
                <span key={c.id}>
                  {i > 0 ? "; " : null}
                  <a className="pg-id" href={href.record(c.id)}>
                    example {i + 1}
                  </a>
                </span>
              ))}
              .
            </li>
          ) : null}
        </ul>
      </section>
    </div>
  );
}
