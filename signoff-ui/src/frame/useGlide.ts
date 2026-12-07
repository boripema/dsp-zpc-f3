// One highlight that travels to whatever the pointer or the keyboard is on, instead of each item
// switching its own background on and off. Used for the navigation line and the rows of a list.

import { useEffect, useRef } from "react";

interface GlideOptions {
  /** Items the highlight can land on, inside the container. */
  selector: string;
  /** Where it rests when nothing is pointed at (the current page, for instance). Without it, it fades out. */
  rest?: string;
  /** Re-measure when this changes (the route, the number of rows). */
  dep?: unknown;
  /** "x": only the place along the row and the width follow the item (a line under a menu). Default: the whole box. */
  axis?: "x" | "box";
}

export function useGlide<C extends HTMLElement, G extends HTMLElement>({ selector, rest, dep, axis = "box" }: GlideOptions) {
  const containerRef = useRef<C>(null);
  const glideRef = useRef<G>(null);

  useEffect(() => {
    const container = containerRef.current;
    const glide = glideRef.current;
    if (!container || !glide) return;

    let shown = false;

    const place = (target: Element | null, atOnce = false) => {
      if (!target) {
        glide.dataset.on = "false";
        shown = false;
        return;
      }
      if (atOnce) shown = false;
      const box = container.getBoundingClientRect();
      const r = target.getBoundingClientRect();
      // The first time it appears it is simply there; after that it travels.
      if (!shown) glide.style.transition = "none";
      // The highlight is a 1px square that is moved and stretched: only transform changes, so nothing is laid out again.
      const x = r.left - box.left + container.scrollLeft;
      glide.style.transform =
        axis === "x"
          ? `translateX(${x}px) scaleX(${r.width})`
          : `translate(${x}px, ${r.top - box.top + container.scrollTop}px) scale(${r.width}, ${r.height})`;
      if (!shown) {
        void glide.offsetWidth; // let the position land before the transition comes back
        glide.style.transition = "";
      }
      glide.dataset.on = "true";
      shown = true;
    };

    const resting = () => (rest ? container.querySelector(rest) : null);
    const itemOf = (node: EventTarget | null) => (node instanceof Element ? node.closest(selector) : null);
    const inside = (el: Element | null) => (el && container.contains(el) ? el : null);

    const onOver = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const item = inside(itemOf(e.target));
      if (item) place(item);
    };
    const onLeave = () => place(inside(itemOf(document.activeElement)) ?? resting());
    // The keyboard gets the highlight where the focus is, at once; only the pointer makes it travel.
    const onFocusIn = (e: FocusEvent) => {
      const item = inside(itemOf(e.target));
      if (item) place(item, true);
    };
    const onFocusOut = (e: FocusEvent) => {
      if (!container.contains(e.relatedTarget as Node | null)) place(resting());
    };

    place(resting());
    container.addEventListener("pointerover", onOver);
    container.addEventListener("pointerleave", onLeave);
    container.addEventListener("focusin", onFocusIn);
    container.addEventListener("focusout", onFocusOut);

    // Fonts arriving and the window changing size move the items; the highlight follows without travelling.
    const settle = () => {
      shown = false;
      place(inside(itemOf(document.activeElement)) ?? resting());
    };
    const observer = new ResizeObserver(settle);
    observer.observe(container);
    document.fonts?.ready.then(settle).catch(() => {});

    return () => {
      container.removeEventListener("pointerover", onOver);
      container.removeEventListener("pointerleave", onLeave);
      container.removeEventListener("focusin", onFocusIn);
      container.removeEventListener("focusout", onFocusOut);
      observer.disconnect();
    };
  }, [selector, rest, dep, axis]);

  return { containerRef, glideRef };
}
