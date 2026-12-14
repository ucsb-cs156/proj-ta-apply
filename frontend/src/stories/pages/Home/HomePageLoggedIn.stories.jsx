import React from "react";
import { HttpResponse, http } from "msw";
import MockDate from "mockdate";
import HomePageLoggedIn from "main/pages/Home/HomePageLoggedIn";
import applicationsFixtures from "fixtures/applicationsFixtures";
import draftApplicationsFixtures from "fixtures/draftApplicationsFixtures";
import recruitmentsFixtures, {
  THREE_RECRUITMENTS_NOW,
} from "fixtures/recruitmentsFixtures";
import instructorRecruitmentsFixtures from "fixtures/instructorRecruitmentsFixtures";
import { apiCurrentUserFixtures } from "fixtures/currentUserFixtures";
import { systemInfoFixtures } from "fixtures/systemInfoFixtures";
import { recruitmentStepsHandler } from "../../recruitmentStepsHandlers";

// S26 TA not yet opened; W26 ULA open; W26 TA closed on 2026-02-01. So it is on February 9, 2026,
// the moment these stories run at (issue #599).
const three = recruitmentsFixtures.threeRecruitments;

const handlers = (user, backend = {}) => [
  http.get("/api/currentUser", () => HttpResponse.json(user)),
  http.get("/api/systemInfo", () =>
    HttpResponse.json(systemInfoFixtures.showingNeither),
  ),
  recruitmentStepsHandler,
  http.get("/api/admin/recruitments/all", () => HttpResponse.json(three)),
  http.get("/api/admin/recruitments/applicationCounts", () =>
    HttpResponse.json({ 1: 15, 2: 1, 3: 0 }),
  ),
  http.post("/api/admin/recruitments/post", () => HttpResponse.json({ id: 4 })),
  http.put("/api/admin/recruitments/status", () => HttpResponse.json({})),
  http.put("/api/admin/recruitments/softOffers", () => HttpResponse.json({})),
  http.get("/api/softOfferNotices/current", () => HttpResponse.json([])),
  http.delete("/api/admin/recruitments/delete", () =>
    HttpResponse.json({ message: "deleted" }),
  ),
  http.get("/api/recruitments/applicable", () =>
    HttpResponse.json(backend.recruitments ?? []),
  ),
  http.get("/api/applications/mine", () =>
    HttpResponse.json(backend.applications ?? []),
  ),
  http.get("/api/draftApplications/mine", () =>
    HttpResponse.json(backend.drafts ?? []),
  ),
  // Issue #486: the student's soft offers.
  http.get("/api/softOffers/mine", () =>
    HttpResponse.json(backend.softOffers ?? []),
  ),
  http.post("/api/softOffers/respond", () =>
    HttpResponse.json({ id: 1, decision: "PROCEED" }),
  ),
  http.get("/api/quarters/one", () =>
    HttpResponse.json({ message: "not on file" }, { status: 404 }),
  ),
  http.get("/api/instructor/recruitments", () =>
    HttpResponse.json(backend.instructorRecruitments ?? []),
  ),
  // Issue #582: how many of the instructor's recruitments are hidden; asked when none is listed.
  http.get("/api/instructor/recruitments/hiddenCount", () =>
    HttpResponse.json(backend.hiddenCount ?? 0),
  ),
  // Issue #505: the hiring staff's recruitments.
  http.get("/api/hiringStaff/recruitments", () =>
    HttpResponse.json(backend.hiringStaffRecruitments ?? []),
  ),
  http.put("/api/applications/cancel", () =>
    HttpResponse.json(applicationsFixtures.oneCancelledApplication),
  ),
];

export default {
  title: "pages/Home/HomePageLoggedIn",
  component: HomePageLoggedIn,
  beforeEach() {
    MockDate.set(THREE_RECRUITMENTS_NOW);
  },
};

const Template = () => <HomePageLoggedIn />;

/** Nothing upcoming, open or recently closed. */
export const NothingOpen = Template.bind({});
NothingOpen.parameters = {
  msw: { handlers: handlers(apiCurrentUserFixtures.userOnly) },
};

/** All three parts: an upcoming recruitment, cards to apply to, and (if old enough) past ones. */
export const Student = Template.bind({});
Student.parameters = {
  msw: {
    handlers: handlers(apiCurrentUserFixtures.userOnly, {
      recruitments: three,
    }),
  },
};

/** An application begun and not submitted: Continue editing, with a red warning. */
export const StudentWithADraft = Template.bind({});
StudentWithADraft.parameters = {
  msw: {
    handlers: handlers(apiCurrentUserFixtures.userOnly, {
      recruitments: three,
      drafts: [draftApplicationsFixtures.savedUlaDraft],
    }),
  },
};

/** Applied to both current recruitments: View, View/Comment and Cancel buttons. */
export const StudentWithApplications = Template.bind({});
StudentWithApplications.parameters = {
  msw: {
    handlers: handlers(apiCurrentUserFixtures.userOnly, {
      recruitments: three,
      applications: applicationsFixtures.twoApplications,
    }),
  },
};

/** An admin gets the Admin section with the whole recruitments dashboard, and is a student too. */
export const Admin = Template.bind({});
Admin.parameters = {
  msw: {
    handlers: handlers(apiCurrentUserFixtures.adminUser, {
      recruitments: three,
    }),
  },
};

/** An instructor with no catalog name yet, or no courses in any recruitment. */
export const Instructor = Template.bind({});
Instructor.parameters = {
  msw: { handlers: handlers(apiCurrentUserFixtures.instructorUser) },
};

/** Issue #582: every recruitment with a course of the instructor's is hidden by the admin. */
export const InstructorAllHidden = Template.bind({});
InstructorAllHidden.parameters = {
  msw: {
    handlers: handlers(apiCurrentUserFixtures.instructorUser, {
      hiddenCount: 2,
    }),
  },
};

/** An instructor whose courses are in two recruitments: a card each, with nested accordions. */
export const InstructorWithCourses = Template.bind({});
InstructorWithCourses.parameters = {
  msw: {
    handlers: handlers(apiCurrentUserFixtures.instructorUser, {
      recruitments: three,
      instructorRecruitments: instructorRecruitmentsFixtures.twoRecruitments,
    }),
  },
};

/** Issue #505: the Hiring Staff section, a card per released ULA recruitment, then Student. */
export const HiringStaff = Template.bind({});
HiringStaff.parameters = {
  msw: {
    handlers: handlers(apiCurrentUserFixtures.hiringStaffUser, {
      hiringStaffRecruitments: [recruitmentsFixtures.releasedUla],
    }),
  },
};

/** Hiring staff before any ULA recruitment has released soft offers. */
export const HiringStaffNothingReleased = Template.bind({});
HiringStaffNothingReleased.parameters = {
  msw: { handlers: handlers(apiCurrentUserFixtures.hiringStaffUser) },
};
