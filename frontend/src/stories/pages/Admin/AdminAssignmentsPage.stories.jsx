import React from "react";
import { HttpResponse, http } from "msw";
import AdminAssignmentsPage from "main/pages/Admin/AdminAssignmentsPage";
import assignmentsFixtures from "fixtures/assignmentsFixtures";
import assignmentApplicationsFixtures from "fixtures/assignmentApplicationsFixtures";
import autoAssignFixtures from "fixtures/autoAssignFixtures";
import cancelledApplicationsFixtures from "fixtures/cancelledApplicationsFixtures";
import recruitmentsFixtures from "fixtures/recruitmentsFixtures";
import { apiCurrentUserFixtures } from "fixtures/currentUserFixtures";
import { systemInfoFixtures } from "fixtures/systemInfoFixtures";
import { DEFAULTS_MARKER } from "main/utils/applicationColumns";
import { defaultHiddenAssignmentColumns } from "main/utils/assignmentDetails";

/**
 * The hidden columns' three requests (issues #314 and #574), over a set the handlers keep as the
 * backend would, so the Columns menu and the "hide" links work in the story. `hidden` is what is on
 * file at first: without the marker, the page writes the detail columns hidden (and the marker) the
 * way it does the first time a recruitment's table is opened.
 */
const hiddenColumnHandlers = (hiddenAtFirst) => {
  let hidden = hiddenAtFirst;
  const answer = () => HttpResponse.json(hidden);
  return [
    http.get("/api/admin/hiddencolumns", answer),
    http.put("/api/admin/hiddencolumns/all", ({ request }) => {
      hidden = (new URL(request.url).searchParams.get("columnIds") ?? "")
        .split(",")
        .filter((id) => id !== "");
      return answer();
    }),
    http.put("/api/admin/hiddencolumns", ({ request }) => {
      const params = new URL(request.url).searchParams;
      const columnId = params.get("columnId");
      hidden =
        params.get("hidden") === "true"
          ? [...new Set([...hidden, columnId])]
          : hidden.filter((id) => id !== columnId);
      return answer();
    }),
  ];
};

/**
 * The frozen-column boundary's three requests (issue #525), over a boundary the handlers keep as
 * the backend would, so the story's "freeze" and "unfreeze" links work.
 */
const frozenColumnHandlers = (frozenThrough) => {
  let columnId = frozenThrough;
  const answer = () => HttpResponse.json({ columnId });
  return [
    http.get("/api/admin/frozencolumn", answer),
    http.put("/api/admin/frozencolumn", ({ request }) => {
      columnId = new URL(request.url).searchParams.get("columnId");
      return answer();
    }),
    http.delete("/api/admin/frozencolumn", () => {
      columnId = null;
      return answer();
    }),
  ];
};

/**
 * The requests the page makes; `after` is what any change to a dropdown comes back with, `hidden`
 * the columns hidden, and `frozenThrough` the column the table is frozen through.
 */
