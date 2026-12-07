// The frame every screen sits in: what is synthetic, where you are, which case you are looking for,
// and whose name goes under a decision. The last one is on every screen on purpose.

import { AppShell } from "@astryxdesign/core/AppShell";
import { IconButton } from "@astryxdesign/core/IconButton";
import { createStaticSource, Typeahead, type SearchableItem } from "@astryxdesign/core/Typeahead";
import { Moon, Sun } from "lucide-react";
import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { Wordmark } from "../brand/Mark";
import { dateTime, plural } from "../model/format";
import { useDemo } from "../model/demo";
import { forgetSession, hasSession, useSession } from "../model/session";
import { meta, policiesInEffect, signer, snapshot, tampered, tamperedById } from "../model/snapshot";
import { inQueue, recorded } from "../model/state";
import { StudyPanel } from "../study/StudyPanel";
import { useStudy } from "../study/study";
import { Keys, openKeys } from "./Keys";
import { href, navigate, type Route } from "./router";
import { useGlide } from "./useGlide";
import "./frame.css";

interface FrameProps {
  route: Route;
  shown: "light" | "dark";
  onToggleMode: () => void;
  children: ReactNode;
}

export function Frame({ route, shown, onToggleMode, children }: FrameProps) {
  return (
    <>
      <SyntheticLine />
      <AppShell
        height="auto"
        variant="surface"
        mobileNav={false}
        contentPadding={0}
        topNav={<TopBar route={route} shown={shown} onToggleMode={onToggleMode} />}
      >
        <div className="cs-main">{children}</div>
      </AppShell>
      <Footer full={route.name === "queue"} />
      <Keys />
      <StudyPanel />
    </>
  );
}

/**
 * Stays in view on every screen and at every scroll position: nothing here is about a real person.
 * It sits above the shell and tells the top bar how tall it is, so the bar can stick right under it.
 */
function SyntheticLine() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const tell = () => document.documentElement.style.setProperty("--cs-synthetic-h", `${el.offsetHeight}px`);
    tell();
    const observer = new ResizeObserver(tell);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <aside className="cs-synthetic" ref={ref} aria-label="About the data">
      <div className="cs-synthetic__in">
        <p>
          <strong>Synthetic data.</strong> {meta.synthetic}
        </p>
        <p className="cs-synthetic__when">
          Snapshot of <time dateTime={meta.now}>{dateTime(meta.now)}</time>
        </p>
        <p className="cs-synthetic__signer">
          Signing as <strong>{signer.name}</strong>
        </p>
      </div>
    </aside>
  );
}

