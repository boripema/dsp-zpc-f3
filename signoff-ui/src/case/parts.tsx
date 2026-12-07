// Parts the three case screens share: a table that can stack, the large score scale, the letter,
// the signature line, and the gate that keeps a signature behind the evidence.

import { useCallback, useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { actor, dateTime } from "../model/format";
import { getSession, markSeen, useSession } from "../model/session";
import { policyVersion, scoreScale, standing } from "../model/snapshot";
import type { Case, LetterSlots, PolicyRef } from "../model/types";
import { inFlightForCase, Newer } from "../parts/policy";

/* ───────── A table that is a table for a screen reader and a stack of labelled lines on a phone ───────── */

export interface Column<T> {
  id: string;
  head: string;
  /** A CSS track size; default one share of what is left. */
  width?: string;
  align?: "end";
  cell: (row: T) => ReactNode;
}

interface SheetProps<T> {
  label: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T, index: number) => string;
  /** "flag": something a person must look at. "moved": a version that changed. "none": a gap, said calmly. */
  tone?: (row: T) => "flag" | "moved" | "none" | undefined;
  /** A line under a row, across all columns. */
  note?: (row: T) => ReactNode;
  /** Marks the row as the row of a case, so the keyboard and the way back can find it. */
  rowId?: (row: T) => string;
}

