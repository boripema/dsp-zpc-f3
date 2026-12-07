// A hash router small enough to read in one go. Routes change inside a view transition, so the new screen is
// seen arriving instead of jumping in (and not at all under reduced motion). After the change the focus goes
// where a person would look: to the heading of the new screen, or back to the row they came from.

import { useSyncExternalStore } from "react";
import { flushSync } from "react-dom";

/** Which screen of a case. "auto": the review while it waits, the record once it is decided. */
export type CaseView = "auto" | "sign" | "record";

export type Route =
  | { name: "queue" }
  | { name: "records" }
  | { name: "policies"; id?: string }
  | { name: "data" }
  | { name: "case"; id: string; view: CaseView }
  | { name: "unknown"; path: string };

export function parse(hash: string): Route {
  const path = hash.replace(/^#\/?/, "").replace(/\/+$/, "");
  if (path === "" || path === "queue") return { name: "queue" };
  if (path === "records") return { name: "records" };
  if (path === "policies") return { name: "policies" };
  const policy = /^policies\/([\w-]+)$/.exec(path);
  if (policy?.[1]) return { name: "policies", id: policy[1] };
  if (path === "data") return { name: "data" };
  const found = /^case\/([\w-]+)(?:\/(sign|record))?$/.exec(path);
  if (found?.[1]) return { name: "case", id: found[1].toLowerCase(), view: (found[2] as CaseView | undefined) ?? "auto" };
  return { name: "unknown", path };
}

export const href = {
  queue: "#/",
  records: "#/records",
  policies: "#/policies",
  policy: (id: string) => `#/policies/${id}`,
  data: "#/data",
  case: (id: string) => `#/case/${id}`,
  sign: (id: string) => `#/case/${id}/sign`,
  record: (id: string) => `#/case/${id}/record`,
} as const;

const listeners = new Set<() => void>();
let current = window.location.hash;

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Back and forward keep the place the browser remembers; a link to a new screen starts at its top.
let traversing = false;
const navigationApi = (window as unknown as { navigation?: EventTarget }).navigation;
navigationApi?.addEventListener("navigate", (event) => {
  traversing = (event as Event & { navigationType?: string }).navigationType === "traverse";
});

/** Coming from a case to a list: the row of that case. Otherwise the heading of the new screen. */
function focusTarget(from: Route, to: Route): HTMLElement | null {
  if (from.name === "case" && (to.name === "queue" || to.name === "records")) {
    const row = document.querySelector<HTMLElement>(`[data-row="${from.id}"] a`);
    if (row) return row;
  }
  return document.querySelector<HTMLElement>("h1");
}

/** The row of a case and the head of its screen share this name while one grows into the other. */
const rowName = (id: string) => `row-${id}`;
const nameRow = (id: string) =>
  document.querySelector<HTMLElement>(`[data-row="${id}"]`)?.style.setProperty("view-transition-name", rowName(id));
const unnameRows = () =>
  document.querySelectorAll<HTMLElement>("[data-row]").forEach((row) => row.style.removeProperty("view-transition-name"));

/** Something that must change together with the screen (a signature that is written as the record opens). */
let pending: (() => void) | null = null;

function apply() {
  const from = parse(current);
  pending?.();
  pending = null;
  current = window.location.hash;
  const to = parse(current);
  flushSync(() => listeners.forEach((notify) => notify()));
  // Back in a list: the row of the case you came from is the one the head shrinks into.
  if (from.name === "case" && to.name !== "case") nameRow(from.id);
  // Scrolling is part of the change itself, so the old screen is pictured where it stood.
  if (!traversing) window.scrollTo({ top: 0 });

  const target = focusTarget(from, to);
  if (!target) return;
  const isRow = target.tagName === "A";
  // Going back with the browser's own button keeps the focus quiet unless there is a row to return to.
  if (traversing && !isRow) return;
  if (!isRow) target.tabIndex = -1;
  target.focus({ preventScroll: true });
  if (isRow) target.scrollIntoView({ block: "center" });
}

window.addEventListener("hashchange", () => {
  if (typeof document.startViewTransition !== "function" || reduced()) {
    apply();
    return;
  }
  // Only the row that is being opened is named, so the other rows leave with the rest of the screen.
  const to = parse(window.location.hash);
  if (to.name === "case") nameRow(to.id);
  document.startViewTransition(apply).finished.finally(unnameRows);
});

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => listeners.delete(notify);
};

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => current);
  return parse(hash);
}

export function navigate(to: string, withChange?: () => void) {
  pending = withChange ?? null;
  window.location.hash = to.replace(/^#/, "");
}
