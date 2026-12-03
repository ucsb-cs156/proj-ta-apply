import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import axios from "axios";
import AxiosMockAdapter from "axios-mock-adapter";
import { describe, expect, test, beforeEach } from "vitest";
import { useHiddenColumns } from "main/utils/useHiddenColumns";

const axiosMock = new AxiosMockAdapter(axios);

const URL = "/api/admin/hiddencolumns";
const gets = () => axiosMock.history.get.filter((r) => r.url === URL);
const seedPuts = () =>
  axiosMock.history.put.filter((r) => r.url === `${URL}/all`);
const togglePuts = () => axiosMock.history.put.filter((r) => r.url === URL);

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
  >
    {children}
  </QueryClientProvider>
);

const renderHidden = (defaultHidden: string[] | undefined) =>
  renderHook(
    ({ defaults }: { defaults: string[] | undefined }) =>
      useHiddenColumns("someTable", "7", defaults),
    { wrapper, initialProps: { defaults: defaultHidden } },
  );

describe("useHiddenColumns (issue #574)", () => {
  beforeEach(() => {
    axiosMock.reset();
    axiosMock.resetHistory();
    axiosMock.onPut(`${URL}/all`).reply(200, []);
    axiosMock.onPut(URL).reply(200, []);
  });

  test("asks for the table's hidden columns and hands them back; nothing is written while the defaults are unknown", async () => {
    axiosMock.onGet(URL).reply(200, ["major"]);
    const { result } = renderHidden(undefined);
    expect(result.current.hiddenColumns).toEqual([]);

    await waitFor(() =>
      expect(result.current.hiddenColumns).toEqual(["major"]),
    );
    expect(gets()).toHaveLength(1);
    expect(gets()[0].params).toEqual({
      tableKey: "someTable",
      recruitmentId: "7",
    });
    expect(seedPuts()).toHaveLength(0);
  });

  test("the first time: the defaults are added to what is hidden, with the marker, each once, and the list is read again", async () => {
    axiosMock.onGet(URL).reply(200, ["major", "detailA"]);
    renderHidden(["detailA", "detailB"]);

    await waitFor(() => expect(seedPuts()).toHaveLength(1));
    expect(seedPuts()[0].params).toEqual({
      tableKey: "someTable",
      recruitmentId: "7",
      columnIds: "major,detailA,detailB,_defaultsApplied",
    });
    await waitFor(() => expect(gets().length).toBeGreaterThan(1));
    expect(seedPuts()).toHaveLength(1);
  });

  test("with the marker on file nothing is written, however many defaults there are", async () => {
    axiosMock.onGet(URL).reply(200, ["_defaultsApplied"]);
    const { result } = renderHidden(["detailA", "detailB"]);

    await waitFor(() =>
      expect(result.current.hiddenColumns).toEqual(["_defaultsApplied"]),
    );
    expect(gets()).toHaveLength(1);
    expect(seedPuts()).toHaveLength(0);
  });

  test("the defaults are written once they become known, and only then", async () => {
    axiosMock.onGet(URL).reply(200, []);
    const { rerender } = renderHidden(undefined);

    await waitFor(() => expect(gets()).toHaveLength(1));
    expect(seedPuts()).toHaveLength(0);

    rerender({ defaults: ["detailA"] });
    await waitFor(() => expect(seedPuts()).toHaveLength(1));
    expect(seedPuts()[0].params.columnIds).toBe("detailA,_defaultsApplied");
  });

  test("a table with no defaults at all writes only the marker", async () => {
    axiosMock.onGet(URL).reply(200, ["major"]);
    renderHidden([]);

    await waitFor(() => expect(seedPuts()).toHaveLength(1));
    expect(seedPuts()[0].params.columnIds).toBe("major,_defaultsApplied");
  });

  test("toggleColumn hides or shows one column and the list is read again", async () => {
    axiosMock.onGet(URL).reply(200, ["_defaultsApplied"]);
    const { result } = renderHidden([]);
    await waitFor(() => expect(gets()).toHaveLength(1));

    result.current.toggleColumn("major", true);
    await waitFor(() => expect(togglePuts()).toHaveLength(1));
    expect(togglePuts()[0].params).toEqual({
      tableKey: "someTable",
      recruitmentId: "7",
      columnId: "major",
      hidden: true,
    });
    await waitFor(() => expect(gets()).toHaveLength(2));

    result.current.toggleColumn("major", false);
    await waitFor(() => expect(togglePuts()).toHaveLength(2));
    expect(togglePuts()[1].params).toMatchObject({
      columnId: "major",
      hidden: false,
    });
    expect(seedPuts()).toHaveLength(0);
  });
});
