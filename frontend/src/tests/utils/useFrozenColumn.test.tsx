import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import axios from "axios";
import AxiosMockAdapter from "axios-mock-adapter";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { useFrozenColumn } from "main/utils/useFrozenColumn";

const mockToast = vi.fn();
vi.mock("react-toastify", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-toastify")>()),
  toast: (message: unknown) => mockToast(message),
}));

const axiosMock = new AxiosMockAdapter(axios);

const URL = "/api/admin/frozencolumn";

const wrapperFor = (client: QueryClient) =>
  function Wrapper({ children }: { children: React.ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  };

const newClient = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false } } });

const renderFrozen = (
  tableKey = "recruitmentAssignments",
  recruitmentId: string | undefined = "7",
  client = newClient(),
) =>
  renderHook(() => useFrozenColumn(tableKey, recruitmentId), {
    wrapper: wrapperFor(client),
  });

const gets = () => axiosMock.history.get.filter((r) => r.url === URL);
const puts = () => axiosMock.history.put.filter((r) => r.url === URL);
const deletes = () => axiosMock.history.delete.filter((r) => r.url === URL);

describe("useFrozenColumn (issue #525)", () => {
  beforeEach(() => {
    mockToast.mockClear();
    axiosMock.reset();
    axiosMock.resetHistory();
  });

  test("nothing is frozen until the backend says otherwise, and it is asked for this table of this recruitment", async () => {
    axiosMock.onGet(URL).reply(200, { columnId: "lastName" });
    const { result } = renderFrozen();

    // Before the answer: null, not undefined, so a table starts with nothing frozen.
    expect(result.current.frozenThrough).toBeNull();
    await waitFor(() => expect(result.current.frozenThrough).toBe("lastName"));
    expect(gets()).toHaveLength(1);
    expect(gets()[0].params).toEqual({
      tableKey: "recruitmentAssignments",
      recruitmentId: "7",
    });
  });

  test("a table never frozen stays at null", async () => {
    axiosMock.onGet(URL).reply(200, { columnId: null });
    const { result } = renderFrozen();
    await waitFor(() => expect(gets()).toHaveLength(1));
    expect(result.current.frozenThrough).toBeNull();
  });

  test("freezing through a column PUTs it and shows the answer without reading again", async () => {
    axiosMock.onGet(URL).reply(200, { columnId: null });
    axiosMock.onPut(URL).reply(200, { columnId: "email" });
    const { result } = renderFrozen();
    await waitFor(() => expect(gets()).toHaveLength(1));

    act(() => result.current.freezeThrough("email"));

    await waitFor(() => expect(result.current.frozenThrough).toBe("email"));
    expect(puts()).toHaveLength(1);
    expect(puts()[0].params).toEqual({
      tableKey: "recruitmentAssignments",
      recruitmentId: "7",
      columnId: "email",
    });
    expect(deletes()).toHaveLength(0);
    expect(gets()).toHaveLength(1);
    expect(mockToast).not.toHaveBeenCalled();
  });

  test("the table shows what the backend answered, not what was asked for", async () => {
    axiosMock.onGet(URL).reply(200, { columnId: null });
    axiosMock.onPut(URL).reply(200, { columnId: "major" });
    const { result } = renderFrozen();
    await waitFor(() => expect(gets()).toHaveLength(1));

    act(() => result.current.freezeThrough("email"));

    await waitFor(() => expect(result.current.frozenThrough).toBe("major"));
  });

  test("unfreezing DELETEs the boundary and shows nothing frozen", async () => {
    axiosMock.onGet(URL).reply(200, { columnId: "lastName" });
    axiosMock.onDelete(URL).reply(200, { columnId: null });
    const { result } = renderFrozen();
    await waitFor(() => expect(result.current.frozenThrough).toBe("lastName"));

    act(() => result.current.freezeThrough(null));

    await waitFor(() => expect(result.current.frozenThrough).toBeNull());
    expect(deletes()).toHaveLength(1);
    expect(deletes()[0].params).toEqual({
      tableKey: "recruitmentAssignments",
      recruitmentId: "7",
    });
    expect(puts()).toHaveLength(0);
  });

  test("a refused change leaves the boundary as it was and says so", async () => {
    axiosMock.onGet(URL).reply(200, { columnId: "lastName" });
    axiosMock.onPut(URL).reply(500);
    const { result } = renderFrozen();
    await waitFor(() => expect(result.current.frozenThrough).toBe("lastName"));

    act(() => result.current.freezeThrough("email"));

    await waitFor(() => expect(mockToast).toHaveBeenCalledTimes(1));
    expect(mockToast).toHaveBeenCalledWith(
      "Error: Request failed with status code 500",
    );
    expect(result.current.frozenThrough).toBe("lastName");
  });

  test("two tables of one recruitment, and one table of two recruitments, keep boundaries of their own", async () => {
    axiosMock.onGet(URL).reply((config) => [
      200,
      {
        columnId: `${config.params.tableKey}-${config.params.recruitmentId}`,
      },
    ]);
    const client = newClient();
    const assignments = renderFrozen("recruitmentAssignments", "7", client);
    const applications = renderFrozen("recruitmentApplications", "7", client);
    const other = renderFrozen("recruitmentAssignments", "8", client);

    await waitFor(() =>
      expect(assignments.result.current.frozenThrough).toBe(
        "recruitmentAssignments-7",
      ),
    );
    await waitFor(() =>
      expect(applications.result.current.frozenThrough).toBe(
        "recruitmentApplications-7",
      ),
    );
    await waitFor(() =>
      expect(other.result.current.frozenThrough).toBe(
        "recruitmentAssignments-8",
      ),
    );

    // A change to one is not shown by the others.
    axiosMock.onPut(URL).reply(200, { columnId: "email" });
    act(() => assignments.result.current.freezeThrough("email"));
    await waitFor(() =>
      expect(assignments.result.current.frozenThrough).toBe("email"),
    );
    expect(applications.result.current.frozenThrough).toBe(
      "recruitmentApplications-7",
    );
    expect(other.result.current.frozenThrough).toBe("recruitmentAssignments-8");
  });
});
