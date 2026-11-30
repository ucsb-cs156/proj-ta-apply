/** The columns an instructor can never hide on the ranking page: the rank input and the name. */
export const ALWAYS_SHOWN_CANDIDATE_COLUMNS = ["rank", "firstName", "lastName"];

/**
 * Where the hidden columns of a recruitment's candidate-ranking pages are remembered, in the
 * browser's local storage (issue #312): one list per recruitment and type (TA or ULA), shared by
 * all of the recruitment's courses.
 */
export const candidateColumnsStorageKey = (
  recruitmentId: string | number | undefined,
  type: "TA" | "ULA",
): string => `candidateRanking.hiddenColumns.${recruitmentId}.${type}`;

/**
 * The columns that may be hidden, in table order, with the label the Columns menu shows: every
 * column except the ranking input and the name, which stay so that the instructor can always
 * rank, and know whom they are ranking.
 */
export const candidateColumnChoices = (
  columns: { key: string; label: string }[],
): { id: string; label: string }[] =>
  columns
    .filter((column) => !ALWAYS_SHOWN_CANDIDATE_COLUMNS.includes(column.key))
    .map((column) => ({ id: column.key, label: column.label }));

/**
 * The Comments column (issue #447 review) and the Perm Number column (issue #469) are hidden until
 * the instructor shows them, even if they have already chosen which of the other columns to hide.
 */
export const OPT_IN_CANDIDATE_COLUMNS = ["comments", "permNumber"];

/**
 * The width a drag of the Comments column can give it: at least 200px and at most 80% of the
 * window, the same limits as its class in index.css. When the window is too narrow for both, the
 * 200px wins, as min-width beats max-width in CSS.
 */
export const COMMENTS_MIN_WIDTH = 200;
export const commentsMaxWidth = (): number =>
  Math.max(COMMENTS_MIN_WIDTH, 0.8 * window.innerWidth);
export const commentsWidthWithin = (width: number): number =>
  Math.max(COMMENTS_MIN_WIDTH, Math.min(width, 0.8 * window.innerWidth));

/** The width its class in index.css gives the column before any drag: 25% of the window, at least 200px. */
export const commentsDefaultWidth = (): number =>
  Math.max(COMMENTS_MIN_WIDTH, 0.25 * window.innerWidth);
