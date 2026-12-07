// Keyboard: move through rows or evidence blocks, open the search, show this list, and (for a moderator) the
// test panel. Keys do nothing while you type in a field.

import { useEffect, useRef } from "react";
import { getStudy, setStudy } from "../study/study";
import "./keys.css";

const OPEN = "countersign:keys";
export const openKeys = () => window.dispatchEvent(new Event(OPEN));

const typing = (el: Element | null) =>
  el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement || (el instanceof HTMLElement && el.isContentEditable);

/** The things j and k step through: evidence blocks and the block where you act on a case, or the rows of a list. */
function stops(): HTMLElement[] {
  const blocks = [...document.querySelectorAll<HTMLElement>("[data-evidence], .dc, .sn-sign")];
  if (blocks.length > 0) return blocks;
  return [...document.querySelectorAll<HTMLElement>("[data-row] a")];
}

function step(by: 1 | -1) {
  const list = stops();
  if (list.length === 0) return;
  const active = document.activeElement;
  const at = list.findIndex((el) => el === active || el.contains(active));
  const next = list[at < 0 ? (by === 1 ? 0 : list.length - 1) : Math.min(list.length - 1, Math.max(0, at + by))];
  if (!next) return;
  if (!next.hasAttribute("tabindex") && next.tagName !== "A") next.tabIndex = -1;
  next.focus({ preventScroll: true });
  const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  next.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: next.tagName === "A" ? "nearest" : "start" });
}

const keys: [string, string][] = [
  ["j or ↓", "Next row in a list, or next block of evidence on a case"],
  ["k or ↑", "Previous row or block"],
  ["Enter", "Open the row that has the focus"],
  ["/", "Find a case"],
  ["Tab", "Next control; Shift+Tab goes back"],
  ["Esc", "Close a list or this window"],
  ["?", "Show these keys"],
];

export function Keys() {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const show = () => {
      if (!dialog.current?.open) dialog.current?.showModal();
    };
    const onKey = (event: KeyboardEvent) => {
      // The moderator's panel. With a participant at the screen it takes a combination nobody hits by accident.
      if (event.code === "KeyM" && event.shiftKey && !event.metaKey) {
        const deliberate = event.ctrlKey && event.altKey;
        const plain = !event.ctrlKey && !event.altKey && !typing(document.activeElement);
        if (getStudy().participantMode ? deliberate : plain || deliberate) {
          event.preventDefault();
          setStudy({ open: !getStudy().open });
          return;
        }
      }
      if (event.ctrlKey || event.metaKey || event.altKey || typing(document.activeElement)) return;
      if (dialog.current?.open) return;
      // ↓ and ↑ only step when the focus is already in a list; otherwise they scroll the page as always.
      const inList = document.activeElement?.closest("[data-row], [data-evidence], .dc, .sn-sign") != null;
      if (event.key === "j" || (event.key === "ArrowDown" && inList && !document.activeElement?.closest(".dc, .sn-sign"))) {
        event.preventDefault();
        step(1);
      } else if (event.key === "k" || (event.key === "ArrowUp" && inList && !document.activeElement?.closest(".dc, .sn-sign"))) {
        event.preventDefault();
        step(-1);
      } else if (event.key === "/") {
        event.preventDefault();
        document.querySelector<HTMLInputElement>(".cs-find input")?.focus();
      } else if (event.key === "?") {
        event.preventDefault();
        show();
      }
    };
    window.addEventListener(OPEN, show);
    document.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener(OPEN, show);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <dialog className="kd" ref={dialog} aria-labelledby="kd-title">
      <h2 className="kd__title" id="kd-title">
        Keys
      </h2>
      <dl className="kd__list">
        {keys.map(([key, does]) => (
          <div key={key}>
            <dt>
              <kbd>{key}</kbd>
            </dt>
            <dd>{does}</dd>
          </div>
        ))}
      </dl>
      <p className="kd__note">Keys do nothing while you type in a field.</p>
      <form method="dialog">
        <button className="kd__close" type="submit">
          Close
        </button>
      </form>
    </dialog>
  );
}
