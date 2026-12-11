import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import axios from "axios";
import AxiosMockAdapter from "axios-mock-adapter";
import { vi } from "vitest";

import InstructorReleaseNoticeEditorCard from "main/components/Notices/InstructorReleaseNoticeEditorCard";
import instructorReleaseNoticeFixtures from "fixtures/instructorReleaseNoticeFixtures";
import * as useBackendModule from "main/utils/useBackend";

const mockToast = vi.fn();
vi.mock("react-toastify", async (importOriginal) => ({
  ...(await importOriginal()),
  toast: (x) => mockToast(x),
}));

// The real editor is CodeMirror, which cannot be typed into under jsdom (see NoticeEditorCard's
// tests): a textarea that honours the same value/onChange contract drives the card, and takes its
// aria-label from CodeMirror's screenReaderLabel option, as CodeMirror's own does (issue #528).
vi.mock("react-simplemde-editor", () => ({
  default: ({ value, onChange, getCodemirrorInstance }) => {
    const codemirrorOptions = {};
    getCodemirrorInstance({
      setOption: (name, setting) => {
        codemirrorOptions[name] = setting;
      },
    });
    return (
      <textarea
        data-testid="mde"
        aria-label={codemirrorOptions.screenReaderLabel}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  },
}));

const useBackendSpy = vi.spyOn(useBackendModule, "useBackend");
const axiosMock = new AxiosMockAdapter(axios);
const HISTORY = "/api/admin/instructorReleaseNotices/all";
const SAVE = "/api/admin/instructorReleaseNotices";

const historyGets = () =>
  axiosMock.history.get.filter((r) => r.url === HISTORY);

function renderCard(props = { type: "TA", testIdPrefix: "Card" }) {
  const queryClient = new QueryClient();
  const invalidateQueriesSpy = vi.spyOn(queryClient, "invalidateQueries");
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <InstructorReleaseNoticeEditorCard {...props} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return invalidateQueriesSpy;
}

describe("InstructorReleaseNoticeEditorCard tests (issue #579)", () => {
  beforeEach(() => {
    mockToast.mockClear();
    useBackendSpy.mockClear();
    axiosMock.reset();
    axiosMock.resetHistory();
    axiosMock
      .onGet(HISTORY, { params: { type: "TA" } })
      .reply(200, instructorReleaseNoticeFixtures.taHistory);
    axiosMock
      .onGet(HISTORY, { params: { type: "ULA" } })
      .reply(200, instructorReleaseNoticeFixtures.ulaHistory);
  });

  test("is a card headed for the TA type that says where and when the text is shown", async () => {
    renderCard();

    expect(screen.getByTestId("Card")).toHaveClass("card");
    expect(
      screen.getByRole("heading", {
        name: "Notices for releasing TA Assignments to Instructors",
      }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("Card-explanation")).toHaveTextContent(
      "Shown at the top of a TA recruitment's read-only assignments page (View Assignments) once its hiring decisions have been released to instructors, while the students have not yet been told—who are told outside this app, so the notice stays for as long as the assignments are published. Written in Markdown; the preview on the right is what instructors see. Each save is kept as a new version.",
    );
    const markdown = screen.getByTestId("Card-markdown-link");
    expect(markdown).toHaveTextContent("Markdown");
    expect(markdown).toHaveAttribute("href", "/help/admins#markdown");
    expect(markdown).toHaveAttribute("target", "_blank");
    expect(markdown).toHaveAttribute("rel", "noreferrer");
    // No ${field}s here, so no fields hint and no preview quarter box.
    expect(screen.queryByTestId("Card-fields-hint")).not.toBeInTheDocument();
    expect(
      screen.queryByTestId("Card-preview-quarter"),
    ).not.toBeInTheDocument();
  });

  test("for the ULA type the heading and the explanation name ULAs and the soft offers", async () => {
    renderCard({ type: "ULA", testIdPrefix: "Card" });

    expect(
      screen.getByRole("heading", {
        name: "Notices for releasing ULA Assignments to Instructors",
      }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("Card-explanation")).toHaveTextContent(
      "Shown at the top of a ULA recruitment's read-only assignments page (View Assignments) once its hiring decisions have been released to instructors, while the students have not yet been told—until soft offers are released to them. Written in Markdown",
    );
    await waitFor(() =>
      expect(screen.getByTestId("mde")).toHaveValue(
        instructorReleaseNoticeFixtures.ulaV1.content,
      ),
    );
    expect(historyGets()[0].params).toEqual({ type: "ULA" });
  });

  /** Issue #528: unnamed, the editor is only "edit text" to a screen reader (WCAG 4.1.2). */
  test("names its editor after the card, for screen readers", async () => {
    renderCard();

    expect(await screen.findByTestId("mde")).toHaveAccessibleName(
      "Notices for releasing TA Assignments to Instructors",
    );
  });

  test("loads the TA history and shows the current version in the editor, every version newest first", async () => {
    renderCard();

    await waitFor(() =>
      expect(screen.getByTestId("mde")).toHaveValue(
        instructorReleaseNoticeFixtures.taV2.content,
      ),
    );
    expect(historyGets()).toHaveLength(1);
    expect(historyGets()[0].params).toEqual({ type: "TA" });
    // Keyed by the URL and the type; a save invalidates by the URL alone.
    expect(useBackendSpy).toHaveBeenCalledWith(
      [HISTORY, "TA"],
      expect.objectContaining({ url: HISTORY, params: { type: "TA" } }),
      [],
    );
    expect(screen.getByTestId("Card-current")).toHaveTextContent(
      "Version 3, saved 3/2/2026, 10:30:00 AM",
    );
    // The preview renders the Markdown as written: no fields are filled in.
    expect(
      screen.getByTestId("Card-preview").querySelector("strong"),
    ).toHaveTextContent("must not");
    const rows = screen
      .getByTestId("Card-history")
      .querySelectorAll("tbody tr");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent("3");
    expect(rows[1]).toHaveTextContent("1");
    expect(screen.getByTestId("Card-save-button")).toBeDisabled();
  });

  test("a ${field} is left as written and flagged, with a link to this card's help", async () => {
    axiosMock.onGet(HISTORY, { params: { type: "TA" } }).reply(200, [
      {
        ...instructorReleaseNoticeFixtures.taV1,
        content: "Placements for ${quarter}.",
      },
    ]);
    renderCard();

    await waitFor(() =>
      expect(screen.getByTestId("Card-preview")).toHaveTextContent(
        "Placements for ${quarter}.",
      ),
    );
    const unknown = screen.getByTestId("Card-unknown-field-quarter");
    expect(unknown).toHaveTextContent("Unknown ${quarter}; see documentation");
    expect(unknown.querySelector("a")).toHaveAttribute(
      "href",
      "/help/admins#instructor-release-notices",
    );
  });

  test("with no versions the editor is empty and says the page then shows no notice", async () => {
    axiosMock.onGet(HISTORY, { params: { type: "TA" } }).reply(200, []);
    renderCard();

    await waitFor(() => expect(historyGets()).toHaveLength(1));
    expect(screen.getByTestId("mde")).toHaveValue("");
    expect(screen.getByTestId("Card-current")).toHaveTextContent(
      "No version saved yet: the assignments page shows no notice.",
    );
    expect(screen.getByTestId("Card-preview-empty")).toBeInTheDocument();
  });

  test("tolerates a non-array history response", async () => {
    axiosMock
      .onGet(HISTORY, { params: { type: "TA" } })
      .reply(200, { nope: true });
    renderCard();

    await waitFor(() => expect(historyGets()).toHaveLength(1));
    expect(screen.getByTestId("mde")).toHaveValue("");
  });

  test("saving posts the trimmed text as a new version of the type, toasts, and refreshes the history", async () => {
    axiosMock
      .onPost(SAVE)
      .reply(200, { ...instructorReleaseNoticeFixtures.taV2, id: 4 });
    const invalidateQueriesSpy = renderCard();
    await waitFor(() =>
      expect(screen.getByTestId("mde")).toHaveValue(
        instructorReleaseNoticeFixtures.taV2.content,
      ),
    );

    const editor = screen.getByTestId("mde");
    await userEvent.clear(editor);
    await userEvent.type(editor, "  Notice: *wait*  ");
    expect(screen.getByTestId("Card-save-button")).toBeEnabled();
    await userEvent.click(screen.getByTestId("Card-save-button"));

    await waitFor(() => expect(axiosMock.history.post).toHaveLength(1));
    expect(axiosMock.history.post[0].url).toBe(SAVE);
    expect(axiosMock.history.post[0].params).toEqual({ type: "TA" });
    expect(JSON.parse(axiosMock.history.post[0].data)).toEqual({
      content: "Notice: *wait*",
    });
    await waitFor(() =>
      expect(mockToast).toHaveBeenCalledWith(
        "Saved version 4 of the TA instructor release notices",
      ),
    );
    expect(invalidateQueriesSpy).toHaveBeenCalledWith({
      queryKey: [HISTORY],
    });
    // The draft is dropped: the editor shows the (refetched) current version again.
    await waitFor(() =>
      expect(screen.getByTestId("mde")).toHaveValue(
        instructorReleaseNoticeFixtures.taV2.content,
      ),
    );
  });

  test("a refused save keeps the typed text", async () => {
    axiosMock
      .onPost(SAVE)
      .reply(400, { message: "The notice text cannot be blank" });
    renderCard();
    await waitFor(() =>
      expect(screen.getByTestId("mde")).toHaveValue(
        instructorReleaseNoticeFixtures.taV2.content,
      ),
    );

    const editor = screen.getByTestId("mde");
    await userEvent.clear(editor);
    await userEvent.type(editor, "Kept");
    await userEvent.click(screen.getByTestId("Card-save-button"));

    await waitFor(() => expect(axiosMock.history.post).toHaveLength(1));
    expect(editor).toHaveValue("Kept");
    expect(mockToast).not.toHaveBeenCalledWith(
      expect.stringMatching(/^Saved version/),
    );
  });

  test("uses InstructorReleaseNoticeEditorCard as the default test id prefix", async () => {
    renderCard({ type: "ULA" });

    expect(screen.getByTestId("InstructorReleaseNoticeEditorCard")).toHaveClass(
      "card",
    );
    await waitFor(() => expect(historyGets()).toHaveLength(1));
  });
});
