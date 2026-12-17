/**
 * The Recruitment Steps diagram (docs/design/AdminUserInterfaceDesign.md): the ten steps an admin
 * runs a recruitment through, their hard and soft prerequisites, and the layout that draws them.
 * The layout is a port of docs/design/recruitment-steps/make_steps_svg.py, whose output is the
 * agreed specification; the geometry here must match it.
 */

export type RecruitmentType = "TA" | "ULA";

/** A card modal the diagram can ask the card to open (issue #233 wires these). */
export type RecruitmentStepAction =
  | "openApplications"
  | "closeApplications"
  | "allocationVisibility"
  | "openReviews"
  | "closeReviews"
  | "publishAssignments"
  /** Step 10 (issue #609): release the results to applicants, or, once released, hide them. */
  | "releaseResults";

export type StepLink = { text: string; href: string };

/** One step's live status, as GET /api/admin/recruitments/{id}/steps will return it (#231). */
export type RecruitmentStepStatus = {
  number: number;
  done: boolean;
  /** The line along the bottom of the box, e.g. "Opened: 2026-01-07". */
  label: string;
  /** The page the title links to. */
  href?: string;
  /** The card modal the title opens instead of a page. */
  action?: RecruitmentStepAction;
  /** Step 3: the words of the title that link to different pages ("Budget", "Allocations"). */
  titleLinks?: StepLink[];
  /** A plain line under the box, above its links: "7 courses" (step 1), "12 applications" (2, 4). */
  detail?: string;
  /**
   * The links under the box, one per line: "(see courses)", "(see applications)", "(see
   * allocations)" and "(see rankings)" (issue #249); "Make Assignments" under step 8 and "View
   * Assignments" under step 9 (issue #317).
   */
  links?: StepLink[];
  /** Step 9: hiring decisions are released but applications or faculty ranking were reopened. */
  tentative?: boolean;
  /**
   * Steps 9 and 10, not yet released: the first prerequisite of releasing that is not met (issues
   * #237 and #609).
   */
  blockedReason?: string;
};

/** The note shown beside released hiring decisions while part of the process is reopened. */
export const TENTATIVE_NOTE =
  "Tentative; part of the hiring process has been reopened";

/**
 * How far faculty ranking has got (issue #453): of the courses allocated at least one TA or ULA,
 * how many have the minimum rankings (at least their allocation) and how many have the requested
 * rankings (at least twice it; the backend defines the factor).
 */
export type RankingProgress = {
  courses: number;
  coursesWithMinimum: number;
  coursesWithRequested: number;
  /** The factor: the requested rankings are this many times the allocation (now 2). */
  requestedRankingsPerPosition: number;
};

/**
 * The ranking thermometers' labels (issue #453). Only courses allocated at least one TA or ULA are
 * counted. A course has the minimum rankings once it has at least as many as its allocation (its
 * share of the hiring target), and the requested rankings once it has at least the backend's
 * factor (now 2) times that.
 */
export const MINIMUM_RANKINGS_LABEL =
  "Courses with the minimum rankings (>= hiring target)";
/** The factor comes from the backend, which defines it once (now 2). */
export const requestedRankingsLabel = (perPosition: number): string =>
  `Courses with requested rankings (>= ${perPosition} * hiring target)`;

/** Said instead of "n of m" while no course has been allocated anyone. */
export const RANKING_PROGRESS_NO_COURSES = "no courses allocated yet";

export type RecruitmentStepsData = {
  recruitmentId: number;
  type: RecruitmentType;
  steps: RecruitmentStepStatus[];
  /** Present once faculty ranking has been opened at least once (issue #453). */
  rankingProgress?: RankingProgress;
};

/**
 * The first part of every recruitment's steps query key: ["/api/admin/recruitments/steps", id].
 * Invalidating it alone re-reads the steps of every recruitment on the page.
 */
export const STEPS_QUERY_KEY = "/api/admin/recruitments/steps";

/**
 * The queries behind the instructor and student sections of the home page (issue #250). Anything
 * an admin does to a recruitment that those sections show (creating or deleting it, opening or
 * closing applications or reviews, changing allocation visibility, publishing assignments) must
 * refresh them too, or an instructor or student looking at the page keeps seeing stale cards.
 * `useBackendMutation` invalidates each key as a prefix, so the instructor query, whose key also
 * carries the email, is matched.
 */
