import { render, screen } from "@testing-library/react";

import MarkdownVersionEditor from "main/components/Notices/MarkdownVersionEditor";

// These tests run the real editor, not the stand-in the cards' tests use: what they check is what
// CodeMirror itself does with the label. The rest of the component is tested through its cards.
function editor(label) {
  return (
    <MarkdownVersionEditor
      testIdPrefix="Editor"
      label={label}
      versions={[]}
      textOf={(version) => version.content}
      onSave={() => {}}
      fill={(text) => text}
      knownFields={[]}
      fieldsHelpPath="/help/notice-fields"
      noVersionMessage="No version saved yet."
    />
  );
}

describe("MarkdownVersionEditor's accessible name (issue #528)", () => {
  test("the textarea CodeMirror reads the keyboard through is named by the label", async () => {
    render(editor("Notices, Terms and Conditions"));

    const input = await screen.findByRole("textbox", {
      name: "Notices, Terms and Conditions",
    });
    // It is CodeMirror's own input (the element axe reported), inside the editor column.
    expect(input.tagName).toBe("TEXTAREA");
    expect(input).toHaveAttribute("autocorrect", "off");
    expect(screen.getByTestId("Editor-editor")).toContainElement(input);
    // The only text box a screen reader finds: the textarea CodeMirror replaced is hidden.
    expect(screen.getAllByRole("textbox")).toEqual([input]);
  });

  test("the name follows the label when it changes", async () => {
    const { rerender } = render(editor("Soft Offer Notices"));
    const input = await screen.findByRole("textbox", {
      name: "Soft Offer Notices",
    });

    rerender(editor("Notes on TA/ULA tradeoffs"));

    expect(input).toHaveAccessibleName("Notes on TA/ULA tradeoffs");
  });
});
