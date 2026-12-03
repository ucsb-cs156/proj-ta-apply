import { render } from "@testing-library/react";
import ReactMarkdown from "react-markdown";
import { HEADINGS_BELOW_H2 } from "main/utils/markdownHeadings";

describe("HEADINGS_BELOW_H2", () => {
  test("shows Markdown headings below an h2, never past h6", () => {
    const { container } = render(
      <ReactMarkdown components={HEADINGS_BELOW_H2}>
        {
          "# one\n\n## two\n\n### three\n\n#### four\n\n##### five\n\n###### six"
        }
      </ReactMarkdown>,
    );
    const tags = [...container.querySelectorAll("h1,h2,h3,h4,h5,h6")].map(
      (h) => [h.tagName, h.textContent],
    );
    expect(tags).toEqual([
      ["H3", "one"],
      ["H4", "two"],
      ["H5", "three"],
      ["H6", "four"],
      ["H6", "five"],
      ["H6", "six"],
    ]);
  });

  test("does not leak the Markdown node onto the element", () => {
    const { container } = render(
      <ReactMarkdown components={HEADINGS_BELOW_H2}>{"# one"}</ReactMarkdown>,
    );
    expect(container.querySelector("h3").getAttributeNames()).toEqual([]);
  });
});
