import BasicLayout from "main/layouts/BasicLayout/BasicLayout";
import { useCurrentUser, hasRole } from "main/utils/currentUser";
import type { Application } from "main/components/Applications/ApplicationTable";
import RecruitmentsDashboard from "main/components/Recruitments/RecruitmentsDashboard";
import type { StudentRecruitment } from "main/components/Recruitments/RecruitmentTable";
import StudentDashboard from "main/components/Student/StudentDashboard";
import InstructorRecruitmentCards, {
  type InstructorRecruitment,
} from "main/components/Instructor/InstructorRecruitmentCards";
import {
  INSTRUCTOR_HIDDEN_COUNT_URL,
  INSTRUCTOR_RECRUITMENTS_UNAVAILABLE,
} from "main/utils/instructorQuarters";
import { useRefreshingBackend } from "main/utils/useRefreshingBackend";
import type { DraftApplication } from "main/utils/draftApplications";
import { SOFT_OFFERS_MINE_URL, type SoftOffer } from "main/utils/softOffers";
import {
  RESULTS_MINE_URL,
  type ApplicantResult,
} from "main/utils/applicantResults";
import HiringStaffDashboard from "main/components/HiringStaff/HiringStaffDashboard";
import type { Recruitment } from "main/components/Recruitments/RecruitmentTable";
import {
  HIRING_STAFF_RECRUITMENTS_URL,
  HIRING_STAFF_ROLE,
} from "main/utils/hiringStaff";

/**
 * The home page, in a section per role (issue #107): Admin (the recruitments, whole, as issue #141
 * asks: the former Admin > Recruitments page, with its create button and cards) for an admin,
 * Instructor for an instructor, Hiring Staff (issue #505: the ULA recruitments with soft offers
 * released, each with its Soft Offer Results button) for hiring staff, and Student for everyone,
 * since any signed-in user may apply. No
 * page title or greeting (issue #118): the navbar already says where you are and who you are.
 */
