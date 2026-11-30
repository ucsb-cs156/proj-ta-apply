import { useMemo, useSyncExternalStore } from "react";

/** The `overflow-x` values that make an element the box its sticky descendants stick to. */
const SCROLLING_OVERFLOW = ["auto", "scroll", "hidden"];

/**
 * The width, in pixels, of the box an element scrolls sideways in: its nearest ancestor whose
 * `overflow-x` is not `visible` (a `div.table-responsive`, say), or the browser window when it
 * has none. That is the box `position: sticky` keeps a descendant in view of.
 */
export const scrollportWidth = (element: HTMLElement): number => {
  for (
    let ancestor = element.parentElement;
    ancestor !== null;
    ancestor = ancestor.parentElement
  ) {
    if (SCROLLING_OVERFLOW.includes(getComputedStyle(ancestor).overflowX)) {
      return ancestor.clientWidth;
    }
  }
  return document.documentElement.clientWidth;
};

/**
 * One element's scrollport width as a store for `useSyncExternalStore`: measured once when the
 * store is made, and again each time the window is resized. 0 for no element.
 *
 * It is deliberately not measured on every render. What a caller draws with the width can change
 * the page's height, a scrollbar that comes or goes with that changes the width by its own
 * thickness, and a width read back during rendering could then flip between two values for ever.
 * A window resize is the only thing here that changes the width by more than that.
 */
const widthStore = (element: HTMLElement | null) => {
  const measure = () => (element === null ? 0 : scrollportWidth(element));
  let width = measure();
  return {
    getSnapshot: () => width,
    subscribe: (onChange: () => void) => {
      const onResize = () => {
        width = measure();
        onChange();
      };
      window.addEventListener("resize", onResize);
      return () => window.removeEventListener("resize", onResize);
    },
  };
};

/**
 * The width of the box the element scrolls sideways in (see {@link scrollportWidth}), measured
 * when the element is first given and again whenever the window is resized. 0 for a null
 * element, such as one not rendered yet.
 */
export function useScrollportWidth(element: HTMLElement | null): number {
  const store = useMemo(() => widthStore(element), [element]);
  return useSyncExternalStore(store.subscribe, store.getSnapshot);
}
