import { useEffect, useMemo, useRef } from "react";
import { useBackend, useBackendMutation } from "main/utils/useBackend";
import { DEFAULTS_MARKER } from "main/utils/applicationColumns";

const HIDDEN_COLUMNS_URL = "/api/admin/hiddencolumns";

/**
 * Which columns the admin has hidden on one of a recruitment's tables, and how to hide or show
 * one. The hidden columns are kept on the backend, per table key and recruitment, so they stay
 * hidden across visits and browsers.
 *
 * `defaultHidden` are the columns that start hidden (issue #574: the Assignments page's detail
 * columns). The first time the table is opened for a recruitment they are written to the backend,
 * together with the marker `DEFAULTS_MARKER` that says so, so that an admin who later shows every
 * one of them is not given them hidden again. Columns the admin had already hidden are kept: the
 * defaults are added to them, not put in their place, since a table that existed before it had
 * defaults may well have hidden columns on file with no marker. Pass undefined until the defaults
 * are known (the page's type, say, has to arrive first): nothing is written meanwhile. A table
 * with no defaults never writes the marker.
 *
 * The applications table has its own hook, `useHiddenApplicationColumns`, which replaces the set
 * instead; it predates this one.
 */
export function useHiddenColumns(
  tableKey: string,
  recruitmentId: string | undefined,
  defaultHidden: string[] | undefined,
): {
  hiddenColumns: string[];
  toggleColumn: (columnId: string, hidden: boolean) => void;
} {
  // Stryker disable all : a shorter key still prefixes the same query; invalidation is tested
  const hiddenColumnsKey = [HIDDEN_COLUMNS_URL, tableKey, recruitmentId];
  // Stryker restore all
  const { data: hiddenColumnsData, isFetchedAfterMount: hiddenColumnsFetched } =
    useBackend<string[]>(
      hiddenColumnsKey,
      {
        // Stryker disable next-line all : GET is axios's default method
        method: "GET",
        url: HIDDEN_COLUMNS_URL,
        params: { tableKey, recruitmentId },
      },
      // Stryker disable next-line all : don't test default value of empty list
      [],
    );
  // Stryker disable all : the query's initial data is an empty list, never undefined
  const hiddenColumns = useMemo(
    () => hiddenColumnsData ?? [],
    [hiddenColumnsData],
  );
  // Stryker restore all
  const hideColumnMutation = useBackendMutation<
    { columnId: string; hidden: boolean },
    string[]
  >(
    ({ columnId, hidden }) => ({
      url: HIDDEN_COLUMNS_URL,
      method: "PUT",
      params: { tableKey, recruitmentId, columnId, hidden },
    }),
    {},
    hiddenColumnsKey,
  );
  const seedDefaultsMutation = useBackendMutation<string[], string[]>(
    (columnIds) => ({
      url: `${HIDDEN_COLUMNS_URL}/all`,
      method: "PUT",
      params: { tableKey, recruitmentId, columnIds: columnIds.join(",") },
    }),
    {},
    hiddenColumnsKey,
  );
  const defaultsChecked = useRef(false);
  const seedDefaults = seedDefaultsMutation.mutate;
  // Stryker disable all : the ref guard and the dependency list only matter across re-renders,
  // which the tests cannot tell apart; the seeding itself is tested
  useEffect(() => {
    if (
      defaultsChecked.current ||
      !hiddenColumnsFetched ||
      defaultHidden === undefined
    ) {
      return;
    }
    defaultsChecked.current = true;
    if (!hiddenColumns.includes(DEFAULTS_MARKER)) {
      seedDefaults([
        ...new Set([...hiddenColumns, ...defaultHidden, DEFAULTS_MARKER]),
      ]);
    }
  }, [hiddenColumnsFetched, defaultHidden, hiddenColumns, seedDefaults]);
  // Stryker restore all

  return {
    hiddenColumns,
    toggleColumn: (columnId, hidden) =>
      hideColumnMutation.mutate({ columnId, hidden }),
  };
}
