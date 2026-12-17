import OurTable from "main/components/Common/OurTable";
import { yyyyqToQyy } from "main/utils/quarterUtilities";
import type { Cell } from "@tanstack/react-table";
import type { AllocationVisibility } from "main/utils/allocations";

export type Recruitment = {
  id: number;
  quarter: string;
  type: "TA" | "ULA";
  applicationStatus: "OPEN" | "CLOSED";
  tentativeOpeningDate: string | null;
  primaryConsiderationDate: string | null;
  actualOpeningDate: string | null;
  actualClosingDate: string | null;
  reviewStatus: "NotStarted" | "Open" | "Closed";
  facultyReviewOpeningDate: string | null;
  facultyRankingDeadline: string | null;
  /** When the course list was last filled from the UCSB API (issue #124); null until it has been. */
  courseDataLastUpdated?: string | null;
  /** How many TAs or ULAs the recruitment expects to hire in all (issue #174); at least 1. */
  totalHiringTarget?: number;
  /** Counts the Auto Allocate runs (issue #278); an allocation edit carries it to prove it is current. */
  allocationBulkVersion?: number;
  /** Who may see the allocations (issues #178 and #224); admins only by default. */
  allocationVisibility?: AllocationVisibility;
  /** Whether the assignments page and its CSVs are open to admins and faculty (issue #180). */
  assignmentsPublished?: boolean;
  /** When soft offers were released to the assigned ULA applicants (issue #485); null until then. */
  softOffersReleasedAt?: string | null;
  /** By when the assigned applicants are asked to answer their soft offer (issue #485). */
  softOfferDeadline?: string | null;
  /** When the outcomes were released to the applicants (issue #609); null until then, or once hidden again. */
  resultsReleasedAt?: string | null;
  /** Issue #496: whether the admin has hidden the recruitment from students and instructors. */
  hidden?: boolean;
};

/** The applicant-facing recruitment shape deliberately excludes faculty review fields. */
export type StudentRecruitment = Omit<
  Recruitment,
  "reviewStatus" | "facultyReviewOpeningDate" | "facultyRankingDeadline"
>;

/**
 * A heading on two lines, so a column of dates is no wider than its dates. The space before the
 * break keeps the heading's text ("Tentative Opening") whole for screen readers and tests.
 */
const stacked = (top: string, bottom: string): React.JSX.Element => (
  <>
    {top} <br />
    {bottom}
  </>
);

type RecruitmentTableProps = {
  recruitments: Recruitment[];
  testIdPrefix?: string;
};

/**
 * The fields of one or more recruitments, read-only: for repeating a recruitment at the top of
 * its applications page. The Admin > Recruitments page itself shows cards (RecruitmentCards).
 */
export default function RecruitmentTable({
  recruitments,
  testIdPrefix = "RecruitmentTable",
}: RecruitmentTableProps): React.JSX.Element {
  const shrinkToContent = {
    style: { width: "1%", whiteSpace: "nowrap" as const },
  };

  const fieldColumns = [
    {
      header: "Quarter",
      accessorKey: "quarter",
      meta: shrinkToContent,
      // Stored as YYYYQ so it sorts; shown as QYY because that is how people say it.
      cell: ({ cell }: { cell: Cell<Recruitment, unknown> }) =>
        yyyyqToQyy(cell.row.original.quarter),
    },
    { header: "Type", accessorKey: "type", meta: shrinkToContent },
    {
      header: "Status",
      accessorKey: "applicationStatus",
      meta: shrinkToContent,
    },
    {
      header: stacked("Tentative", "Opening"),
      accessorKey: "tentativeOpeningDate",
      meta: shrinkToContent,
    },
    {
      header: stacked("Primary", "Consideration"),
      accessorKey: "primaryConsiderationDate",
      meta: shrinkToContent,
    },
    {
      header: stacked("Actually", "Opened"),
      accessorKey: "actualOpeningDate",
      meta: shrinkToContent,
    },
    {
      header: stacked("Actually", "Closed"),
      accessorKey: "actualClosingDate",
      meta: shrinkToContent,
    },
    {
      header: stacked("Faculty Review", "Status"),
      accessorKey: "reviewStatus",
      meta: shrinkToContent,
    },
    {
      header: stacked("Faculty Reviews", "Opened"),
      accessorKey: "facultyReviewOpeningDate",
      meta: shrinkToContent,
    },
    {
      header: stacked("Faculty Ranking", "Deadline"),
      accessorKey: "facultyRankingDeadline",
      meta: { style: { width: "100%" } },
    },
  ];

  return (
    <OurTable
      data={Array.isArray(recruitments) ? recruitments : []}
      columns={fieldColumns}
      testid={testIdPrefix}
    />
  );
}
