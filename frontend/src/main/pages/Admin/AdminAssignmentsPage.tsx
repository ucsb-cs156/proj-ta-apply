import { useState } from "react";
import { Button, OverlayTrigger, Tooltip } from "react-bootstrap";
import { useNavigate, useParams } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import BasicLayout from "main/layouts/BasicLayout/BasicLayout";
import { useBackend, useBackendMutation } from "main/utils/useBackend";
import type { Recruitment } from "main/components/Recruitments/RecruitmentTable";
import AssignmentsTable from "main/components/Assignments/AssignmentsTable";
import PublishAssignmentsPanel from "main/components/Recruitments/PublishAssignmentsPanel";
import FakeRankingsModal from "main/components/Recruitments/FakeRankingsModal";
import ProposeAssignmentsModal from "main/components/Assignments/ProposeAssignmentsModal";
import {
  PREVIEW_LABEL,
  PROPOSE_LABEL,
  proposeTooltip,
} from "main/utils/autoAssign";
import { copyToClipboard, emailsCopiedText } from "main/utils/clipboard";
import {
  COPY_UNASSIGNED_LABEL,
  COPY_UNASSIGNED_TOOLTIP,
  EVERY_ASSIGNED_TOOLTIP,
  unassignedEmails,
} from "main/utils/unassignedEmails";
import {
  NO_APPLICANTS_NOTE,
  canCreateFakeRankings,
  fakeRankingsBlockers,
} from "main/utils/fakeRankings";
import { DeveloperFooterControls } from "main/utils/developerModeFooter";
import CancelledApplicationsTable, {
  type CancelledApplication,
} from "main/components/Applications/CancelledApplicationsTable";
import ColumnVisibilityControl from "main/components/Common/ColumnVisibilityControl";
import type { Application } from "main/components/Applications/ApplicationTable";
import {
  ASSIGNMENTS_TABLE_KEY,
  assignmentColumnChoices,
  assignmentFreezeChoices,
  courseColumnStatus,
} from "main/utils/assignmentColumns";
import { defaultHiddenAssignmentColumns } from "main/utils/assignmentDetails";
import { useHiddenColumns } from "main/utils/useHiddenColumns";
import { useFrozenColumn } from "main/utils/useFrozenColumn";
import InterestLegend from "main/components/Common/InterestLegend";
import ProgressThermometer from "main/components/Common/ProgressThermometer";
import { totalAssigned, type Assignments } from "main/utils/assignments";
import { yyyyqToQyy } from "main/utils/quarterUtilities";
import { apiErrorMessage, shouldToastBackendError } from "main/utils/apiError";
import { isConflict } from "main/utils/useDraftSaving";
import {
  MultipleTabsBanner,
  MultipleTabsModal,
  useClientActivity,
} from "main/concurrency";

// Stryker disable all : the page before the first answer; nothing reads its fields
const emptyAssignments: Assignments = {
  recruitmentId: 0,
  type: "TA",
  identityHeaders: [],
  courses: [],
  rows: [],
  version: 0,
};
// Stryker restore all

/**
 * The admin Assignments page (issue #179): /admin/recruitments/:recruitmentId/assignments. Faculty
 * rankings side by side with the admin's tentative assignment of each applicant to a lecture.
 */
