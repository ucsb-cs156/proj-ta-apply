import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
  scrollportWidth,
  useScrollportWidth,
} from "main/utils/useScrollportWidth";

/** jsdom lays nothing out, so every clientWidth is 0 until a test says otherwise. */
const setClientWidth = (element: HTMLElement, width: number) =>
  Object.defineProperty(element, "clientWidth", {
    value: width,
    configurable: true,
  });

/** A table inside a div inside a wrapper with the given `overflow-x`, in the document. */
const tableIn = (overflowX: string, wrapperWidth: number) => {
  const wrapper = document.createElement("div");
  wrapper.style.overflowX = overflowX;
  setClientWidth(wrapper, wrapperWidth);
  const inner = document.createElement("div");
  const table = document.createElement("table");
  inner.append(table);
  wrapper.append(inner);
  document.body.append(wrapper);
  return { wrapper, table };
};

describe("scrollportWidth (issue #525)", () => {
  afterEach(() => {
    document.body.replaceChildren();
    setClientWidth(document.documentElement, 0);
  });

  test.each(["auto", "scroll", "hidden"])(
    "an ancestor with overflow-x %s is what the element scrolls in",
    (overflowX) => {
      setClientWidth(document.documentElement, 1280);
      const { table } = tableIn(overflowX, 640);
      expect(scrollportWidth(table)).toBe(640);
    },
  );

  test.each(["visible", "clip", ""])(
    "an ancestor with overflow-x '%s' is not, so the element scrolls in the window",
    (overflowX) => {
      setClientWidth(document.documentElement, 1280);
      const { table } = tableIn(overflowX, 640);
      expect(scrollportWidth(table)).toBe(1280);
    },
  );

  test("the nearest scrolling ancestor counts, not one further out", () => {
    const { wrapper, table } = tableIn("auto", 640);
    const outer = document.createElement("div");
    outer.style.overflowX = "auto";
    setClientWidth(outer, 900);
    document.body.append(outer);
    outer.append(wrapper);
    expect(scrollportWidth(table)).toBe(640);
  });

  test("the element's own overflow does not count", () => {
    setClientWidth(document.documentElement, 1280);
    const { table } = tableIn("visible", 640);
    table.style.overflowX = "hidden";
    setClientWidth(table, 300);
    expect(scrollportWidth(table)).toBe(1280);
  });

  test("an element outside the document has only its ancestors to go by", () => {
    setClientWidth(document.documentElement, 1280);
    expect(scrollportWidth(document.createElement("table"))).toBe(1280);
  });
});

describe("useScrollportWidth (issue #525)", () => {
  afterEach(() => {
    document.body.replaceChildren();
    setClientWidth(document.documentElement, 0);
    vi.restoreAllMocks();
  });

  test("is 0 for no element, before and after the window is resized", () => {
    setClientWidth(document.documentElement, 1280);
    const { result } = renderHook(() => useScrollportWidth(null));
    expect(result.current).toBe(0);
    act(() => {
      window.dispatchEvent(new Event("resize"));
    });
    expect(result.current).toBe(0);
  });

  test("is the width of what the element scrolls in, and follows the window's resizes", () => {
    const { wrapper, table } = tableIn("auto", 640);
    const { result, rerender } = renderHook(() => useScrollportWidth(table));
    expect(result.current).toBe(640);

    // The width is not read again on every render: only a resize of the window says it changed.
    setClientWidth(wrapper, 500);
    rerender();
    expect(result.current).toBe(640);
    act(() => {
      window.dispatchEvent(new Event("resize"));
    });
    expect(result.current).toBe(500);
  });

  test("measures again when given another element", () => {
    const first = tableIn("auto", 640);
    const second = tableIn("scroll", 320);
    const { result, rerender } = renderHook(
      ({ element }) => useScrollportWidth(element),
      { initialProps: { element: first.table as HTMLElement | null } },
    );
    expect(result.current).toBe(640);
    rerender({ element: second.table });
    expect(result.current).toBe(320);
    rerender({ element: null });
    expect(result.current).toBe(0);
  });

  test("stops listening to the window when unmounted", () => {
    const add = vi.spyOn(window, "addEventListener");
    const remove = vi.spyOn(window, "removeEventListener");
    const { table } = tableIn("auto", 640);
    const { unmount } = renderHook(() => useScrollportWidth(table));
    const listeners = add.mock.calls.filter(([type]) => type === "resize");
    expect(listeners).toHaveLength(1);
    unmount();
    expect(remove).toHaveBeenCalledWith("resize", listeners[0][1]);
  });
});
