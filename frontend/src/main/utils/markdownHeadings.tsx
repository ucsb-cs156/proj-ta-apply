import type { ComponentProps, JSX } from "react";
import type { Components } from "react-markdown";

type Heading = "h3" | "h4" | "h5" | "h6";

function headingAs(tag: Heading) {
  return function MarkdownHeading({
    children,
  }: ComponentProps<"h1">): JSX.Element {
    const Tag = tag;
    return <Tag>{children}</Tag>;
  };
}

/**
 * Headings in text an admin writes sit inside a card whose own title is an h2, so Markdown `#` is
 * shown as h3, `##` as h4 and so on (axe heading-order, issue #544). Level 6 is the last there is.
 */
export const HEADINGS_BELOW_H2: Components = {
  h1: headingAs("h3"),
  h2: headingAs("h4"),
  h3: headingAs("h5"),
  h4: headingAs("h6"),
  h5: headingAs("h6"),
  h6: headingAs("h6"),
};
