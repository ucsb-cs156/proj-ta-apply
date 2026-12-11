import { useState } from "react";
import { useParams } from "react-router";
import { Alert, Button, Form } from "react-bootstrap";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import BasicLayout from "main/layouts/BasicLayout/BasicLayout";
import OurTable from "main/components/Common/OurTable";
import type { LegacyColumn } from "main/components/Common/OurTableUtils";
import { useBackend } from "main/utils/useBackend";
import { apiErrorMessage } from "main/utils/apiError";
import { copyToClipboard, emailsCopiedText } from "main/utils/clipboard";
import {
  COURSE_COLUMN_CLASS,
  COURSE_COLUMN_HEADERS,
  LAYOUT_LABELS,
  UNPUBLISHED_NOTE,
  assignmentsCsvFileName,
  assignmentsCsvUrl,
  assignmentsHeading,
  publishedAssignmentEmails,
  type AssignmentsLayout,
  type PublishedAssignmentsTable,
} from "main/utils/publishedAssignments";
import { TENTATIVE_NOTE } from "main/utils/recruitmentSteps";

const LAYOUTS: AssignmentsLayout[] = ["course", "student"];

/**
 * The published assignments of a recruitment, read-only, for admins and instructors (issue
 * #180): /recruitments/:recruitmentId/assignments. One row per course or one row per TA/ULA, with
 * an additional first-time-ULA view on ULA recruitments, and the same table as a CSV download in
 * each layout. Before publishing, the backend serves the table only to admins, with published false,
 * and the page says so (issue #471); everyone else sees the backend's "not published yet" message.
 * The heading names the recruitment, "Tentative TA Assignments for W27" (issue #581), once a table
 * has said which it is; until then, and for someone the backend refuses, it is "Assignments".
 */
export default function PublishedAssignmentsPage(): React.JSX.Element {
  const { recruitmentId } = useParams();
  const [layout, setLayout] = useState<AssignmentsLayout>("course");

  // Errors are shown on the page rather than toasted: the usual one is "not published yet", which
  // instructors get while admins already see the table.
  const { data, isError, error } = useBackend<PublishedAssignmentsTable | null>(
    // Stryker disable next-line all : the key is only a cache name, read here alone
    ["/api/assignments", recruitmentId, layout],
    { url: "/api/assignments", params: { recruitmentId, layout } },
    null,
    true,
  );

  // The heading names the recruitment, which is the same in every layout, so it keeps the last
  // table's type and quarter while another layout loads (data is null in between) rather than
  // falling back to the plain heading and back. A table of another recruitment does not count.
  const [lastTable, setLastTable] = useState<PublishedAssignmentsTable | null>(
    null,
  );
  if (data && data !== lastTable) {
    setLastTable(data);
  }
  const heading = assignmentsHeading(
    String(lastTable?.recruitmentId) === recruitmentId ? lastTable : null,
  );

  // Every cell is text; a row becomes an object keyed c0, c1, ... so two columns may share a
  // heading (the TA columns do). The column that names the course has a set width (issue #581).
  const columns: LegacyColumn[] = (data?.headers ?? []).map((header, i) => ({
    id: `c${i}`,
    header,
    accessorKey: `c${i}`,
    ...(COURSE_COLUMN_HEADERS.includes(header) && {
      meta: { className: COURSE_COLUMN_CLASS },
    }),
  }));
  const rows = (data?.rows ?? []).map((row) =>
    Object.fromEntries(row.map((cell, i) => [`c${i}`, cell])),
  );
  const layouts: AssignmentsLayout[] =
    data?.type === "ULA" ? [...LAYOUTS, "first-time-ula"] : LAYOUTS;
  const instructorEmails = data
    ? publishedAssignmentEmails(data, "instructor")
    : [];
  const studentEmails = data ? publishedAssignmentEmails(data, "student") : [];

  return (
    <BasicLayout>
      <div className="pt-2" data-testid="PublishedAssignmentsPage">
        <h1 data-testid="PublishedAssignmentsPage-heading">{heading}</h1>
        {/* Issue #579: the admin-written notice, while the students have not yet been told. */}
        {typeof data?.instructorNotice === "string" &&
          data.instructorNotice.trim() !== "" && (
            <Alert
              variant="warning"
              className="mb-3"
              data-testid="PublishedAssignmentsPage-instructor-notice"
            >
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {data.instructorNotice}
              </ReactMarkdown>
            </Alert>
          )}
        {data?.published === false && (
          <p
            className="fw-bold text-danger"
            data-testid="PublishedAssignmentsPage-unpublished"
          >
            {UNPUBLISHED_NOTE}
          </p>
        )}
        {data?.tentative === true && (
          <p
            className="fw-bold text-warning-emphasis"
            data-testid="PublishedAssignmentsPage-tentative"
          >
            {TENTATIVE_NOTE}
          </p>
        )}
        <Form className="mb-3" data-testid="PublishedAssignmentsPage-layout">
          {layouts.map((option) => (
            <Form.Check
              key={option}
              inline
              type="radio"
              name="layout"
              id={`PublishedAssignmentsPage-layout-${option}`}
              label={LAYOUT_LABELS[option]}
              value={option}
              checked={layout === option}
              onChange={() => setLayout(option)}
              data-testid={`PublishedAssignmentsPage-layout-${option}`}
            />
          ))}
        </Form>
        {isError ? (
          <p role="alert" data-testid="PublishedAssignmentsPage-error">
            {apiErrorMessage(error)}
          </p>
        ) : (
          <OurTable
            data={rows}
            columns={columns}
            testid="PublishedAssignmentsPage-table"
          />
        )}
        <div className="d-flex flex-wrap gap-2 mt-3">
          <Button
            variant="outline-primary"
            disabled={instructorEmails.length === 0}
            onClick={() =>
              copyToClipboard(
                instructorEmails.join("\n"),
                emailsCopiedText(instructorEmails.length),
              )
            }
            data-testid="PublishedAssignmentsPage-copy-instructor-emails"
          >
            Copy Instructor Emails
          </Button>
          <Button
            variant="outline-primary"
            disabled={studentEmails.length === 0}
            onClick={() =>
              copyToClipboard(
                studentEmails.join("\n"),
                emailsCopiedText(studentEmails.length),
              )
            }
            data-testid="PublishedAssignmentsPage-copy-student-emails"
          >
            Copy Student Emails
          </Button>
          {/* Plain links, so the browser saves the file itself under the backend's name. */}
          <a
            className="btn btn-outline-secondary"
            href={assignmentsCsvUrl(String(recruitmentId), "course")}
            download={assignmentsCsvFileName(String(recruitmentId), "course")}
            data-testid="PublishedAssignmentsPage-csv-course"
          >
            Download CSV (row per course)
          </a>
          <a
            className="btn btn-outline-secondary"
            href={assignmentsCsvUrl(String(recruitmentId), "student")}
            download={assignmentsCsvFileName(String(recruitmentId), "student")}
            data-testid="PublishedAssignmentsPage-csv-student"
          >
            Download CSV (row per student)
          </a>
          {data?.type === "ULA" && (
            <a
              className="btn btn-outline-secondary"
              href={assignmentsCsvUrl(String(recruitmentId), "first-time-ula")}
              download={assignmentsCsvFileName(
                String(recruitmentId),
                "first-time-ula",
              )}
              data-testid="PublishedAssignmentsPage-csv-first-time-ula"
            >
              Download CSV (first time ULAs)
            </a>
          )}
        </div>
      </div>
    </BasicLayout>
  );
}