const handlers = (page, after, others, hidden = [], frozenThrough = null) => [
  ...hiddenColumnHandlers(hidden),
  ...frozenColumnHandlers(frozenThrough),
  // Issue #574: the applications behind the rows, for the detail columns.
  http.get("/api/admin/applications/all", () =>
    HttpResponse.json(
      page.type === "ULA"
        ? assignmentApplicationsFixtures.ulaApplications
        : assignmentApplicationsFixtures.taApplications,
    ),
  ),
  http.get("/api/currentUser", () =>
    HttpResponse.json(apiCurrentUserFixtures.adminUser),
  ),
  http.get("/api/systemInfo", () =>
    HttpResponse.json(systemInfoFixtures.showingNeither),
  ),
  http.get("/api/admin/recruitments/all", () =>
    HttpResponse.json([
      { ...recruitmentsFixtures.threeRecruitments[0], id: 7 },
      recruitmentsFixtures.threeRecruitments[1],
    ]),
  ),
  http.get("/api/admin/assignments", () => HttpResponse.json(page)),
  http.get("/api/admin/assignments/cancelled", () =>
    HttpResponse.json(cancelledApplicationsFixtures.two),
  ),
  http.put("/api/admin/assignments/tentative", () => HttpResponse.json(after)),
  // Issue #515: Preview answers with the proposals and why the rest was left; Proceed answers
  // with what it made and the page as it then stands; undoing answers with the page as it was.
  http.get("/api/admin/assignments/auto/preview", () =>
    HttpResponse.json(autoAssignFixtures.preview),
  ),
  http.post("/api/admin/assignments/auto/apply", () =>
    HttpResponse.json({ ...autoAssignFixtures.applied, assignments: after }),
  ),
  http.post("/api/admin/assignments/auto/undo", () =>
    HttpResponse.json({ assignments: page, cleared: 2 }),
  ),
  http.post("/api/admin/assignments/heartbeat", () =>
    HttpResponse.json({
      others: others ?? [],
      heartbeatSeconds: 5,
      newest: false,
      arrivedAtMillis: 1000,
    }),
  ),
];

export default {
  title: "pages/Admin/AdminAssignmentsPage",
  component: AdminAssignmentsPage,
  parameters: {
    // The page reads :recruitmentId from the route.
    reactRouter: { initialEntries: ["/admin/recruitments/7/assignments"] },
    msw: {
      // Any change moves Ada from CMPSC 8 to CMPSC 24, so the counts visibly change.
      handlers: handlers(
        assignmentsFixtures.taPage,
        assignmentsFixtures.taPageAfterMove,
      ),
    },
  },
};

const Template = () => <AdminAssignmentsPage />;

/**
 * Issue #415: each lecture column is 100px wide with "To Assign" (not "Left") as the third, smaller
 * count line, and the cell of the lecture each row is pencilled into (Ada's CMPSC 8, Grace's and
 * Alan's CMPSC 16) has a thick black outline. Moving Ada to CMPSC 24 moves her outline.
 *
 * Issue #476: "To Assign" is in the headings' font with its number centred under it, larger, and
 * the headings of CMPSC 8 (1 to assign) and CMPSC 16 (-1, over-assigned) are highlighter yellow;
 * CMPSC 24, with 0 to assign, shows neither the words nor the number and is not yellow, until Ada
 * is moved there.
 */
export const Default = Template.bind({});

export const UlaRecruitment = Template.bind({});
UlaRecruitment.parameters = {
  reactRouter: { initialEntries: ["/admin/recruitments/2/assignments"] },
  msw: {
    handlers: handlers(
      assignmentsFixtures.ulaPage,
      assignmentsFixtures.ulaPage,
    ),
  },
};

/**
 * Issue #488: a TA recruitment whose preview proposes nothing because the top candidates may only
 * be assigned by hand (an MS student, a PhD student in another major). Hover Preview for the TA
 * tooltip; the modal says nothing can be proposed and its Not proposed table gives both reasons.
 */
export const TaManualOnly = Template.bind({});
TaManualOnly.parameters = {
  reactRouter: { initialEntries: ["/admin/recruitments/7/assignments"] },
  msw: {
    handlers: [
      http.get("/api/admin/assignments/auto/preview", () =>
        HttpResponse.json(autoAssignFixtures.previewManualOnly),
      ),
      ...handlers(assignmentsFixtures.taPage, assignmentsFixtures.taPage),
    ],
  },
};

/**
 * Issue #358: the Publish Assignments panel is at the top of this page. Here the assignments are
 * already published, so the line and its link to the published page show instead of the button.
 */
export const Published = Template.bind({});
Published.parameters = {
  reactRouter: { initialEntries: ["/admin/recruitments/7/assignments"] },
  msw: {
    handlers: [
      http.get("/api/admin/recruitments/all", () =>
        HttpResponse.json([
          {
            ...recruitmentsFixtures.threeRecruitments[0],
            id: 7,
            assignmentsPublished: true,
          },
        ]),
      ),
      ...handlers(
        assignmentsFixtures.taPage,
        assignmentsFixtures.taPageAfterMove,
      ),
    ],
  },
};

