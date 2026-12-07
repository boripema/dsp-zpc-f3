// Switches for showing what the interface does when something is wrong, without editing a file.
// They live in this browser tab only, like the rest of the session.

import { useSyncExternalStore } from "react";

const KEY = "countersign.demo";
const listeners = new Set<() => void>();

export interface Demo {
  /** The waiting cases could not be read. */
  queueFailed?: boolean;
}

function read(): Demo {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Demo) : {};
  } catch {
    return {};
  }
}

let current: Demo = read();

export function setDemo(change: Partial<Demo>) {
  current = { ...current, ...change };
  try {
    sessionStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* private mode: kept in memory for this visit */
  }
  listeners.forEach((notify) => notify());
}

export function useDemo(): Demo {
  return useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    () => current,
  );
}
