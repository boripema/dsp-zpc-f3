// Formatting only. A moment is shown in the offset it was written in: the run's times are UTC, like the case
// record the policy layer prints ("05 Nov 2026, 09:22 UTC"), and a policy that starts on 1 November local time
// reads as 1 November, not as the evening before.

import type { RuleValue } from "./types";

const NBSP = "\u00a0";
const UTC = "UTC";

const timeFmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: UTC });
const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: UTC });

/** Minutes east of UTC that an ISO string was written in ("+01:00" → 60; "Z" or none → 0). */
function offsetMinutes(iso: string): number {
  const found = /([+-])(\d{2}):?(\d{2})$/.exec(iso);
  if (!found) return 0;
  return (found[1] === "-" ? -1 : 1) * (Number(found[2]) * 60 + Number(found[3]));
}

/** The same moment, moved so that formatting it "in UTC" prints the wall-clock time of its own offset. */
const wallClock = (iso: string): Date => new Date(new Date(iso).getTime() + offsetMinutes(iso) * 60_000);

/** "UTC", "UTC+1", "UTC-5:30" */
export function zone(iso: string): string {
  const minutes = offsetMinutes(iso);
  if (minutes === 0) return UTC;
  const hours = Math.trunc(Math.abs(minutes) / 60);
  const rest = Math.abs(minutes) % 60;
  return `${UTC}${minutes < 0 ? "-" : "+"}${hours}${rest ? `:${String(rest).padStart(2, "0")}` : ""}`;
}

/** "10:50" */
export const time = (iso: string): string => timeFmt.format(wallClock(iso));

/** "5 Nov 2026" */
export const date = (iso: string): string => dateFmt.format(wallClock(iso)).replaceAll(" ", NBSP);

/** "5 Nov 2026, 10:50 UTC"; "1 Nov 2026, 00:00 UTC+1" */
export const dateTime = (iso: string): string => `${date(iso)}, ${time(iso)}${NBSP}${zone(iso)}`;

/** "2 h 12 min", "45 min", "3 d 4 h". Never negative. */
export function duration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 60_000));
  const d = Math.floor(total / 1440);
  const h = Math.floor((total % 1440) / 60);
  const m = total % 60;
  const part = (n: number, unit: string) => `${n}${NBSP}${unit}`;
  if (d > 0) return h > 0 ? `${part(d, "d")} ${part(h, "h")}` : part(d, "d");
  if (h > 0) return m > 0 ? `${part(h, "h")} ${part(m, "min")}` : part(h, "h");
  return part(m, "min");
}

/** "objection_days" → "Objection days"; "rejection-communication" → "Rejection communication". */
export function humanize(key: string): string {
  const words = key.replace(/[_-]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** The same, without the capital: for use inside a sentence. */
export const inSentence = (key: string): string => key.replace(/[_-]+/g, " ").trim();

export function ruleValue(v: RuleValue): string {
  if (Array.isArray(v)) return v.join(", ");
  if (typeof v === "boolean") return v ? "yes" : "no";
  if (typeof v === "object") return Object.entries(v).map(([k, n]) => `${inSentence(k)} ${n}`).join(", ");
  return String(v);
}

/** "recruiter:A. Jansen" → { role: "recruiter", name: "A. Jansen" }. An actor without a role keeps its whole text as name. */
export function actor(text: string): { role: string | null; name: string } {
  const at = text.indexOf(":");
  if (at < 0) return { role: null, name: text.trim() };
  return { role: text.slice(0, at).trim(), name: text.slice(at + 1).trim() };
}

/** "v2" */
export const v = (version: number): string => `v${version}`;

/** One, or a count with its noun: plural(7, "case") → "7 cases". */
export const plural = (n: number, one: string, many = `${one}s`): string => `${n}${NBSP}${n === 1 ? one : many}`;

/** One number format on a screen: "0.0 points" in a logged reason reads "0 points" next to "0 of 50". */
export const plainPoints = (text: string): string => text.replace(/(\d+)\.0(?=\s*points?\b)/g, "$1");