/**
 * Issue #355: nine lectures, with two sections each of CMPSC 8 and CMPSC 190DD. The lecture
 * headings, the Tentative Assignment dropdown and the Columns menu name them "  5A", "  8   (0100)",
 * " 16", "130A", "190DD (0200)": no CMPSC, the digits aligned, the section only where a course has
 * two. Each lecture column is 100px wide (issue #415), which "190DD (0100)" fits at the heading
 * name's 80% size; the dropdown is as wide as that name.
 */
export const ManyCourses = Template.bind({});
ManyCourses.parameters = {
  msw: {
    handlers: handlers(
      assignmentsFixtures.taPageManyCourses,
      assignmentsFixtures.taPageManyCourses,
    ),
  },
};

/**
 * Issue #315: the progress thermometer under the heading. The default fixture's recruitment has a
 * hiring target of 1 with 3 assigned (over the target, red); here the target is 6, so the bar is
 * half full.
 */
export const HalfAssigned = Template.bind({});
HalfAssigned.parameters = {
  msw: {
    handlers: [
      http.get("/api/admin/recruitments/all", () =>
        HttpResponse.json([
          {
            ...recruitmentsFixtures.threeRecruitments[0],
            id: 7,
            totalHiringTarget: 6,
          },
        ]),
      ),
      ...handlers(
        assignmentsFixtures.taPage,
        assignmentsFixtures.taPageAfterMove,
      ),
    ],
  },
};

/** Issue #315: the recruitment is not known (so no hiring target): the thermometer says so. */
export const NoHiringTarget = Template.bind({});
NoHiringTarget.parameters = {
  msw: {
    handlers: [
      http.get("/api/admin/recruitments/all", () => HttpResponse.json([])),
      ...handlers(
        assignmentsFixtures.taPage,
        assignmentsFixtures.taPageAfterMove,
      ),
    ],
  },
};

export const NoApplicants = Template.bind({});
NoApplicants.parameters = {
  reactRouter: { initialEntries: ["/admin/recruitments/7/assignments"] },
  msw: {
    handlers: handlers(assignmentsFixtures.empty, assignmentsFixtures.empty),
  },
};

/** Another admin has the same page open: the banner names them (the older tab sees no modal). */
export const AnotherAdminHasItOpen = Template.bind({});
AnotherAdminHasItOpen.parameters = {
  msw: {
    handlers: handlers(
      assignmentsFixtures.taPage,
      assignmentsFixtures.taPageAfterMove,
      [
        {
          label: "phtcon@ucsb.edu (Phill Conrad)",
          samePerson: false,
          admin: true,
        },
      ],
    ),
  },
};

/**
 * Issue #385: with developer mode on, the footer has Create Fake Rankings (moved here from the
 * Courses edit page). The handlers for a recruitment whose faculty review has the given status.
 */
const developerModeHandlers = (
  reviewStatus,
  page = assignmentsFixtures.taPage,
) => [
  http.get("/api/systemInfo", () =>
    HttpResponse.json(systemInfoFixtures.developerModeAvailable),
  ),
  http.get("/api/developerMode", () =>
    HttpResponse.json({ available: true, on: true }),
  ),
  http.get("/api/admin/recruitments/all", () =>
    HttpResponse.json([
      { ...recruitmentsFixtures.threeRecruitments[0], id: 7, reviewStatus },
    ]),
  ),
  http.post("/api/admin/developer/fakeRankings", () =>
    HttpResponse.json({ id: 1, status: "running" }),
  ),
  ...handlers(page, assignmentsFixtures.taPageAfterMove),
];

/** Faculty ranking is Open and there are courses: the button is red and opens the modal. */
export const DeveloperMode = Template.bind({});
DeveloperMode.parameters = {
  msw: { handlers: developerModeHandlers("Open") },
};

