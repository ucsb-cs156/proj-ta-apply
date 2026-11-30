import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { render, screen } from "@testing-library/react";
import { Modal } from "react-bootstrap";
import { describe, expect, test } from "vitest";
import NamedModal from "main/components/Common/NamedModal";

describe("NamedModal", () => {
  test("names its dialog by its title", () => {
    render(
      <NamedModal show>
        <Modal.Header>
          <NamedModal.Title>Delete the thing?</NamedModal.Title>
        </Modal.Header>
        <Modal.Body>Sure?</Modal.Body>
      </NamedModal>,
    );
    const dialog = screen.getByRole("dialog", { name: "Delete the thing?" });
    expect(dialog).toHaveAttribute("aria-labelledby");
    expect(
      document.getElementById(dialog.getAttribute("aria-labelledby")),
    ).toHaveTextContent("Delete the thing?");
  });

  test("gives each of two modals its own name", () => {
    render(
      <>
        <NamedModal show>
          <NamedModal.Title>First</NamedModal.Title>
        </NamedModal>
        <NamedModal show>
          <NamedModal.Title>Second</NamedModal.Title>
        </NamedModal>
      </>,
    );
    expect(screen.getByRole("dialog", { name: "First" })).toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Second" })).toBeInTheDocument();
  });

  test("passes other props through to the modal", () => {
    render(
      <NamedModal show data-testid="my-modal">
        <NamedModal.Title as="h2" className="h5">
          Heading
        </NamedModal.Title>
      </NamedModal>,
    );
    expect(
      screen
        .getByRole("dialog", { name: "Heading" })
        .contains(screen.getByTestId("my-modal")),
    ).toBe(true);
    expect(screen.getByRole("heading", { level: 2 })).toHaveClass("h5");
  });

  test("a plain title names the dialog but is styled as plain header text", () => {
    render(
      <NamedModal show>
        <NamedModal.PlainTitle>Plain words</NamedModal.PlainTitle>
      </NamedModal>,
    );
    const title = screen.getByText("Plain words");
    expect(screen.getByRole("dialog", { name: "Plain words" })).toBeVisible();
    expect(title.tagName).toBe("DIV");
    expect(title).toHaveClass("modal-title", "fs-6", "fw-normal");
    expect(title).not.toHaveClass("h4");
  });

  test("a title outside a NamedModal has no id", () => {
    render(<NamedModal.Title>Alone</NamedModal.Title>);
    expect(screen.getByText("Alone")).not.toHaveAttribute("id");
  });
});

const sourceFiles = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory()
      ? sourceFiles(path)
      : /\.(jsx?|tsx?)$/.test(name)
        ? [path]
        : [];
  });

describe("every modal under src/main is a NamedModal", () => {
  test("no <Modal element, which would have no accessible name", () => {
    const offenders = sourceFiles(join(__dirname, "../../../main"))
      .filter((path) => !path.endsWith("NamedModal.tsx"))
      .filter((path) => /<Modal[\s>]/.test(readFileSync(path, "utf8")));
    expect(offenders).toEqual([]);
  });
});
