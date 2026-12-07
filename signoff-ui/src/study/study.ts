// Tools for the usability test. Off by default and hidden behind one key (Shift+M).
// Nothing is recorded before the moderator has chosen a participant code and ticked that the consent form is
// signed. Everything stays in this browser tab (sessionStorage) until the moderator exports it as one CSV file.
// What a participant types is never logged: only which screen and which control, and when.

import { useSyncExternalStore } from "react";

export const PARTICIPANTS = ["P01", "P02", "P03", "P04", "P05"] as const;
export const TASKS = [1, 2, 3, 4] as const;

export interface StudyEvent {
  /** This device's clock, ISO. */
  at: string;
  /** Milliseconds since recording started. */
  ms: number;
  task: number | null;
  kind: "screen" | "control" | "task-start" | "task-stop" | "mark" | "note";
  what: string;
  detail: string;
}

export interface Study {
  open: boolean;
  /**
   * On while a participant is at the screen: "About the data" and the wrong-state switches are hidden, and this
   * panel opens only with Ctrl+Alt+Shift+M.
   */
  participantMode: boolean;
  participant: string;
  consent: boolean;
  startedAt: number | null;
  task: number | null;
  taskStartedAt: number | null;
  /** Seconds per finished task. */
  times: Record<number, number>;
  events: StudyEvent[];
  notes: string;
}

const KEY = "countersign.study";
const empty: Study = { open: false, participantMode: false, participant: "", consent: false, startedAt: null, task: null, taskStartedAt: null, times: {}, events: [], notes: "" };
const listeners = new Set<() => void>();

function read(): Study {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? { ...empty, ...(JSON.parse(raw) as Partial<Study>) } : empty;
  } catch {
    return empty;
  }
}

let current: Study = read();

function write(next: Study) {
  current = next;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* private mode: kept in memory for this visit */
  }
  listeners.forEach((notify) => notify());
}

export const getStudy = (): Study => current;
export const setStudy = (change: Partial<Study>) => write({ ...current, ...change });
export const clearStudy = () => write({ ...empty, open: current.open, participantMode: current.participantMode });

/** Recording runs only with a participant code and a signed consent form. */
export const isRecording = (s: Study = current): boolean => s.consent && s.participant !== "";

export function log(kind: StudyEvent["kind"], what: string, detail = "") {
  if (!isRecording()) return;
  const now = Date.now();
  const startedAt = current.startedAt ?? now;
  write({
    ...current,
    startedAt,
    events: [...current.events, { at: new Date(now).toISOString(), ms: now - startedAt, task: current.task, kind, what, detail }],
  });
}

export function startTask(task: number) {
  if (!isRecording() || current.task !== null) return;
  write({ ...current, task, taskStartedAt: Date.now() });
  log("task-start", `Task ${task}`);
}

export function stopTask() {
  if (current.task === null || current.taskStartedAt === null) return;
  const task = current.task;
  const seconds = Math.round((Date.now() - current.taskStartedAt) / 100) / 10;
  log("task-stop", `Task ${task}`, `${seconds} s`);
  write({ ...current, task: null, taskStartedAt: null, times: { ...current.times, [task]: seconds } });
}

const cell = (v: string | number | null) => `"${String(v ?? "").replaceAll('"', '""')}"`;

/** One CSV file: a row per event, and the notes as the last row. */
export function toCsv(s: Study = current): string {
  const head = ["participant", "time", "ms_since_start", "task", "kind", "what", "detail"];
  const rows = s.events.map((e) => [s.participant, e.at, e.ms, e.task, e.kind, e.what, e.detail]);
  if (s.notes.trim()) rows.push([s.participant, new Date().toISOString(), "", "", "notes", "Moderator notes", s.notes.trim()]);
  return "\ufeff" + [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}

export function useStudy(): Study {
  return useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    () => current,
  );
}

/** The words of an element that are actually on screen: no screen-reader-only text, nothing hidden, no counters. */
function visibleText(el: Element): string {
  const parts: string[] = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement;
    if (!parent || parent.closest('.cs-sr, [aria-hidden="true"]')) continue;
    if (parent.getClientRects().length === 0) continue;
    parts.push(node.textContent ?? "");
  }
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

/** What a control is called on screen: one clean label, and never anything a participant typed. */
function nameOf(el: Element): string {
  const field = el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement;
  const label = field
    ? (el.labels?.[0] ? visibleText(el.labels[0]) || el.labels[0].textContent : null) ?? el.getAttribute("aria-label") ?? el.getAttribute("placeholder")
    : visibleText(el) || el.getAttribute("aria-label");
  return (label ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
}

/** Start listening. Returns a function that stops it. Events are dropped while recording is off. */
export function attachLogger(): () => void {
  const onClick = (event: MouseEvent) => {
    if (!isRecording()) return;
    const target = event.target instanceof Element ? event.target : null;
    if (!target || target.closest(".st")) return;
    const control = target.closest('a, button, input, textarea, select, [role="radio"], [role="option"], summary');
    if (!control) return;
    // For a link, where it leads; for anything else, the screen it is on.
    const to = control instanceof HTMLAnchorElement ? control.getAttribute("href") : null;
    log("control", `${control.tagName.toLowerCase()}: ${nameOf(control)}`, to ? `to ${to}` : `on ${window.location.hash || "#/"}`);
  };
  const onRoute = () => log("screen", window.location.hash || "#/");
  document.addEventListener("click", onClick, true);
  window.addEventListener("hashchange", onRoute);
  return () => {
    document.removeEventListener("click", onClick, true);
    window.removeEventListener("hashchange", onRoute);
  };
}
