// Light, dark, or whatever the system says. The choice is kept on this device only.

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

export type Mode = "system" | "light" | "dark";
const KEY = "countersign.mode";

function stored(): Mode {
  try {
    const m = localStorage.getItem(KEY);
    return m === "light" || m === "dark" ? m : "system";
  } catch {
    return "system";
  }
}

const darkQuery = "(prefers-color-scheme: dark)";
const subscribeSystem = (notify: () => void) => {
  const mq = window.matchMedia(darkQuery);
  mq.addEventListener("change", notify);
  return () => mq.removeEventListener("change", notify);
};
const systemIsDark = () => window.matchMedia(darkQuery).matches;

export function useMode() {
  const [mode, setMode] = useState<Mode>(stored);
  const systemDark = useSyncExternalStore(subscribeSystem, systemIsDark);
  const shown: "light" | "dark" = mode === "system" ? (systemDark ? "dark" : "light") : mode;

  // Keep the attribute the first paint used (see index.html) in step with the choice.
  useEffect(() => {
    const root = document.documentElement;
    if (mode === "system") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", mode);
  }, [mode]);

  const toggle = useCallback(() => {
    const next: Mode = shown === "dark" ? "light" : "dark";
    try {
      // Choosing what the system already shows is the same as following the system again.
      if ((next === "dark") === systemIsDark()) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, next);
    } catch {
      /* private mode: the choice lasts for this visit */
    }
    setMode((next === "dark") === systemIsDark() ? "system" : next);
  }, [shown]);

  return { mode, shown, toggle };
}
