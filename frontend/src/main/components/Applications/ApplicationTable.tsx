import OurTable from "main/components/Common/OurTable";
import { Button, OverlayTrigger, Tooltip } from "react-bootstrap";
import { Link } from "react-router";
import { yyyyqToQyy } from "main/utils/quarterUtilities";
import {
  closedExplanation,
  isEditable,
  phaseOf,
} from "main/utils/applicationAccess";
import type { Recruitment } from "main/components/Recruitments/RecruitmentTable";
import type { Cell } from "@tanstack/react-table";
import type { PriorCourse } from "main/utils/priorCoursework";

export type ApplicationOrigin = "APPLICANT" | "ADMIN_TEST" | "DEVELOPER_MODE";

export type Application = {
  id: number;
  /**
   * How many times the application has been saved. A save carries the one the form last saw, and
   * is refused if the application has been saved since (issue #302).
   */
  version?: number;
  recruitmentId: number;
  /**
   * 1, or higher for an application started after cancelling an earlier one to the same
   * recruitment (issue #318).
   */
  attemptNumber?: number;
  email: string;
  status: "PENDING" | "HIRED" | "NOT_HIRED" | "CANCELLED";
  postApplicationComments: string | null;
  /**
   * Where it came from: an applicant, an admin previewing the form (TestApplicationPage), or Developer
   * Mode's generator (issue #219).
   */
  origin: ApplicationOrigin;
  /**
   * Whether an admin has hidden the application (issue #440): listed apart on the admin's
   * Applications page, and left out of the rankings and the course assignments. Only an admin is
   * ever told; an applicant's own copy never says so.
   */
  hidden?: boolean;
  firstName: string | null;
  middleName: string | null;
  lastName: string | null;
  major: string | null;
  gpaMajor: number | null;
  gpaOverall: number | null;
  /** Issue #292: the applicant has no GPAs yet, and the tables say "First quarter" instead. */
  firstQuarter: boolean;
  yearInProgram: string | null;
  graduationDate: string | null;
  /** The courses listed as relevant background, with their ids. */
  priorCoursework: PriorCourse[];
  /** Topic name to self-rated proficiency (1..5 TA, 1..3 ULA); only rated topics appear. */
  topicProficiencies: Record<string, number> | null;
  /** ULA only: interest area to level 1..5; only answered areas appear. Empty for a TA. */
  interests: Record<string, number> | null;
  prevExperience: string | null;
  comments: string | null;
  firstChoiceCourse: string | null;
  secondChoiceCourse: string | null;
  availableForLecturesFirstChoice: boolean;
  availableForLecturesSecondChoice: boolean;
  availableForDiscussionFirstChoice: boolean;
  availableForDiscussionSecondChoice: boolean;
  availabilityCommentsFirstChoice: string | null;
  availabilityCommentsSecondChoice: string | null;
  /** Course id to ENTHUSIASTIC or WOULD_CONSIDER; a course not listed is not of interest. */
  courseInterests: Record<string, string>;
  residencyStatus: string | null;
  languageExam: string | null;
  languageExamDatePassed: string | null;
  classLevel: string | null;
  videoLink: string | null;
  previousServiceAsUla: number | null;
  /** ULA only (issue #72); all null on a TA application. */
  permNumber: string | null;
  bsMsStudent: boolean | null;
  studentStatusNextQuarter: string | null;
  wantsTaEligibility: boolean | null;
  otherCampusJob: string | null;
  priorUcsbEmployment: boolean | null;
  employeeId: string | null;
  i9Appointment: boolean | null;
  trainingCommitment: string | null;
  trainingCommitmentExplanation: string | null;
  changingMajor: boolean | null;
  /** When the application was first submitted, as an ISO date-time; null for rows older than it. */
  submittedAt: string | null;
  /** An admin's free-text notes; null until an admin writes some. */
  adminComments: string | null;
  /** The notice version the applicant agreed to; null for applications older than any notice. */
  noticeVersionId: number | null;
  /** Why and when the applicant cancelled (issue #107); both null unless the status is CANCELLED. */
  cancellationReason: string | null;
  cancelledAt: string | null;
};