/**
 * Faculty ranking is not started: the button is a grey outline, disabled, and hovering over it
 * says to open faculty ranking from the recruitment's card first.
 */
export const DeveloperModeRankingNotOpen = Template.bind({});
DeveloperModeRankingNotOpen.parameters = {
  msw: { handlers: developerModeHandlers("NotStarted") },
};

/** Ranking is Open but the recruitment has no course: the tooltip is about the courses instead. */
export const DeveloperModeNoCourses = Template.bind({});
DeveloperModeNoCourses.parameters = {
  msw: { handlers: developerModeHandlers("Open", assignmentsFixtures.empty) },
};

/** Two applicant columns and a lecture hidden: the Columns button counts them, each can be shown again. */
export const SomeColumnsHidden = Template.bind({});
SomeColumnsHidden.parameters = {
  msw: {
    handlers: handlers(
      assignmentsFixtures.taPage,
      assignmentsFixtures.taPageAfterMove,
      [],
      ["major", "classLevel", "course-20"],
    ),
  },
};

/**
 * Issue #525: nine lectures and the columns frozen through Last Name. Scroll the page sideways:
 * First Name and Last Name stay at the left while the other columns pass under them. Last Name's
 * link reads "unfreeze"; clicking it, or "freeze" over another heading, asks the backend, which
 * these handlers stand in for.
 */
export const ColumnsFrozen = Template.bind({});
ColumnsFrozen.parameters = {
  msw: {
    handlers: handlers(
      assignmentsFixtures.taPageManyCourses,
      assignmentsFixtures.taPageManyCourses,
      [],
      [],
      "lastName",
    ),
  },
};

/**
 * Issue #525: the applicant columns between the names and Tentative Assignment are hidden and the
 * table is frozen through Tentative Assignment, so each row's name and dropdown stay in view while
 * the lecture ranks scroll past.
 */
export const FrozenThroughTentativeAssignment = Template.bind({});
FrozenThroughTentativeAssignment.parameters = {
  msw: {
    handlers: handlers(
      assignmentsFixtures.taPageManyCourses,
      assignmentsFixtures.taPageManyCourses,
      [],
      ["email", "major", "classLevel", "yearInProgram", "graduationDate"],
      "tentativeAssignment",
    ),
  },
};

/**
 * Issue #574: the Columns menu offers every other answer on the application, after Graduation
 * Date; they start hidden (the Default story above shows the table as it always was, with "Columns
 * (N hidden)" counting them). Here the defaults are on file and four of them have been shown:
 * Middle Name, Residency Status, First Choice and Anything Else sit between Graduation Date and
 * Tentative Assignment, each with hide and freeze links like the identity columns.
 */
export const SomeDetailColumnsShown = Template.bind({});
SomeDetailColumnsShown.parameters = {
  msw: {
    handlers: handlers(
      assignmentsFixtures.taPage,
      assignmentsFixtures.taPageAfterMove,
      [],
      [
        DEFAULTS_MARKER,
        ...defaultHiddenAssignmentColumns(assignmentsFixtures.taPage).filter(
          (id) =>
            ![
              "middleName",
              "residencyStatus",
              "firstChoiceCourse",
              "comments",
            ].includes(id),
        ),
      ],
    ),
  },
};

/**
 * Issue #574: a ULA recruitment's detail columns, all shown (the defaults are on file with nothing
 * hidden): Changing Major through Training Explanation, the availability of each choice and
 * Interests, which a TA recruitment does not have.
 */
export const UlaDetailColumnsShown = Template.bind({});
UlaDetailColumnsShown.parameters = {
  reactRouter: { initialEntries: ["/admin/recruitments/2/assignments"] },
  msw: {
    handlers: handlers(
      assignmentsFixtures.ulaPage,
      assignmentsFixtures.ulaPage,
      [],
      [DEFAULTS_MARKER],
    ),
  },
};