export default function AdminAssignmentsPage(): React.JSX.Element {
  const { recruitmentId } = useParams();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  // Issues #280 and #284: the whole page for one recruitment is one thing to edit, so a second tab
  // or window on it (or a second admin) gets the warning, and the newest of them is asked what to do.
  const activity = useClientActivity({
    heartbeatUrl: `/api/admin/assignments/heartbeat?recruitmentId=${recruitmentId}`,
    leaveUrl: `/api/admin/assignments/leave?recruitmentId=${recruitmentId}`,
  });

  const { data: recruitments } = useBackend<Recruitment[]>(
    // Stryker disable next-line all : the query key is only a cache name
    ["/api/admin/recruitments/all"],
    { url: "/api/admin/recruitments/all" },
    // Stryker disable next-line all : don't test default value of empty list
    [],
  );
  // Stryker disable next-line all : useBackend always hands back the initial data
  const recruitment = (recruitments ?? []).find(
    (r) => String(r.id) === recruitmentId,
  );

  // Stryker disable next-line all : the query key is only a cache name, read and written here alone
  const queryKey = ["/api/admin/assignments", recruitmentId];
  const { data: assignments, isFetchedAfterMount: pageFetched } =
    useBackend<Assignments>(
      queryKey,
      { url: "/api/admin/assignments", params: { recruitmentId } },
      emptyAssignments,
    );
  const page = assignments ?? emptyAssignments;

  // Issue #574: the applications behind the rows, for the detail columns (every other answer on
  // the application), which are hidden until the admin shows one. Read once, apart from the page,
  // so that a move, which answers with the whole page, does not carry every application again.
  const { data: applications } = useBackend<Application[]>(
    // Stryker disable next-line all : the query key is only a cache name
    ["/api/admin/applications/all", recruitmentId],
    { url: "/api/admin/applications/all", params: { recruitmentId } },
    // Stryker disable next-line all : don't test default value of empty list
    [],
  );

  // Issue #199: who withdrew, so an admin missing an applicant can see why.
  const { data: cancelled } = useBackend<CancelledApplication[]>(
    // Stryker disable next-line all : the query key is only a cache name
    ["/api/admin/assignments/cancelled", recruitmentId],
    { url: "/api/admin/assignments/cancelled", params: { recruitmentId } },
    // Stryker disable next-line all : don't test default value of empty list
    [],
  );

  // Issue #314: which columns the admin has hidden on this recruitment's table, kept on the
  // backend so they stay hidden across visits and browsers, as on the Courses page. The detail
  // columns start hidden (issue #574): once the page is known, so that its type and identity
  // columns say which they are, they are put on file the first time the table is opened.
  const { hiddenColumns, toggleColumn } = useHiddenColumns(
    ASSIGNMENTS_TABLE_KEY,
    recruitmentId,
    pageFetched ? defaultHiddenAssignmentColumns(page) : undefined,
  );

  // Issue #525: how far the admin has frozen this recruitment's table from the left, kept on the
  // backend like the hidden columns; nothing is frozen until an admin clicks a "freeze" link.
  const { frozenThrough, freezeThrough } = useFrozenColumn(
    ASSIGNMENTS_TABLE_KEY,
    recruitmentId,
  );

  // Every answer about the assignments is the whole page with the new counts, so it goes straight
  // into the cache and nothing has to be re-read.
  const showAssignments = (updated: Assignments) =>
    queryClient.setQueryData(queryKey, updated);
  // A failed save, move, apply or undo: a 409 carries the page as it now stands, which replaces
  // the stale one; anything else is reported.
  const reportFailure = (error: unknown) => {
    if (isConflict(error)) {
      const refreshed = (
        error as {
          response: { data: { assignments?: Assignments } | null };
        }
      ).response.data?.assignments;
      if (refreshed) {
        // The click is not replayed: after the refresh it may no longer be the right move.
        showAssignments(refreshed);
        toast(apiErrorMessage(error));
        return;
      }
    }
    if (shouldToastBackendError(error)) {
      toast(`${error}`);
    } else {
      console.error("Backend request failed", error);
    }
  };
  const assignMutation = useBackendMutation<
    { applicationId: number; recruitmentCourseId: number | null },
    Assignments
  >(
    ({ applicationId, recruitmentCourseId }) => ({
      url: "/api/admin/assignments/tentative",
      method: "PUT",
      // The version this page last saw: the server refuses the move if it has changed since.
      params:
        recruitmentCourseId === null
          ? { applicationId, version: page.version }
          : { applicationId, recruitmentCourseId, version: page.version },
      headers: activity.headers,
    }),
    { onSuccess: showAssignments, onError: reportFailure },
  );

  // Issue #515: the proposals, from their own modal (the preview, then what was made).
  const [showPropose, setShowPropose] = useState(false);

  // Issue #385: Developer Mode's Create Fake Rankings lives in this page's footer slot (it used to
  // be on the Courses edit page), red like the other developer buttons while it can be used. The
  // backend refuses the job unless the faculty review is Open, and a recruitment with no course on
  // offer has nothing to rank; while either holds the button is a neutral outline whose tooltip
  // says what must happen first.
  const [showFakeRankings, setShowFakeRankings] = useState(false);
  const courseCount = page.courses.filter((c) => !c.historical).length;
  const fakeRankingsEnabled = canCreateFakeRankings(
    recruitment?.reviewStatus,
    courseCount,
  );
  const developerButtons = fakeRankingsEnabled ? (
    <Button
      variant="danger"
      size="sm"
      onClick={() => setShowFakeRankings(true)}
      data-testid="AdminAssignmentsPage-fake-rankings"
    >
      Create Fake Rankings
    </Button>
  ) : (
    <OverlayTrigger
      placement="top"
      overlay={
        <Tooltip id="AdminAssignmentsPage-fake-rankings-tooltip">
          {fakeRankingsBlockers(recruitment?.reviewStatus, courseCount).join(
            " ",
          )}
        </Tooltip>
      }
    >
      {/* A disabled button gets no mouse events, so the wrapper carries the tooltip; pe-none
          (Bootstrap's pointer-events: none) lets the hover reach the wrapper. */}
      <span
        className="d-inline-block"
        tabIndex={0}
        data-testid="AdminAssignmentsPage-fake-rankings-wrapper"
      >
        <Button
          variant="outline-secondary"
          size="sm"
          disabled
          className="pe-none"
          data-testid="AdminAssignmentsPage-fake-rankings"
        >
          Create Fake Rankings
        </Button>
      </span>
    </OverlayTrigger>
  );

  const columnChoices = assignmentColumnChoices(page);
  const positions = `${page.type}s`;
  const assigned = totalAssigned(page);
  // Issue #497: the applicants with no tentative assignment, for the copy button.
  const unassigned = unassignedEmails(page.rows);
  return (
    <BasicLayout>
      <DeveloperFooterControls controls={developerButtons} />
      <div className="pt-2">
        <h1>
          Assignments
          {recruitment &&
            `: ${recruitment.type} positions, ${yyyyqToQyy(recruitment.quarter)}`}
        </h1>
        {/* Issue #315: how far the assignments have got towards the recruitment's hiring target
            (totalHiringTarget, entered on the Budget page), from the counts the table shows. */}
        <ProgressThermometer
          numerator={assigned}
          denominator={recruitment?.totalHiringTarget}
          label="Assignments made"
          noTargetText="no hiring target set yet"
          testIdPrefix="AdminAssignmentsPage-progress"
        />
        {/* Issue #358: publishing is done where the assignments are made (the panel used to be at
            the bottom of the Courses edit page): the button until published, then the line. */}
        {recruitment && (
          <PublishAssignmentsPanel
            recruitment={recruitment}
            testIdPrefix="AdminAssignmentsPage-publish"
          />
        )}
        <MultipleTabsBanner
          others={activity.others}
          noun="assignments page"
          audience="admin"
          newest={activity.newest}
          testId="AdminAssignmentsPage-multiple-tabs"
        />
        {/* Only the newest tab is asked; the older ones keep the banner alone. */}
        <MultipleTabsModal
          others={activity.others}
          newest={activity.newest}
          arrivedAt={activity.arrivedAt}
          noun="assignments page"
          audience="admin"
          onLeave={() => {
            activity.leave();
            navigate("/");
          }}
          testId="AdminAssignmentsPage-multiple-tabs-modal"
        />
        {/* Issue #355: the wording is the issue's. */}
        <div data-testid="AdminAssignmentsPage-intro">
          <p data-testid="AdminAssignmentsPage-intro-purpose">
            On this page, the admin can assign TAs/ULA applicants to specific
            courses.
          </p>
          <p data-testid="AdminAssignmentsPage-intro-tentative">
            These assignments are not visible to faculty or applicants until
            released by the admin, so all assignments are tentative at this
            stage.
          </p>
        </div>
        <p data-testid="AdminAssignmentsPage-count">
          {page.rows.length} applicant{page.rows.length === 1 ? "" : "s"},{" "}
          {page.courses.length} lecture{page.courses.length === 1 ? "" : "s"},{" "}
          {page.courses.reduce((sum, course) => sum + course.allocation, 0)}{" "}
          {positions} allocated, {assigned} assigned so far.
        </p>
        <InterestLegend testIdPrefix="AdminAssignmentsPage-legend" />
        {/* Issue #515: the proposals (the no-conflict rule of #481) are shown first, in the modal,
            and the admin chooses which to make. The tooltip says the rule in a breath, built from
            the conditions per recruitment type (the TA one adds the PhD rule, issue #488). */}
        <div
          className="mb-2 d-flex align-items-center gap-2"
          data-testid="AdminAssignmentsPage-propose"
        >
          <span data-testid="AdminAssignmentsPage-propose-label">
            {PROPOSE_LABEL}
          </span>
          <OverlayTrigger
            placement="top"
            overlay={
              <Tooltip
                id="AdminAssignmentsPage-propose-tooltip"
                data-testid="AdminAssignmentsPage-propose-tooltip"
              >
                {proposeTooltip(page.type)}
              </Tooltip>
            }
          >
            <Button
              variant="outline-primary"
              size="sm"
              onClick={() => setShowPropose(true)}
              data-testid="AdminAssignmentsPage-propose-preview"
            >
              {PREVIEW_LABEL}
            </Button>
          </OverlayTrigger>
        </div>
        <div className="mb-2 d-flex align-items-center gap-2">
          <ColumnVisibilityControl
            choices={columnChoices}
            hidden={hiddenColumns}
            onToggle={toggleColumn}
            courseColumns={courseColumnStatus(page)}
            testIdPrefix="AdminAssignmentsPage-columns"
          />
          {/* Issue #475: the table as a file, from the backend like the other CSV downloads; the
              whole table, whatever columns are hidden here. */}
          <a
            className="btn btn-outline-primary btn-sm"
            href={`/api/admin/assignments/csv?recruitmentId=${recruitmentId}`}
            download={`assignments-${recruitmentId}.csv`}
            data-testid="AdminAssignmentsPage-csv"
          >
            Download CSV
          </a>
          {/* Issue #497: the emails of the applicants still without an assignment, each once, the
              way the Instructor Feedback page copies the instructors still to answer. A disabled
              button gets no hover events, so the tooltip hangs on a span around it and says why. */}
          <OverlayTrigger
            placement="top"
            overlay={
              <Tooltip
                id="AdminAssignmentsPage-copy-unassigned-tooltip"
                data-testid="AdminAssignmentsPage-copy-unassigned-tooltip"
              >
                {unassigned.length === 0
                  ? EVERY_ASSIGNED_TOOLTIP
                  : COPY_UNASSIGNED_TOOLTIP}
              </Tooltip>
            }
          >
            <span
              className="d-inline-block"
              tabIndex={0}
              data-testid="AdminAssignmentsPage-copy-unassigned-wrapper"
            >
              <Button
                variant="outline-primary"
                size="sm"
                disabled={unassigned.length === 0}
                onClick={() =>
                  copyToClipboard(
                    unassigned.join("\n"),
                    emailsCopiedText(unassigned.length),
                  )
                }
                data-testid="AdminAssignmentsPage-copy-unassigned"
              >
                {COPY_UNASSIGNED_LABEL}
              </Button>
            </span>
          </OverlayTrigger>
        </div>
        <AssignmentsTable
          data={page}
          // Stryker disable next-line all : useBackend always hands back the initial data
          applications={applications ?? []}
          hiddenColumns={hiddenColumns}
          hideLinks={{
            choices: columnChoices,
            onHide: (columnId) => toggleColumn(columnId, true),
          }}
          freezeLinks={{
            choices: assignmentFreezeChoices(page),
            frozenThrough,
            onFreeze: freezeThrough,
          }}
          onAssign={(applicationId, recruitmentCourseId) =>
            assignMutation.mutate({ applicationId, recruitmentCourseId })
          }
          testIdPrefix="AdminAssignmentsPage-table"
        />
        <CancelledApplicationsTable
          // Stryker disable next-line all : useBackend always hands back the initial data
          cancelled={cancelled ?? []}
          audience="admin"
          testIdPrefix="AdminAssignmentsPage-cancelled"
        />
        {showPropose && (
          <ProposeAssignmentsModal
            recruitmentId={recruitmentId as string}
            page={page}
            recruitment={recruitment}
            headers={activity.headers}
            onUpdated={showAssignments}
            onError={reportFailure}
            onHide={() => setShowPropose(false)}
            testIdPrefix="AdminAssignmentsPage-propose-modal"
          />
        )}
        {showFakeRankings && (
          <FakeRankingsModal
            recruitmentId={recruitmentId as string}
            // The job ranks the recruitment's applicants: with none it would do nothing.
            note={page.rows.length === 0 ? NO_APPLICANTS_NOTE : undefined}
            onHide={() => setShowFakeRankings(false)}
            testIdPrefix="AdminAssignmentsPage-fake-rankings-modal"
          />
        )}
      </div>
    </BasicLayout>
  );
}
