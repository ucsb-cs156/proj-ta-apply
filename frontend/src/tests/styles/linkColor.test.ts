import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";

/**
 * Issue #533: the link colour is set once, through Bootstrap's link variables in index.css, and
 * is dark enough for WCAG 1.4.3 on the cream background. jsdom does not apply stylesheets, so
 * this reads the file itself.
 */
describe("link colour in index.css", () => {
  const css = readFileSync("src/index.css", "utf8");

  const variable = (name: string) =>
    css.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1];

  const luminance = ([r, g, b]: number[]) => {
    const [lr, lg, lb] = [r, g, b].map((c) => {
      const v = c / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
  };

  const contrast = (a: number[], b: number[]) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };

  const cream = [0xf7, 0xed, 0xe1];

  test("the link colour and its hover colour are each set once", () => {
    for (const name of [
      "--bs-link-color",
      "--bs-link-color-rgb",
      "--bs-link-hover-color",
      "--bs-link-hover-color-rgb",
    ]) {
      expect(css.match(new RegExp(`${name}:`, "g"))).toHaveLength(1);
    }
  });

  test("the hex and rgb forms agree", () => {
    expect(variable("--bs-link-color")).toBe("#0a58ca");
    expect(variable("--bs-link-color-rgb")).toBe("10, 88, 202");
    expect(variable("--bs-link-hover-color")).toBe("#084298");
    expect(variable("--bs-link-hover-color-rgb")).toBe("8, 66, 152");
  });

  test("links reach 4.5:1 on the cream background, and hover is darker still", () => {
    const link = (variable("--bs-link-color-rgb") ?? "").split(",").map(Number);
    const hover = (variable("--bs-link-hover-color-rgb") ?? "")
      .split(",")
      .map(Number);
    expect(contrast(link, cream)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(hover, cream)).toBeGreaterThan(contrast(link, cream));
  });
});
