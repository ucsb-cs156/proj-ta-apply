import { Table } from "react-bootstrap";
import {
  SECTIONS_NONE,
  SECTIONS_NOTE,
  SECTIONS_UNAVAILABLE,
  type SoftOfferCourse,
  type SoftOfferMeeting,
} from "main/utils/softOffers";

type PositionDetailsProps = {
  course: SoftOfferCourse;
  /** The lecture's discussion sections; null when the UCSB API could not be reached. */
  sections: SoftOfferMeeting[] | null;
  testIdPrefix: string;
};

const blank = (text: string | null | undefined): string => text ?? "";

/**
 * The lecture a student has been offered or recommended for, as their card shows it: its number,
 * instructor (with email when known) and meeting time, then its discussion sections. Shared by the
 * soft offer (issue #486) and a released result (issue #609).
 */
export default function PositionDetails({
  course,
  sections,
  testIdPrefix,
}: PositionDetailsProps): React.JSX.Element {
  const id = (suffix: string) => `${testIdPrefix}-${suffix}`;
  return (
    <>
      {/* A table wider than its column scrolls; the keyboard must reach it to scroll it too. */}
      <div
        className="table-responsive"
        tabIndex={0}
        role="region"
        aria-label="Course"
        data-testid={id("course-scroll")}
      >
        <Table size="sm" bordered data-testid={id("course")}>
          <thead>
            <tr>
              <th>Course Number</th>
              <th>Instructor</th>
              <th>Instructor Email</th>
              <th>Lecture Day</th>
              <th>Lecture Start Time</th>
              <th>Lecture End Time</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td data-testid={id("course-number")}>{course.courseNumber}</td>
              <td data-testid={id("course-instructor")}>
                {blank(course.instructor)}
              </td>
              <td data-testid={id("course-instructor-email")}>
                {blank(course.instructorEmail)}
              </td>
              <td data-testid={id("course-days")}>{blank(course.days)}</td>
              <td data-testid={id("course-begin")}>
                {blank(course.beginTime)}
              </td>
              <td data-testid={id("course-end")}>{blank(course.endTime)}</td>
            </tr>
          </tbody>
        </Table>
      </div>
      {sections === null ? (
        <p className="text-muted" data-testid={id("sections-unavailable")}>
          {SECTIONS_UNAVAILABLE}
        </p>
      ) : sections.length === 0 ? (
        <p className="text-muted" data-testid={id("sections-none")}>
          {SECTIONS_NONE}
        </p>
      ) : (
        <>
          <div
            className="table-responsive"
            tabIndex={0}
            role="region"
            aria-label="Sections"
            data-testid={id("sections-scroll")}
          >
            <Table size="sm" bordered data-testid={id("sections")}>
              <thead>
                <tr>
                  <th>Section</th>
                  <th>Section Day</th>
                  <th>Section Start Time</th>
                  <th>Section End Time</th>
                </tr>
              </thead>
              <tbody>
                {sections.map((meeting, i) => (
                  <tr key={i} data-testid={id(`section-${i}`)}>
                    <td>{blank(meeting.section)}</td>
                    <td>{blank(meeting.days)}</td>
                    <td>{blank(meeting.beginTime)}</td>
                    <td>{blank(meeting.endTime)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
          <p className="text-muted small" data-testid={id("sections-note")}>
            {SECTIONS_NOTE}
          </p>
        </>
      )}
    </>
  );
}