function TopBar({ route, shown, onToggleMode }: Omit<FrameProps, "children">) {
  const session = useSession();
  const demo = useDemo();
  const records = recorded(session);
  const sections = [
    // A queue that did not load has no count: "0" would say that nothing waits.
    { name: "queue", to: href.queue, label: "Sign-off queue", short: "Queue", count: demo.queueFailed ? null : inQueue(session).length, unit: "waiting" },
    { name: "records", to: href.records, label: "Decision records", short: "Records", count: records.length, unit: "decided" },
    { name: "policies", to: href.policies, label: "Policies", short: "Policies", count: policiesInEffect.length, unit: "in effect" },
  ] as const;

  // A case belongs to the list it is in: waiting cases keep the queue lit, decided ones the records.
  const section =
    route.name === "case"
      ? records.some((c) => c.id === route.id) || tamperedById(route.id)
        ? "records"
        : "queue"
      : route.name;

  const { containerRef, glideRef } = useGlide<HTMLElement, HTMLSpanElement>({
    selector: ".cs-nav__item",
    rest: '.cs-nav__item[aria-current="page"]',
    dep: `${section}:${sections.map((s) => s.count).join(",")}`,
    axis: "x",
  });

  return (
    <div className="cs-top">
      <div className="cs-top__in">
        <a className="cs-brand" href={href.queue} aria-label="Countersign, to the sign-off queue">
          <Wordmark />
        </a>
        <p className="cs-vacancy" title={meta.vacancy}>
          <span className="cs-vacancy__label">Vacancy</span>
          <span className="cs-vacancy__name">{meta.vacancy}</span>
        </p>

        <nav className="cs-nav" aria-label="Sections" ref={containerRef}>
          <span className="cs-nav__glide" ref={glideRef} aria-hidden="true" />
          {sections.map((s) => (
            <a key={s.name} className="cs-nav__item" href={s.to} aria-current={section === s.name ? "page" : undefined}>
              <span className="cs-nav__long">{s.label}</span>
              <span className="cs-nav__short">{s.short}</span>
              {s.count === null ? (
                <span className="cs-sr">, not loaded</span>
              ) : (
                <>
                  <span className="cs-nav__count cs-num" aria-hidden="true">
                    {s.count}
                  </span>
                  <span className="cs-sr">
                    , {s.count} {s.unit}
                  </span>
                </>
              )}
            </a>
          ))}
        </nav>

        <div className="cs-top__end">
          <FindCase />
          <IconButton
            label={shown === "dark" ? "Switch to light" : "Switch to dark"}
            tooltip={shown === "dark" ? "Switch to light" : "Switch to dark"}
            icon={shown === "dark" ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
            variant="ghost"
            size="sm"
            onClick={onToggleMode}
          />
          <p className="cs-signer">
            <span className="cs-signer__as">Signing as</span>
            <span className="cs-signer__name" title={signer.name}>
              {signer.name}
            </span>
            {signer.role ? <span className="cs-signer__role">{signer.role}</span> : null}
          </p>
        </div>
      </div>
    </div>
  );
}

type CaseItem = SearchableItem<{ about: string; to: string }>;

/**
 * "Find a case": type a case number, pick it, land on the screen that fits its state: the review while it
 * waits, the record once it is decided or signed in this session. The changed examples are found too, and say
 * what they are.
 */
function FindCase() {
  const session = useSession();
  const source = useMemo(() => {
    const cases: CaseItem[] = snapshot.cases.map((c) => {
      const signed = session[c.id]?.signature;
      return {
        id: c.id,
        label: c.id,
        auxiliaryData: {
          to: href.case(c.id),
          about: signed
            ? `Signed in this session (${signed.decision}), not in the exported run. Opens its record.`
            : c.status === "waiting"
              ? `Waiting for sign-off, agent proposes to ${c.proposal}. Opens the review.`
              : `Decided: ${c.decision?.outcome ?? c.proposal}. Opens its record.`,
        },
      };
    });
    const examples: CaseItem[] = tampered.map((c) => ({
      id: c.id,
      label: `${c.tampered?.based_on ?? c.id}, example`,
      auxiliaryData: {
        to: href.record(c.id),
        about: `An example of a changed record, not a case that happened. ${c.tampered?.what_was_changed ?? ""}`,
      },
    }));
    return createStaticSource([...cases, ...examples], { keywords: (item) => [item.id, item.auxiliaryData?.about ?? ""] });
  }, [session]);

  return (
    <div className="cs-find">
      <Typeahead<CaseItem>
        label="Find a case"
        isLabelHidden
        placeholder="Find a case"
        size="sm"
        startIcon="search"
        searchSource={source}
        value={null}
        onChange={(item) => {
          if (item) navigate(item.auxiliaryData?.to ?? href.case(item.id));
        }}
        hasEntriesOnFocus
        hasClear={false}
        debounceMs={0}
        maxMenuItems={snapshot.cases.length + tampered.length}
        emptySearchText={`No case with that number. There are ${plural(snapshot.cases.length, "case")} in this snapshot.`}
        renderItem={(item) => (
          <span className="cs-find__item">
            <span className="cs-mono cs-find__id">{item.label}</span>
            <span className="cs-find__about">{item.auxiliaryData?.about}</span>
          </span>
        )}
        width="100%"
      />
    </div>
  );
}

function Footer({ full }: { full: boolean }) {
  const session = useSession();
  const hidden = useStudy().participantMode;
  return (
    <footer className="cs-foot">
      <div className="cs-foot__in">
        {full ? <p>{meta.source}</p> : null}
        <p>
          {full
            ? "Every figure, date and version on these screens comes from the export of the policy layer. Times are in UTC, as in the case record. "
            : null}
          {hidden ? null : <a href={href.data}>About the data</a>}{" "}
          <button type="button" className="cs-foot__keys" onClick={openKeys}>
            Keys
          </button>
        </p>
        {hasSession(session) && !hidden ? (
          <p className="cs-foot__session">
            What you opened, chose and signed here is kept in this browser tab only.{" "}
            <button
              type="button"
              className="cs-foot__forget"
              onClick={() => {
                forgetSession();
                navigate(href.queue);
              }}
            >
              Forget this session
            </button>
          </p>
        ) : null}
      </div>
    </footer>
  );
}
