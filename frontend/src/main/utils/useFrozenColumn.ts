import { useQueryClient } from "@tanstack/react-query";
import { useBackend, useBackendMutation } from "main/utils/useBackend";

/** What every call to /api/admin/frozencolumn answers: the rightmost frozen column, or none. */
type FrozenThrough = { columnId: string | null };

/** The page before the backend's first answer, and a table never frozen. */
const NOTHING_FROZEN: FrozenThrough = { columnId: null };

const FROZEN_COLUMN_URL = "/api/admin/frozencolumn";

/**
 * How far an admin has frozen the columns of one of a recruitment's tables (issue #525), and how
 * to change it: the pair an OurTable's `freezeLinks` needs. The boundary is kept on the backend
 * per table key and recruitment, like the hidden columns, so it is the same on the admin's next
 * visit and in another browser; a table never frozen starts with nothing frozen.
 *
 * @param tableKey which of the recruitment's tables, e.g. ASSIGNMENTS_TABLE_KEY
 * @param recruitmentId the recruitment, as the route gives it
 * @returns `frozenThrough`, the id of the rightmost frozen column (null for none), and
 *   `freezeThrough`, which freezes through a column, or unfreezes when given null
 */
export function useFrozenColumn(
  tableKey: string,
  recruitmentId: string | undefined,
): {
  frozenThrough: string | null;
  freezeThrough: (columnId: string | null) => void;
} {
  const queryClient = useQueryClient();
  const queryKey = [FROZEN_COLUMN_URL, tableKey, recruitmentId];
  const params = { tableKey, recruitmentId };
  // The default is for the type alone: with initial data the query always has an answer.
  const { data = NOTHING_FROZEN } = useBackend<FrozenThrough>(
    queryKey,
    {
      // Stryker disable next-line all : GET is axios's default method
      method: "GET",
      url: FROZEN_COLUMN_URL,
      params,
    },
    NOTHING_FROZEN,
  );
  const mutation = useBackendMutation<string | null, FrozenThrough>(
    (columnId) =>
      columnId === null
        ? { url: FROZEN_COLUMN_URL, method: "DELETE", params }
        : {
            url: FROZEN_COLUMN_URL,
            method: "PUT",
            params: { ...params, columnId },
          },
    // Every answer is the boundary as it now stands, so it goes straight into the cache and the
    // table follows without a second request.
    { onSuccess: (answer) => queryClient.setQueryData(queryKey, answer) },
  );
  return {
    frozenThrough: data.columnId,
    freezeThrough: (columnId) => mutation.mutate(columnId),
  };
}
