import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";

/**
 * Issue #536: the colour of red text is set once, as --text-danger-color in index.css, and is dark
 * enough for WCAG 1.4.3 on the cream page, the card header and the yellow needs-assignment heading.
 * jsdom does not apply stylesheets, so this reads the file itself.
 */
describe("red text colour in index.css", () => {
  const css = readFileSync("src/index.css", "utf8");

  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };

  const contrast = (a: string, b: string) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };

  const colour =
    css.match(/--text-danger-color:\s*(#[0-9a-f]{6});/i)?.[1] ?? "";

  test("the colour is defined exactly once", () => {
    expect(css.match(/--text-danger-color:/g)).toHaveLength(1);
    expect(colour).toBe("#b02a37");
  });

  test("text-danger and the required-field mark use it", () => {
    expect(css).toMatch(
      /\.text-danger\s*{\s*color:\s*var\(--text-danger-color\)\s*!important;\s*}/,
    );
    expect(css).toMatch(
      /\.required-field\s*{\s*color:\s*var\(--text-danger-color\);/,
    );
    expect(css).not.toMatch(/color:\s*#dc3545/);
  });

  test.each([
    ["cream page", "#f7ede1"],
    ["card header", "#f8f8f9"],
    ["yellow needs-assignment heading", "#ffff00"],
  ])("reaches 4.5:1 on the %s", (_name, background) => {
    expect(contrast(colour, background)).toBeGreaterThanOrEqual(4.5);
  });
});