export function Sheet<T>({ label, columns, rows, rowKey, tone, note, rowId }: SheetProps<T>) {
  const tracks = columns.map((c) => c.width ?? "minmax(0, 1fr)").join(" ");
  return (
    <div className="sh" role="table" aria-label={label} style={{ "--sh-cols": tracks } as CSSProperties}>
      <div role="rowgroup">
        <div className="sh__head" role="row">
          {columns.map((c) => (
            <span key={c.id} className="sh__th" role="columnheader" data-align={c.align}>
              {c.head}
            </span>
          ))}
        </div>
      </div>
      <div role="rowgroup">
        {rows.map((row, index) => {
          const extra = note?.(row);
          return (
            <div key={rowKey(row, index)} className="sh__row" role="row" data-tone={tone?.(row)} data-row={rowId?.(row)}>
              {columns.map((c) => (
                <div key={c.id} className="sh__td" role="cell" data-align={c.align} data-col={c.id}>
                  <span className="sh__label" aria-hidden="true">
                    {c.head}
                  </span>
                  <div className="sh__value">{c.cell(row)}</div>
                </div>
              ))}
              {extra ? (
                <div className="sh__note" role="cell">
                  {extra}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ───────── The score against both thresholds, large ───────── */

/** Where the score stands, in a sentence with the distances a reviewer asks about. */
export function standingSentence(c: Case): string {
  if (c.score === null) {
    return c.knockout.passed
      ? "There is no score in the record."
      : "Not scored: the case stopped at a knock-out criterion, before scoring.";
  }
  const { invite_at, reject_below } = c.band;
  const where = standing(c);
  if (where === "invite") {
    const over = c.score - invite_at;
    return over === 0 ? "Exactly on the invite line." : `${over} above the invite line of ${invite_at}.`;
  }
  if (where === "reject") return `${reject_below - c.score} below the reject line of ${reject_below}.`;
  const up = invite_at - c.score;
  const down = c.score - reject_below;
  return `In the review band: ${up} below the invite line of ${invite_at}, ${
    down === 0 ? "exactly on" : `${down} above`
  } the reject line of ${reject_below}.`;
}

export function BigScale({ c }: { c: Case }) {
  const scale = scoreScale(c);
  const lo = (c.band.reject_below / scale) * 100;
  const hi = (c.band.invite_at / scale) * 100;
  const at = c.score === null ? null : Math.min(100, Math.max(0, (c.score / scale) * 100));
  const low = c.confidence === "low";
  const label =
    c.score === null
      ? `No score. Reject below ${c.band.reject_below}, invite at ${c.band.invite_at}.`
      : `Score ${c.score} of ${scale}. ${standingSentence(c)}${low ? " Low confidence." : ""}`;

  return (
    <div className="bs" role="img" aria-label={label}>
      <div className="bs__zones" aria-hidden="true">
        <span className="bs__zone" style={{ left: 0, width: `${lo}%` }}>
          <span className="bs__long">agent proposes to reject</span>
          <span className="bs__short">reject</span>
        </span>
        <span className="bs__zone bs__zone--review" style={{ left: `${lo}%`, width: `${hi - lo}%` }}>
          <span className="bs__long">a person reviews</span>
          <span className="bs__short">review</span>
        </span>
        <span className="bs__zone" style={{ left: `${hi}%`, width: `${100 - hi}%` }}>
          <span className="bs__long">agent proposes to invite</span>
          <span className="bs__short">invite</span>
        </span>
      </div>
      <div className="bs__track" aria-hidden="true">
        <span className="bs__band" style={{ left: `${lo}%`, width: `${hi - lo}%` }} />
        <span className="bs__rail" />
        {at === null ? null : (
          <span className="bs__dot" data-confidence={c.confidence ?? undefined} style={{ left: `${at}%` }}>
            <span className="bs__score cs-num">{c.score}</span>
          </span>
        )}
      </div>
      <div className="bs__ticks cs-num" aria-hidden="true">
        <span style={{ left: 0 }} data-edge="start">
          0
        </span>
        <span style={{ left: `${lo}%` }}>{c.band.reject_below}</span>
        <span style={{ left: `${hi}%` }}>{c.band.invite_at}</span>
        <span style={{ left: "100%" }} data-edge="end">
          {scale}
        </span>
      </div>
    </div>
  );
}

/* ───────── Policy versions of a case: applied, against what is in effect now ───────── */

export interface VersionRow {
  ref: PolicyRef;
  title: string;
  section: string;
  owner: string;
  document: string;
  file: string;
  appliesTo: string[];
  newer: Case["newer_versions"][number] | undefined;
}

export function versionRows(c: Case): VersionRow[] {
  return c.policy_set.policies.map((ref) => {
    const p = policyVersion(ref.id, ref.version);
    return {
      ref,
      title: p?.title ?? ref.id,
      section: p?.section ?? "",
      owner: p?.owner ?? "",
      document: p?.document ?? "",
      file: p?.file ?? "",
      appliesTo: p?.applies_to ?? [],
      newer: c.newer_versions.find((n) => n.id === ref.id),
    };
  });
}

/** Which version this case keeps, which is in effect now, and why: in plain words. */
export function MovedNote({ row, marked = false }: { row: VersionRow; marked?: boolean }) {
  const n = row.newer;
  if (!n) return null;
  return (
    <span className="cs-movednote">
      <strong>{inFlightForCase[n.in_flight](n.applied, n.in_effect)}</strong>{" "}
      {marked ? (
        <Newer version={n.in_effect} since={dateTime(n.effective_from)} />
      ) : (
        <>
          <span className="cs-mono">v{n.in_effect}</span> has been in effect since{" "}
          <time dateTime={n.effective_from}>{dateTime(n.effective_from)}</time>.
        </>
      )}{" "}
      {n.change_note}
    </span>
  );
}

/* ───────── The letter, as it leaves ───────── */

/** The letter with the signer's slot filled in: what is kept when someone signs. The sealed name stays a slot. */
export function fillLetter(text: string, slots: LetterSlots | undefined, signer: string): string {
  return slots?.signer ? text.split(slots.signer).join(signer) : text;
}

/** Cut a text at the exact placeholder strings the export names, keeping them as pieces of their own. */
function pieces(text: string, slots: string[]): string[] {
  let parts = [text];
  for (const slot of slots) parts = parts.flatMap((part) => (slots.includes(part) ? [part] : part.split(slot).flatMap((p, i) => (i === 0 ? [p] : [slot, p]))));
  return parts.filter((part) => part !== "");
}

interface LetterProps {
  text: string;
  slots?: LetterSlots;
  /** Fill the signer's slot with this name, in ink: the letter as it will leave. */
  signer?: string;
}

export function Letter({ text, slots, signer }: LetterProps) {
  const known = [slots?.name, slots?.signer].filter((s): s is string => Boolean(s));
  return (
    <div className="lt">
      {text.split(/\n+/).map((paragraph, i) => (
        <p key={i}>
          {pieces(paragraph, known).map((part, j) => {
            if (part === slots?.signer && signer) {
              return (
                <span key={j} className="lt__signer">
                  {signer}
                </span>
              );
            }
            if (known.includes(part)) {
              return (
                <span key={j} className="lt__slot">
                  {part}
                </span>
              );
            }
            return part;
          })}
        </p>
      ))}
    </div>
  );
}

/* ───────── The signature line ───────── */

interface SignatureLineProps {
  /** The actor who signs, as the policy layer writes it. null: the record names nobody. */
  by: string | null;
  /** When it was signed; without it the line is still empty. */
  at?: string;
  label?: string;
}

/** Empty until someone signs. Then the name stands on the line, in ink, with the time. */
export function SignatureLine({ by, at, label = "Signed by" }: SignatureLineProps) {
  if (by === null) {
    return (
      <div className="sg" data-signed="false">
        <span className="sg__label">{label}</span>
        <span className="sg__line" />
        <span className="sg__print sg__print--none">
          No name in this record
          {at ? (
            <>
              ; the time on it is <time dateTime={at}>{dateTime(at)}</time>
            </>
          ) : null}
        </span>
      </div>
    );
  }
  const who = actor(by);
  return (
    <div className="sg" data-signed={at ? "true" : "false"}>
      <span className="sg__label">{at ? label : "To be signed by"}</span>
      <span className="sg__line">{at ? <span className="sg__name">{who.name}</span> : null}</span>
      <span className="sg__print">
        {who.name}
        {who.role ? `, ${who.role}` : ""}
        {at ? (
          <>
            {" "}
            on <time dateTime={at}>{dateTime(at)}</time>
          </>
        ) : null}
      </span>
    </div>
  );
}

/* ───────── The gate: a section counts once it has been in view long enough to be read ───────── */

/** Long enough to skim the block: about 50 ms a word, at least 1.5 s and at most 8 s. */
const dwellFor = (el: HTMLElement): number => Math.min(8000, Math.max(1500, el.innerText.trim().split(/\s+/).length * 50));

export interface EvidenceSection {
  id: string;
  label: string;
}

export function useEvidenceGate(caseId: string, screen: string, sections: EvidenceSection[]) {
  const session = useSession();
  const prefix = `${screen}:`;
  const seen = new Set(
    (session[caseId]?.seen ?? []).filter((s) => s.startsWith(prefix)).map((s) => s.slice(prefix.length)),
  );
  const nodes = useRef(new Map<string, HTMLElement>());
  const key = sections.map((s) => s.id).join("|");

  const register = useCallback(
    (id: string) => (el: HTMLElement | null) => {
      if (el) nodes.current.set(id, el);
      else nodes.current.delete(id);
    },
    [],
  );

  useEffect(() => {
    // One rule for every window height. A block counts when its first and its last line have both been on screen
    // and it has had its reading time. Reading time goes to one block at a time (the first unseen one in view), so
    // a tall window cannot count three blocks at once, and on a phone the end does not have to be held in view.
    const state = new Map<string, { start: boolean; end: boolean; ms: number }>();
    const TICK = 250;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      const done = getSession()[caseId]?.seen ?? [];
      const focused = (document.activeElement as HTMLElement | null)?.closest?.<HTMLElement>("[data-evidence]")?.dataset.evidence;
      const top = window.matchMedia("(min-width: 861px)").matches ? 90 : 30;
      const bottom = window.innerHeight;
      let credited = false;
      for (const [id, el] of nodes.current) {
        if (done.includes(`${prefix}${id}`)) continue;
        const s = state.get(id) ?? { start: false, end: false, ms: 0 };
        const r = el.getBoundingClientRect();
        if (r.top >= top - 4 && r.top < bottom) s.start = true;
        if (r.bottom > top && r.bottom <= bottom + 4) s.end = true;
        if (focused === id) s.start = s.end = true;
        const inView = Math.min(r.bottom, bottom) - Math.max(r.top, top) >= Math.min(120, r.height * 0.5);
        if (!credited && (inView || focused === id)) {
          s.ms += TICK;
          credited = true;
        }
        state.set(id, s);
        if (s.start && s.end && s.ms >= dwellFor(el)) markSeen(caseId, `${prefix}${id}`);
      }
    }, TICK);
    return () => window.clearInterval(timer);
  }, [caseId, prefix, key]);

  const remaining = sections.filter((s) => !seen.has(s.id));
  return { seen, register, remaining, open: remaining.length === 0 };
}

/** What has been in view and what has not, as a list of links to the sections. */
export function GateList({ sections, seen }: { sections: EvidenceSection[]; seen: Set<string> }) {
  return (
    <ul className="gt">
      {sections.map((s) => {
        const done = seen.has(s.id);
        return (
          <li key={s.id} className="gt__item" data-seen={done}>
            <span className="gt__state">{done ? "In view" : "Not yet"}</span>
            {done ? (
              <span className="gt__name">{s.label}</span>
            ) : (
              <a className="gt__name" href={`#ev-${s.id}`} onClick={(e) => jumpTo(e, s.id)}>
                {s.label}
              </a>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** The routes live in the hash, so a section is reached by scrolling and focusing, not by changing the address. */
function jumpTo(event: React.MouseEvent, id: string) {
  event.preventDefault();
  const section = document.getElementById(`ev-${id}`);
  if (!section) return;
  const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  section.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
  section.focus({ preventScroll: true });
}

/** An evidence section: a heading, the policy it comes from, the content. */
export function Evidence({
  id,
  title,
  cite,
  children,
  gateRef,
}: {
  id: string;
  title: string;
  cite?: ReactNode;
  children: ReactNode;
  gateRef?: (el: HTMLElement | null) => void;
}) {
  return (
    <section className="ev" id={`ev-${id}`} data-evidence={id} ref={gateRef} tabIndex={-1} aria-labelledby={`ev-${id}-title`}>
      <div className="ev__head">
        <h2 className="ev__title" id={`ev-${id}-title`}>
          {title}
        </h2>
        {cite ? <p className="ev__cite">{cite}</p> : null}
      </div>
      {children}
    </section>
  );
}