export const HOME_PAGE_QUERY_KEYS = [
  "/api/instructor/recruitments",
  "/api/recruitments/applicable",
  "/api/applications/mine",
  // Issue #505: an admin who is also hiring staff sees a released ULA appear in that section too.
  "/api/hiringStaff/recruitments",
  // Issue #609: releasing or hiding the results changes what an applicant's cards say.
  "/api/results/mine",
];

export const STEP_COUNT = 10;

/** The lines of each box's title, for a TA or ULA recruitment. */
export const stepLines = (type: RecruitmentType): Record<number, string[]> => ({
  1: [`Create ${type}`, "Recruitment"],
  2: [`Open ${type}`, "Applications"],
  3: ["Budget /", "Allocations"],
  4: [`Close ${type}`, "Applications"],
  5: ["Release", "Allocations", "to Faculty *"],
  6: ["Open", "Faculty", "Ranking"],
  7: ["Close", "Faculty", "Ranking"],
  8: ["Assign", "Candidates", "to Slots"],
  9: ["Release", "Hiring", "Decisions"],
  10: ["Release", "Results to", "Applicants"],
});

/** The title as one line, for summaries ("Step 6 of 9: Open Faculty Ranking"). */
export const stepTitle = (type: RecruitmentType, number: number): string =>
  stepLines(type)[number].join(" ").replace(" *", "");

export type EdgeKind = "hard" | "soft";

/** The prerequisites, from -> to. Hard ones must happen first; soft ones are the preferred order. */
export const STEP_EDGES: { from: number; to: number; kind: EdgeKind }[] = [
  { from: 1, to: 2, kind: "hard" },
  { from: 2, to: 4, kind: "hard" },
  { from: 1, to: 3, kind: "hard" },
  { from: 3, to: 5, kind: "hard" },
  { from: 5, to: 6, kind: "soft" },
  { from: 6, to: 7, kind: "hard" },
  { from: 6, to: 8, kind: "hard" },
  { from: 7, to: 8, kind: "soft" },
  { from: 8, to: 9, kind: "hard" },
  { from: 4, to: 6, kind: "soft" },
  { from: 4, to: 9, kind: "hard" },
  { from: 7, to: 9, kind: "hard" },
  { from: 9, to: 10, kind: "hard" },
];

export const LEGEND_HARD = "hard prerequisite: must happen first";
export const LEGEND_SOFT =
  "soft prerequisite: the preferred order, not enforced";
export const FOOTNOTE_LINE_1 =
  "Allocation visibility has two settings: admins only (the default), or each faculty member sees the allocations";
export const FOOTNOTE_LINE_2 =
  'only for the courses they teach. Step 5 means moving off "admins only".';

// The generator's constants.
export const FONT_SIZE = 13;
export const LINE_HEIGHT = 16;
/**
 * In live mode step 3's two title lines, "Budget /" and "Allocations", are further apart than
 * other titles' lines, so it is clear they are two separate links (issue #249).
 */
export const LIVE_STEP_3_LINE_HEIGHT = 28;
const CHAR_WIDTH = 5.9;
export const BOX_HEIGHT = 62;
/** Live boxes are taller: the bottom 16 units hold the status label. */
export const LIVE_BOX_HEIGHT = 78;
/**
 * Live boxes whose status line ("Opened: 2026-02-05", "Deadline: 2026-02-15", step 10's
 * "Released: 2026-03-01") is wider than their title are given a minimum width, so the text sits
 * inside the box.
 */
const LIVE_MIN_WIDTH: Record<number, number> = { 6: 104, 7: 112, 10: 112 };
/**
 * Live boxes with a three-line title and a status line get extra room below; their tops do not
 * move, so they only grow downwards.
 */
const LIVE_EXTRA_HEIGHT: Record<number, number> = { 7: 16, 9: 16, 10: 16 };
/** In live mode the 6 -> 7 arrow enters step 7 this far from its right edge. */
const LIVE_ARROW_INSET = 20;
/**
 * Live boxes whose status line is wider than the box ("Prim. Consid: 2026-01-20" in step 4) may
 * extend to the right of their column without widening it: the box keeps its left edge and its
 * right edge simply no longer lines up with the box below it.
 */
const LIVE_OVERHANG_WIDTH: Record<number, number> = { 4: 128 };
const MARGIN = 20;
const GAP = 40;
const WIDE_GAP = 95;
const PAD_LEFT = 8;
const NUMBER_WIDTH = 17;
const PAD_RIGHT = 5;
const ROW_TOP = 45;
const ROW_BOTTOM = 175;
const ROW_MIDDLE = 110;
const STATIC_HEIGHT = 392;
export const FONT_FAMILY =
  "'Arial Narrow', 'Liberation Sans Narrow', Arial, Helvetica, sans-serif";