export default function HomePageLoggedIn(): React.JSX.Element {
  const currentUser = useCurrentUser();

  const isAdmin = hasRole(currentUser, "ROLE_ADMIN");
  const isInstructor = hasRole(currentUser, "ROLE_INSTRUCTOR");
  const isHiringStaff = hasRole(currentUser, HIRING_STAFF_ROLE);

  // The instructor's recruitments are looked up by email (issue #127); only an instructor asks.
  // Stryker disable next-line all : a logged-out user is never an instructor, so the fallback is dead
  const email = currentUser.loggedIn ? currentUser.root.user.email : "";
  const { data: instructorRecruitments, isFetched: instructorListKnown } =
    useRefreshingBackend<InstructorRecruitment[]>(
      ["/api/instructor/recruitments", email],
      {
        method: "GET",
        url: "/api/instructor/recruitments",
        params: { email },
      },
      // Stryker disable next-line all : don't test default value of empty list
      [],
      false,
      // Stryker disable next-line all : the guard only avoids a request the backend would refuse
      { enabled: isInstructor },
    );

  // Issue #582: a recruitment the admin has hidden is not in the list, so a quarter with nothing
  // else in it has no card. When the list has come back empty, the page asks whether that is
  // because the instructor's recruitments are hidden. If so it must not say that no recruitment
  // includes a course they teach: they know they teach one. Until both answers are in, it says
  // nothing.
  // Stryker disable next-line ArrayDeclaration : the query's initial data is an empty list, never undefined
  const instructorList = instructorRecruitments ?? [];
  const nothingToList = instructorListKnown && instructorList.length === 0;
  const { data: hiddenCount, isFetched: hiddenCountKnown } =
    useRefreshingBackend<number>(
      // The list's key and then some, so whatever refreshes the list refreshes this too.
      [
        "/api/instructor/recruitments",
        email,
        // Stryker disable next-line StringLiteral : any third part tells this key from the list's
        "hiddenCount",
      ],
      { method: "GET", url: INSTRUCTOR_HIDDEN_COUNT_URL, params: { email } },
      0,
      false,
      { enabled: isInstructor && nothingToList },
    );

  // Issue #505: the ULA recruitments with soft offers released, for the Hiring Staff section.
  const { data: hiringStaffRecruitments } = useRefreshingBackend<Recruitment[]>(
    // Stryker disable next-line all : the cache key is not observable from here
    [HIRING_STAFF_RECRUITMENTS_URL],
    // Stryker disable next-line all : axios sends a GET whatever the method says
    { method: "GET", url: HIRING_STAFF_RECRUITMENTS_URL },
    // Stryker disable next-line all : don't test default value of empty list
    [],
    // Stryker disable next-line all : whether a failure toasts is not tested for each request
    false,
    // Stryker disable next-line all : the guard only avoids a request the backend would refuse
    { enabled: isHiringStaff },
  );

  // Everyone signed in is a student as far as applying goes; nothing is asked until the user has
  // loaded, so that a page shown to nobody asks the backend for nothing.
  // Stryker disable next-line all : the guard only avoids pointless requests
  const options = { enabled: currentUser.loggedIn };
  const { data: recruitments } = useRefreshingBackend<StudentRecruitment[]>(
    ["/api/recruitments/applicable"],
    { method: "GET", url: "/api/recruitments/applicable" },
    // Stryker disable next-line all : don't test default value of empty list
    [],
    false,
    options,
  );
  const { data: applications } = useRefreshingBackend<Application[]>(
    ["/api/applications/mine"],
    { method: "GET", url: "/api/applications/mine" },
    // Stryker disable next-line all : don't test default value of empty list
    [],
    false,
    options,
  );

  // Applications begun and not yet submitted (issue #270), so a card can offer to continue one.
  const { data: drafts } = useRefreshingBackend<DraftApplication[]>(
    // Stryker disable next-line all : the cache key is not observable from here
    ["/api/draftApplications/mine"],
    // Stryker disable next-line all : axios sends a GET whatever the method says
    { method: "GET", url: "/api/draftApplications/mine" },
    // Stryker disable next-line all : don't test default value of empty list
    [],
    // Stryker disable next-line all : whether a failure toasts is not tested for each request
    false,
    options,
  );

  // Issue #486: the student's open soft offers, shown on their recruitment's card.
  const { data: softOffers } = useRefreshingBackend<SoftOffer[]>(
    // Stryker disable next-line all : the cache key is not observable from here
    [SOFT_OFFERS_MINE_URL],
    // Stryker disable next-line all : axios sends a GET whatever the method says
    { method: "GET", url: SOFT_OFFERS_MINE_URL },
    // Stryker disable next-line all : don't test default value of empty list
    [],
    // Stryker disable next-line all : whether a failure toasts is not tested for each request
    false,
    options,
  );

  // Issue #609: the student's released results, shown on their recruitment's card.
  const { data: results } = useRefreshingBackend<ApplicantResult[]>(
    // Stryker disable next-line all : the cache key is not observable from here
    [RESULTS_MINE_URL],
    // Stryker disable next-line all : axios sends a GET whatever the method says
    { method: "GET", url: RESULTS_MINE_URL },
    // Stryker disable next-line all : don't test default value of empty list
    [],
    // Stryker disable next-line all : whether a failure toasts is not tested for each request
    false,
    options,
  );

  // The Student heading only earns its place when there is another section to tell it from
  // (issue #118); a plain student's page is the student section and nothing else.
  const otherSections = isAdmin || isInstructor || isHiringStaff;

  return (
    <BasicLayout>
      <div className="pt-2">
        {isAdmin && (
          <section className="mb-4" data-testid="HomePageLoggedIn-admin">
            <h2>Admin</h2>
            <RecruitmentsDashboard testIdPrefix="HomePageLoggedIn-admin" />
          </section>
        )}

        {isInstructor && (
          <section className="mb-4" data-testid="HomePageLoggedIn-instructor">
            <h2>Instructor</h2>
            <h3 className="h5 mt-3">Recruitments for Courses You Teach</h3>
            {instructorList.length > 0 && (
              <InstructorRecruitmentCards
                recruitments={instructorList}
                testIdPrefix="HomePageLoggedIn-instructor-recruitments"
              />
            )}
            {nothingToList &&
              hiddenCountKnown &&
              ((hiddenCount ?? 0) > 0 ? (
                <p data-testid="HomePageLoggedIn-instructor-unavailable">
                  {INSTRUCTOR_RECRUITMENTS_UNAVAILABLE}
                </p>
              ) : (
                <p data-testid="HomePageLoggedIn-instructor-none">
                  No recruitment includes a course you are listed as teaching.
                  Courses are matched by the catalog name an admin has assigned
                  to you.
                </p>
              ))}
          </section>
        )}

        {isHiringStaff && (
          <section className="mb-4" data-testid="HomePageLoggedIn-hiring-staff">
            <h2>Hiring Staff</h2>
            <HiringStaffDashboard
              // Stryker disable next-line all : don't test default value of empty list
              recruitments={hiringStaffRecruitments ?? []}
              testIdPrefix="HomePageLoggedIn-hiring-staff-recruitments"
            />
          </section>
        )}

        <section data-testid="HomePageLoggedIn-student">
          {otherSections && <h2>Student</h2>}
          <StudentDashboard
            recruitments={recruitments ?? []}
            applications={applications ?? []}
            // Stryker disable next-line all : don't test default value of empty list
            drafts={drafts ?? []}
            // Stryker disable next-line all : don't test default value of empty list
            softOffers={softOffers ?? []}
            // Stryker disable next-line all : don't test default value of empty list
            results={results ?? []}
            testIdPrefix="HomePageLoggedIn-dashboard"
          />
        </section>
      </div>
    </BasicLayout>
  );
}