type ApplicationTableProps = {
  applications: Application[];
  /** Every recruitment the user could have applied to, so each row can name its quarter. */
  recruitments: Recruitment[];
  /**
   * Whether to show the Origin column. Only an admin's own list can hold a test application, so an
   * ordinary applicant is not shown the column (issue #98).
   */
  showTestColumn?: boolean;
  testIdPrefix?: string;
};

export default function ApplicationTable({
  applications,
  recruitments,
  showTestColumn = false,
  testIdPrefix = "ApplicationTable",
}: ApplicationTableProps): React.JSX.Element {
  const byId = new Map(
    (Array.isArray(recruitments) ? recruitments : []).map((r) => [r.id, r]),
  );

  const shrinkToContent = {
    style: { width: "1%", whiteSpace: "nowrap" as const },
  };

  const columns = [
    {
      header: "Quarter",
      id: "quarter",
      accessorFn: (application: Application) =>
        byId.get(application.recruitmentId)?.quarter ?? "",
      meta: shrinkToContent,
      cell: ({ cell }: { cell: Cell<Application, unknown> }) => {
        const quarter = byId.get(cell.row.original.recruitmentId)?.quarter;
        return quarter ? yyyyqToQyy(quarter) : "";
      },
    },
    {
      header: "Type",
      id: "type",
      accessorFn: (application: Application) =>
        byId.get(application.recruitmentId)?.type ?? "",
      meta: shrinkToContent,
    },
    { header: "Status", accessorKey: "status", meta: shrinkToContent },
    ...(showTestColumn
      ? [
          {
            header: "Origin",
            accessorKey: "origin",
            meta: shrinkToContent,
          },
        ]
      : []),
    {
      header: "First Choice",
      accessorKey: "firstChoiceCourse",
      meta: shrinkToContent,
      cell: ({ cell }: { cell: Cell<Application, unknown> }) => (
        <span style={{ whiteSpace: "pre", fontFamily: "monospace" }}>
          {cell.row.original.firstChoiceCourse}
        </span>
      ),
    },
    {
      header: "Second Choice",
      accessorKey: "secondChoiceCourse",
      meta: { style: { width: "100%" } },
      cell: ({ cell }: { cell: Cell<Application, unknown> }) => (
        <span style={{ whiteSpace: "pre", fontFamily: "monospace" }}>
          {cell.row.original.secondChoiceCourse}
        </span>
      ),
    },
    {
      header: <span className="visually-hidden">Action</span>,
      id: "action",
      meta: shrinkToContent,
      cell: ({ cell }: { cell: Cell<Application, unknown> }) => {
        const application = cell.row.original;
        const recruitment = byId.get(application.recruitmentId);
        const to = `/applications/${application.id}`;
        const cellId = `${testIdPrefix}-cell-row-${cell.row.index}-col-action`;
        // Edit for as long as applications are open (issue #98); once they are closed the button
        // stays, disabled, and says when they closed, with a View link beside it.
        if (isEditable(phaseOf(recruitment))) {
          return (
            <Link
              to={to}
              className="btn btn-primary btn-sm"
              data-testid={`${cellId}-edit`}
            >
              Edit
            </Link>
          );
        }
        return (
          <>
            <OverlayTrigger
              placement="top"
              overlay={
                <Tooltip id={`${cellId}-tooltip`}>
                  {closedExplanation(recruitment)}
                </Tooltip>
              }
            >
              {/* A disabled button gets no mouse events, so the wrapper carries the tooltip. */}
              <span
                className="d-inline-block me-2"
                tabIndex={0}
                data-testid={`${cellId}-edit-wrapper`}
              >
                <Button
                  size="sm"
                  disabled
                  style={{ pointerEvents: "none" }}
                  data-testid={`${cellId}-edit`}
                >
                  Edit
                </Button>
              </span>
            </OverlayTrigger>
            <Link to={to} data-testid={`${cellId}-view`}>
              View
            </Link>
          </>
        );
      },
    },
  ];

  return (
    <OurTable
      data={Array.isArray(applications) ? applications : []}
      columns={columns}
      testid={testIdPrefix}
    />
  );
}