export type BoxGeometry = {
  number: number;
  x: number;
  y: number;
  width: number;
  height: number;
  cx: number;
  cy: number;
  lines: string[];
  /** The distance between title lines. */
  lineHeight: number;
  /** The baseline of the first title line. */
  firstBaseline: number;
  /** Where the number starts, and where the title lines start (the hanging indent). */
  numberX: number;
  labelX: number;
};

export type EdgeGeometry = {
  from: number;
  to: number;
  kind: EdgeKind;
  /** The SVG path data. */
  d: string;
};

export type DiagramLayout = {
  width: number;
  height: number;
  boxes: BoxGeometry[];
  edges: EdgeGeometry[];
  legend: { hardY: number; softY: number };
  footnote: { y1: number; y2: number };
};

const f = (n: number): string => n.toFixed(1);

/**
 * Lays the ten steps out exactly as the generator does. Columns are (1), (2 over 3), (4 over 5),
 * (6), (8), (9), (10), with 7 centred above the wide gap between 6 and 8; steps 2, 4 and 7 are on
 * the top row and 3, 5, 6, 8, 9 and 10 on the bottom row, with 1 at the left between the rows. In
 * live mode every box is taller, to hold the status label, and the legend moves down by the
 * difference.
 */
export const layoutRecruitmentSteps = (
  type: RecruitmentType,
  live = false,
): DiagramLayout => {
  const lines = stepLines(type);
  const heightOf = (n: number): number =>
    live ? LIVE_BOX_HEIGHT + (LIVE_EXTRA_HEIGHT[n] ?? 0) : BOX_HEIGHT;
  const width = (n: number): number =>
    Math.max(
      Math.round(
        PAD_LEFT +
          NUMBER_WIDTH +
          Math.max(...lines[n].map((l) => l.length)) * CHAR_WIDTH +
          PAD_RIGHT,
      ),
      live ? (LIVE_MIN_WIDTH[n] ?? 0) : 0,
    );
  const boxWidth = (n: number): number =>
    Math.max(width(n), live ? (LIVE_OVERHANG_WIDTH[n] ?? 0) : 0);
  const columns: number[][] = [[1], [2, 3], [4, 5], [6], [8], [9], [10]];
  const columnWidths = columns.map((c) => Math.max(...c.map(width)));
  const gaps = [GAP, GAP, GAP, WIDE_GAP, GAP, GAP];
  const columnX: number[] = [];
  let x = MARGIN;
  columnWidths.forEach((cw, i) => {
    columnX.push(x);
    x += cw + (i < gaps.length ? gaps[i] : 0);
  });
  const total = Math.round(x + MARGIN);
  const rowOf: Record<number, number> = {
    1: ROW_MIDDLE,
    2: ROW_TOP,
    4: ROW_TOP,
    3: ROW_BOTTOM,
    5: ROW_BOTTOM,
    6: ROW_BOTTOM,
    8: ROW_BOTTOM,
    9: ROW_BOTTOM,
    10: ROW_BOTTOM,
  };
  const columnOf: Record<number, number> = {
    1: 0,
    2: 1,
    3: 1,
    4: 2,
    5: 2,
    6: 3,
    8: 4,
    9: 5,
    10: 6,
  };
  const box = (n: number, bx: number, top: number): BoxGeometry => {
    const w = boxWidth(n);
    const height = heightOf(n);
    // The title block is centred in the top BOX_HEIGHT units; a live box's extra height is below.
    const titleCy = top + BOX_HEIGHT / 2;
    const k = lines[n].length;
    const lineHeight = live && n === 3 ? LIVE_STEP_3_LINE_HEIGHT : LINE_HEIGHT;
    return {
      number: n,
      x: bx,
      y: top,
      width: w,
      height,
      cx: bx + w / 2,
      cy: top + height / 2,
      lines: lines[n],
      lineHeight,
      firstBaseline: titleCy - (lineHeight * (k - 1)) / 2 + FONT_SIZE * 0.35,
      numberX: bx + PAD_LEFT,
      labelX: bx + PAD_LEFT + NUMBER_WIDTH,
    };
  };
  const boxes: Record<number, BoxGeometry> = {};
  [1, 2, 3, 4, 5, 6, 8, 9, 10].forEach((n) => {
    const col = columnOf[n];
    const bx = columnX[col] + (columnWidths[col] - width(n)) / 2;
    boxes[n] = box(n, bx, rowOf[n]);
  });
  const mid68 = (columnX[3] + columnWidths[3] + columnX[4]) / 2;
  boxes[7] = box(7, mid68 - width(7) / 2, ROW_TOP);

  const right = (n: number) => boxes[n].x + boxes[n].width;
  const left = (n: number) => boxes[n].x;
  const top = (n: number) => boxes[n].y;
  const bottom = (n: number) => boxes[n].y + boxes[n].height;
  const cy = (n: number) => boxes[n].cy;
  const cx = (n: number) => boxes[n].cx;

  const paths: Record<string, string> = {};
  // 1 -> 2 and 1 -> 3: an S-curve with horizontal tangents at both ends, finishing with a
  // straight run so the line meets the arrowhead squarely.
  (
    [
      [2, -10],
      [3, 10],
    ] as const
  ).forEach(([target, dy]) => {
    const x0 = right(1);
    const y0 = cy(1) + dy;
    const x1 = left(target) - 1;
    const y1 = cy(target);
    const xe = x1 - 16;
    const mx = (x0 + xe) / 2;
    paths[`1-${target}`] =
      `M ${f(x0)} ${f(y0)} C ${f(mx)} ${f(y0)}, ${f(mx)} ${f(y1)}, ${f(xe)} ${f(y1)} H ${f(x1)}`;
  });
  (
    [
      [2, 4],
      [3, 5],
      [5, 6],
      [6, 8],
      [8, 9],
      [9, 10],
    ] as const
  ).forEach(([a, b]) => {
    paths[`${a}-${b}`] = `M ${f(right(a))} ${f(cy(a))} H ${f(left(b) - 1)}`;
  });
  {
    // 6 (bottom) -> 7 (top): out of 6 horizontally, up into 7's underside with a straight run.
    const x0 = right(6);
    const y0 = cy(6) - 16;
    // In live mode a "(see rankings)" link sits under 7's left end, so the arrow enters 7's
    // underside near its right end instead of at the centre.
    const x1 = live ? right(7) - LIVE_ARROW_INSET : cx(7);
    const y1 = bottom(7) + 1;
    const ye = y1 + 16;
    paths["6-7"] =
      `M ${f(x0)} ${f(y0)} C ${f(x1)} ${f(y0)}, ${f(x1)} ${f((y0 + ye) / 2)}, ${f(x1)} ${f(ye)} V ${f(y1)}`;
  }
  paths["7-8"] =
    `M ${f(right(7))} ${f(cy(7))} H ${f(cx(8))} V ${f(top(8) - 1)}`;
  paths["4-6"] =
    `M ${f(right(4))} ${f(cy(4))} H ${f(cx(6))} V ${f(top(6) - 1)}`;
  paths["4-9"] =
    `M ${f(cx(4))} ${f(top(4))} V 22 H ${f(cx(9))} V ${f(top(9) - 1)}`;

  // 7 -> 9: out of 7's right edge a little above the 7 -> 8 line, then down into 9's top, left of
  // where 4 -> 9 arrives so the two do not cross.
  paths["7-9"] =
    `M ${f(right(7))} ${f(cy(7) - 12)} H ${f(cx(9) - 20)} V ${f(top(9) - 1)}`;

  const edges: EdgeGeometry[] = STEP_EDGES.map((e) => ({
    ...e,
    d: paths[`${e.from}-${e.to}`],
  }));
  const numbers = Array.from({ length: STEP_COUNT }, (_, i) => i + 1);
  const shift = Math.max(...numbers.map(heightOf)) - BOX_HEIGHT;
  return {
    width: total,
    height: STATIC_HEIGHT + shift,
    boxes: numbers.map((n) => boxes[n]),
    edges,
    legend: { hardY: 290 + shift, softY: 316 + shift },
    footnote: { y1: 352 + shift, y2: 370 + shift },
  };
};

/**
 * The one-line summary of where a recruitment is: the first step not yet done, in numerical
 * order, or "All 10 steps done".
 */
export const stepsSummary = (data: RecruitmentStepsData): string => {
  const next = [...data.steps]
    .sort((a, b) => a.number - b.number)
    .find((s) => !s.done);
  return next === undefined
    ? `All ${STEP_COUNT} steps done`
    : `Step ${next.number} of ${STEP_COUNT}: ${stepTitle(data.type, next.number)}`;
};
