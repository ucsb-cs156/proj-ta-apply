import { Link } from "react-router";
import { Table } from "react-bootstrap";
import BasicLayout from "main/layouts/BasicLayout/BasicLayout";
import { ADMIN_MENU_ENTRIES } from "main/utils/helpPages";
import useScrollToHash from "main/utils/useScrollToHash";
import MultipleTabsBanner from "main/concurrency/MultipleTabsBanner";
import { CONVERSION_FACTOR_EXPLANATION } from "main/utils/combinedAllocations";
import { MIN_SCROLL_ROOM } from "main/components/Common/frozenColumns";

/** The warning as it looks when someone else is editing the same thing. */
// Stryker disable next-line StringLiteral : the example name is fixed and is checked by the tests
const EXAMPLE_OTHERS = [
  { label: "phtcon@ucsb.edu (Phill Conrad)", samePerson: false },
];

/**
 * The admin's handbook: /help/admins (issue #140). A table of every option on the Admin menu and
 * the home page, each linking to the section below that says what the page does and where it
 * fits in the flow of a recruitment. The Developer menu and Developer Mode have their own page,
 * /help/developer (issue #266).
 */
export default function HelpAdminsPage(): React.JSX.Element {
  // The table's links point at a section (#courses); scroll to it on arrival.
  useScrollToHash();

  return (
    <BasicLayout>
      <div className="pt-2" data-testid="HelpAdminsPage">
        <h1 className="my-4">For Admins</h1>
        <p>
          Faculty reviews are managed separately from application opening and
          closing. Choose <strong>Open Faculty Reviews</strong> to enter the
          required ranking deadline; the first review opening date is retained
          if reviews are reopened. Use <strong>Change</strong> beside the
          deadline to edit it. Closing reviews does not erase either date, and
          changes appear in the recruitment change history.
        </p>
        <p data-testid="HelpAdminsPage-ranking-progress">
          Once faculty reviews have been opened, a recruitment&apos;s card on
          the home page shows two progress thermometers under its Recruitment
          Steps diagram. <strong>Courses with the minimum rankings</strong>{" "}
          counts the courses whose instructors have ranked at least as many
          candidates as the course&apos;s allocation (its hiring target).{" "}
          <strong>Courses with requested rankings</strong> counts those with at
          least twice that many, the number faculty are asked to rank. Only
          courses allocated at least one TA or ULA are counted.
        </p>

        <h2 className="my-3 h4" id="rankings-csv">
          Download Rankings CSV
        </h2>
        <p>
          On a recruitment&apos;s card on the home page, in the bottom row of
          buttons and once faculty reviews have been opened,{" "}
          <strong>Download Rankings CSV</strong> saves that recruitment&apos;s
          faculty rankings as a spreadsheet-ready file. This is separate from{" "}
          <strong>Download Applications as CSV</strong> on its Applications
          page, which exports application answers. Rankings include every real
          applicant, even those with no interests or rankings; test applications
          are excluded. Unset rankings are blank, not zero, and ties are
          preserved.
        </p>
        <p>
          TA columns are first name, last name, email, major, class level, year
          in program and expected graduation. ULA columns are first name, last
          name, email, major, year in program, expected graduation, GPA in
          major, overall GPA and quarters of previous ULA service; an applicant
          who ticked the first quarter box has no GPAs, and both columns read
          &ldquo;First quarter&rdquo;. No video links or admin comments are
          exported. Course columns follow in course ID and section order, each
          headed by the bare course number (16, 5A); the section is added only
          when the recruitment has more than one section of that course (16
          (section 0100), 16 (section 0200)), so independent faculty rankings
          stay distinct. Removed, stale and cancelled sections remain in this
          historical export so saved rankings are not lost when offerings
          change.
        </p>
        <p data-testid="HelpAdminsPage-rankings-csv-planning">
          The file also carries the planning from the Assignments page: a{" "}
          <code>tentativeAssignment</code> column after the identity columns
          (the lecture each applicant is pencilled into, written as subject and
          number in the fixed-width form that sorts in course order; blank if
          none), and three rows directly under the header, labelled{" "}
          <strong>Allocation</strong>, <strong>Assigned</strong> and{" "}
          <strong>Left to assign</strong> in the first column, with the numbers
          under each lecture&apos;s column.
        </p>

        <h2 className="my-3 h4" id="assignments">
          Assignments
        </h2>
        <p data-testid="HelpAdminsPage-assignments">
          <strong>Assignments</strong> on a recruitment card opens a table with
          the same fields as the rankings CSV: who each applicant is, a{" "}
          <strong>Tentative Assignment</strong> dropdown, then one column per
          lecture holding that lecture&apos;s faculty ranking of the applicant.
          A lecture is named by its course number alone (16, 5A), with the
          section added only when the recruitment has more than one section of
          that course (8 (0100), 8 (0200)), as in the rankings CSV; the
          headings, the dropdown and the Columns menu all use these names, in a
          fixed-width font with the numbers lined up. Test applications and
          applications the student cancelled are left out. Every column sorts.
          Sorting by a lecture uses the same order as the faculty ranking page:
          the ranked applicants first, from rank 1 down, then the unranked ones
          by the student&apos;s preference (1st choice, 2nd choice,
          Enthusiastic, Would Consider, then Not Interested/Not Applicable);
          applicants who tie stay in the order they applied. Clicking the
          heading again reverses that order. Each lecture column is ordered by
          that lecture&apos;s own rank and preference, so an applicant ranked
          for one lecture but not another is placed separately in each. Under
          each lecture&apos;s name the heading shows its{" "}
          <strong>Allocation</strong>, how many applicants are{" "}
          <strong>Assigned</strong> to it so far, and how many places are still{" "}
          <strong>To Assign</strong>, in red when more have been assigned than
          allocated; those numbers stay put when you sort. To Assign is shown
          only when it is not zero: then its number is larger than the other two
          and the lecture&apos;s heading is bright yellow, so the columns that
          still need attention stand out, while a lecture with nothing to assign
          has a blank line there and no yellow. In each row, the cell of the
          lecture chosen in the Tentative Assignment dropdown has a thick black
          outline. A progress thermometer under the page heading shows how many
          assignments have been made against the recruitment&apos;s hiring
          target (entered on the Budget page), as a filled bar with the numbers
          and percentage: green when the target is met, red when more have been
          assigned than the target, and an empty bar saying so when no target is
          set yet.
        </p>
        <p data-testid="HelpAdminsPage-assignment-columns">
          The <strong>Columns</strong> menu above the table hides and shows
          columns while you work: any of the applicant&apos;s fields or any
          lecture (<em>Show All</em> and <em>Show None</em> do them all at once;{" "}
          <em>Show All Courses</em> shows every lecture column, and{" "}
          <em>Show Only Incomplete Courses</em> hides every lecture column
          except those with fewer TAs/ULAs assigned so far than the allocation,
          the hiring target, so a lecture exactly at its target is hidden).
          Besides the fields the rankings CSV carries, the menu offers every
          other answer on the application for that type of recruitment (perm
          number, residency status, topic proficiencies, first and second
          choice, availability, comments, admin comments and so on), placed
          between Graduation Date and Tentative Assignment; those start hidden,
          so tick one in the menu to bring it into the table. The long text
          answers and Prior Coursework are wide, and can be dragged wider or
          narrower by the bar at the right edge of the heading, as on the
          Applications page. On a ULA recruitment, each <em>Video Link</em> is a
          link that opens the video in a new tab. Each of those columns also has
          a small <strong>hide</strong> link at the top right of its heading,
          for dropping a column you do not need with one click while you assign;
          tick it in the menu to bring it back.{" "}
          <strong>Tentative Assignment</strong> is always shown, and is wide
          enough for a full lecture name. The choice is kept for that
          recruitment, the same way as on the Courses and Applications pages.
        </p>
        <p data-testid="HelpAdminsPage-assignment-freeze">
          Each of the applicant&apos;s columns, and{" "}
          <strong>Tentative Assignment</strong>, also has a small{" "}
          <strong>freeze</strong> link at the top left of its heading. Clicking
          it freezes every column from the left edge of the table through that
          one: they stay in place while you scroll sideways through the
          lectures, so each rank is read against its applicant&apos;s name.
          Freeze through <strong>Last Name</strong> to keep the names in view,
          or through <strong>Tentative Assignment</strong> to keep the dropdown
          beside them too. The link on the last frozen column then reads{" "}
          <strong>unfreeze</strong>, which releases them all with one click; the
          columns to its left have no link, and the lecture columns never have
          one. To freeze fewer or more columns, click <strong>freeze</strong> on
          a column further right, or <strong>unfreeze</strong> and choose again.
          A frozen column is a fixed width, and a hidden column takes no room,
          so hide the applicant columns you do not need before freezing through
          Tentative Assignment. If freezing through a column would leave less
          than {MIN_SCROLL_ROOM} pixels of the window for the other columns to
          scroll in, its <strong>freeze</strong> link is faded and pointing at
          it says so: hide a column or widen the window first. In a narrower
          window, columns you froze are frozen only as far as fits. Nothing is
          frozen until you click; what you choose is kept for that recruitment,
          like the hidden columns, for every admin and in any browser.
        </p>
        <p data-testid="HelpAdminsPage-assignments-csv">
          <strong>Download CSV</strong>, beside the Columns menu, saves the
          table as a spreadsheet-ready file: the same applicants in the same
          order, with the applicant columns headed as the table heads them, the{" "}
          <strong>Tentative Assignment</strong> (the lecture&apos;s subject and
          number, in the fixed-width form that sorts in course order, with the
          section where its column heading has one; blank if none), then one
          column per lecture holding the rank its instructor gave the applicant,
          blank when unranked. Each lecture column is headed by the bare course
          number (16), with the section added only when the recruitment has more
          than one section of that course (16 (section 0100)), as in the
          rankings CSV. The Allocation, Assigned and To Assign counts are not in
          the file, and columns hidden on the page are still in it. It differs
          from <Link to="#rankings-csv">Download Rankings CSV</Link> on the
          recruitment card, which keeps every section ever offered and the three
          planning rows.
        </p>
        <p data-testid="HelpAdminsPage-copy-unassigned-emails">
          <strong>Copy emails of applicants with no assignment</strong>, at the
          end of that row, copies to the clipboard the email of every applicant
          whose Tentative Assignment is blank, each once and in the table&apos;s
          order, one per line, ready to paste into a message to them. Cancelled
          applications are not in the table and so are not copied. When every
          applicant has an assignment the button is disabled, and its tooltip
          says so.
        </p>
        <p data-testid="HelpAdminsPage-auto-assign-slots">
          <strong>Propose assignments: Preview</strong>, in its own row above
          Columns and Download CSV, finds every place where there is one clear
          choice and shows the proposals before anything is made. A lecture that
          still has places to fill is proposed its highest-ranked unassigned
          candidate when that candidate is enthusiastic about the course (1st
          Choice, 2nd Choice or Enthusiastic) and no other lecture that still
          has places to fill has ranked them at all; a ranking by a lecture that
          is already full does not count. The search repeats in passes until no
          more such proposals can be found, since filling a lecture frees the
          other candidates it ranked. A lecture whose top remaining candidate is
          only Would Consider, is wanted by another lecture too, or ties with
          someone for the top rank gets no proposal: those are the judgement
          calls, and the modal lists them with the reason. Applicants marked Not
          Hired take no part, and nothing already assigned is changed. On a TA
          recruitment only PhD students whose major is Computer Science are ever
          proposed: a lecture whose top remaining candidate is an MS student, or
          a PhD student in another major, is left for you and listed with that
          reason, since passing them over would override the instructor&apos;s
          ranking. The rule does not apply to ULA recruitments. The
          button&apos;s tooltip says all this in a breath. The modal warns if
          the faculty ranking deadline has not passed, if a lecture with places
          to fill has no rankings yet, or if assignments are already published.
          Its <em>Proposed assignments</em> table has a checkbox per row, all
          checked to begin with, with the applicant, lecture, rank, preference
          and pass (and, on a TA recruitment, class level and major);{" "}
          <em>Select All</em> and <em>Select None</em> sit beside the
          instruction to uncheck any you do not want. Later passes may depend on
          earlier ones: a proposal in pass 2 or later was found only after the
          pass-1 proposals were assumed made, so unchecking a pass-1 row is your
          call about the later ones too; exactly what is checked is made.{" "}
          <em>Proceed</em> makes those, the page updates at once, and a final
          step gives the count, anything that could not be made because the
          assignments changed meanwhile, and <strong>Undo this run</strong>,
          which clears exactly those assignments. <em>Cancel</em> changes
          nothing. Make a judgement call by hand, then preview again: that often
          frees more clear choices.
        </p>
        <p data-testid="HelpAdminsPage-interest-cells">
          Each lecture&apos;s ranking cell is right-aligned and coloured by the
          applicant&apos;s own interest in that lecture: light green for a first
          or second choice (marked ➊ or ➋) or <em>Enthusiastic</em> (✓), pale
          yellow for <em>Would Consider</em> (▬) and pale red for{" "}
          <em>Not Interested/Not Applicable</em> (✖); the legend above the table
          repeats this. Faculty see the same colours on their ranking page,
          where candidates who marked a course Not Interested are listed only if
          the instructor asks for them. Applications the student cancelled are
          not rows here and cannot be assigned; the{" "}
          <strong>Cancelled applications</strong> table at the bottom of the
          page lists them with their reason.
        </p>
        <p data-testid="HelpAdminsPage-tentative-assignment">
          Choosing a lecture in the dropdown (or the blank entry to clear it)
          saves at once and updates the counts. A tentative assignment is
          planning only: it is not shown to applicants or to faculty at this
          stage, and it is not written to the Audit Trail. A lecture removed
          from the recruitment stays in the table while it still has rankings or
          an assignee, marked as no longer offered.
        </p>
        <p
          id="publish-assignments"
          data-testid="HelpAdminsPage-publish-assignments"
        >
          When the tentative assignments are close to final, the top of the
          recruitment&apos;s <strong>Assignments</strong> page, where the
          assignments are made, has <strong>Publish Assignments</strong>. It
          asks you to confirm: publishing creates a read-only{" "}
          <strong>Assignments</strong> page for admins and faculty, with every
          course and the TAs (or ULAs) assigned to each, and unlocks CSV
          downloads of the same table to hand to the financial office for hiring
          paperwork. Assignments can still be changed afterwards, and the page
          always shows the current ones, but it is best to wait until most are
          settled. Once published, the top of the Assignments page says so
          instead, with a link to the published page; the recruitment card shows
          an <strong>Assignments Published</strong> badge beside its{" "}
          <strong>View Assignments</strong> button (instructors get a{" "}
          <strong>View TA Assignments</strong> or{" "}
          <strong>View ULA Assignments</strong> button in the top row of that
          quarter&apos;s card on their home page), and publishing is written to
          the recruitment&apos;s change history. The page is headed with the
          recruitment&apos;s type and quarter, for example{" "}
          <em>Tentative TA Assignments for W27</em>. It offers{" "}
          <em>One Row per course</em> (course number, instructor, instructor
          email, then one column per assigned TA or ULA as &ldquo;First Last
          (email)&rdquo;) or <em>One Row per TA/ULA</em> (name, email, course,
          instructor, instructor email and, for ULAs, their previous ULA quarter
          count). Both are in course order, the people of a course by last name,
          and so are their CSV downloads, which write the course in a
          fixed-width form so that sorting the column in a spreadsheet keeps
          that order (see{" "}
          <Link to="/help/csv#course-format">
            how the downloads write a course
          </Link>
          ). ULA recruitments also offer <em>One Row per first time ULA</em>, in
          name order. The page has buttons to copy the instructor or student
          emails in the current view, as well as{" "}
          <em>Download CSV (row per course)</em>,{" "}
          <em>Download CSV (row per student)</em> and, for ULA recruitments,{" "}
          <em>Download CSV (first time ULAs)</em>. Only real, uncancelled
          applicants with an assignment appear; an instructor whose catalog name
          is not mapped on the Instructors page shows as &ldquo;Not
          mapped&rdquo;.
        </p>
        <p
          id="release-hiring-decisions"
          data-testid="HelpAdminsPage-release-hiring-decisions"
        >
          Releasing hiring decisions has three prerequisites, checked in this
          order: <strong>faculty ranking is closed</strong>,{" "}
          <strong>applications are closed</strong>, and{" "}
          <strong>at least one candidate is assigned</strong> to a course. If
          one is not met, the Publish Assignments box names it, for example
          &ldquo;Close Faculty Ranking before releasing hiring
          decisions.&rdquo;, and nothing is published; the Yes button is greyed
          out when the card already shows that ranking or applications are open.
          Taking published assignments back is never refused. Applications and
          faculty ranking can be reopened after hiring decisions are released.
          Nothing is blocked and the published page keeps showing the current
          assignments, but while either is open again, step 9 of the card&apos;s
          diagram and the published Assignments page say{" "}
          <em>Tentative; part of the hiring process has been reopened</em>. When
          both are closed again the note goes away. Nothing is ever marked
          final, since reopening is always possible.
        </p>

        <h2 className="my-3 h4" id="flow">
          The flow of a recruitment
        </h2>
        <p data-testid="HelpAdminsPage-steps-link">
          The order the steps happen in, and which ones must come first, is
          drawn on the{" "}
          <Link to="/help/recruitment-steps">Recruitment Steps</Link> page.
        </p>
        <p>
          Everything on the Admin menu, and the Recruitments section of your
          home page, serves one cycle, repeated each quarter for TAs and again
          for ULAs:
        </p>
        <ol data-testid="HelpAdminsPage-flow">
          <li>
            <strong>Set up once:</strong> add the other admins and the
            instructors, fill the <strong>Courses</strong> table from the UCSB
            catalog and tick which courses recruit TAs and which ULAs, and fill
            the lists and notices under <strong>TA App Settings</strong> and{" "}
            <strong>ULA App Settings</strong>.
          </li>
          <li>
            <strong>Each quarter:</strong> under <strong>Recruitments</strong>{" "}
            on your home page, create a recruitment for the quarter and type.
            Its course list is filled automatically from the quarter&apos;s
            schedule; check it with <em>Courses</em>, try the form with{" "}
            <em>Test Application</em> (on the Applications page), then open
            applications from step 2 of the diagram.
          </li>
          <li>
            <strong>While open:</strong> applicants apply and edit until the
            primary consideration date. The <em>Applications</em> page and its{" "}
            <em>Download Applications as CSV</em> show what has come in; a
            student&apos;s answers can be corrected on their behalf, with every
            change recorded in the <strong>Audit Trail</strong>.
          </li>
          <li>
            <strong>Afterwards:</strong> <em>Close Applications</em>, plan the
            hiring on the <strong>Budget for Quarter</strong> and{" "}
            <strong>Combined Allocation</strong> pages, release each
            lecture&apos;s allocation to its instructor, then{" "}
            <em>Open Faculty Reviews</em>. The recruitment and its applications
            stay on file; past recruitments tell applicants when the last round
            ran.
          </li>
        </ol>

        <h2 className="my-3 h4" id="menu">
          The Admin menu and the home page
        </h2>
        <p data-testid="HelpAdminsPage-developer-help">
          The Developer menu and Developer Mode are described on their own page,{" "}
          <Link to="/help/developer">For Developers</Link>.
        </p>
        <Table striped bordered size="sm" data-testid="HelpAdminsPage-menu">
          <thead>
            <tr>
              <th>Menu</th>
              <th>Option</th>
              <th>What it is for</th>
            </tr>
          </thead>
          <tbody>
            {ADMIN_MENU_ENTRIES.map((entry) => (
              <tr
                key={entry.path}
                data-testid={`HelpAdminsPage-menu-${entry.section}`}
              >
                <td>{entry.menu}</td>
                <td>
                  <a href={`#${entry.section}`}>{entry.label}</a>
                </td>
                <td>{entry.summary}</td>
              </tr>
            ))}
          </tbody>
        </Table>

        <h2 className="my-3 h4" id="users">
          Users
        </h2>
        <p>
          <Link to="/admin/users">Users</Link> lists everyone who has ever
          signed in to the app: first and last name, email, when they were last
          online, and whether they are an admin, an instructor or hiring staff.
          It is paged, with the page size chosen above the table. The page is a
          roster, not where roles are granted: make someone an admin on the
          Admins page, an instructor on the Instructors page, or hiring staff on
          the Hiring Staff page. A student needs no entry anywhere; any
          signed-in user may apply.
        </p>

        <h2 className="my-3 h4" id="admins">
          Admins
        </h2>
        <p>
          <Link to="/admin/admins">Admins</Link> lists the emails that get the
          Admin and Developer menus. <em>Add New Admin</em> takes an email; the
          first and last name fill in when that person first signs in. Each row
          has a Delete button, except that the initial admins set in the
          server&apos;s <code>ADMIN_EMAILS</code> configuration cannot be
          removed through the app, so there is always a way back in.
        </p>

        <h2 className="my-3 h4" id="instructors">
          Instructors
        </h2>
        <p>
          <Link to="/admin/instructors">Instructors</Link> lists who gets the
          Instructor section of the home page. Add one with{" "}
          <em>Add New Instructor</em>, or many at once by uploading a CSV of
          emails (the format is on the{" "}
          <Link to="/help/csv">CSV Upload/Download Formats</Link> page);{" "}
          <em>Download Instructors (CSV)</em> saves the whole list in a shape
          the upload accepts, so it can be moved from one deployment to another.
          Each row also has a <strong>Catalog Name</strong>: the spelling the
          course schedule uses for that instructor, for example &ldquo;CONRAD
          P&rdquo;, chosen from the names the course-population jobs have seen.
          Set it so the instructor&apos;s courses can be matched to them; until
          it is set, their Instructor section says no recruitment includes a
          course they teach.
        </p>

        <h2 className="my-3 h4" id="hiring-staff">
          Hiring Staff
        </h2>
        <p data-testid="HelpAdminsPage-hiring-staff">
          <Link to="/admin/hiringStaff">Hiring Staff</Link> lists who holds the
          Hiring Staff role: the hiring and financial office staff who process
          the ULA soft offers. Add one with <em>New Hiring Staff</em>; each row
          has a Delete button, and the first and last name fill in when that
          person first signs in. The role is independent of Admin and
          Instructor, and an outside (non-UCSB) address on the list can sign in.
          Hiring staff see a Hiring Staff section on their home page with a card
          for each ULA recruitment whose soft offers have been released, and
          that card&apos;s one button, <em>Soft Offer Results</em>, opens the
          same results page as the admin&apos;s, Change Deadline and Download
          CSV included. A recruitment hidden with the eye on its card is not in
          their section, and its results page is refused to them, until it is
          shown again. They have no Admin menu and no other admin page.
        </p>

        <h2 className="my-3 h4" id="funding-sources">
          Funding Sources
        </h2>
        <p data-testid="HelpAdminsPage-funding-sources">
          <Link to="/admin/fundingSources">Funding Sources</Link> is the list of
          abbreviations the financial office staff can put on a ULA hiring
          record to say where the money comes from, each with an explanation of
          what it means. The abbreviation is at most 10 characters and is what
          the Funding dropdown on Soft Offer Results and its CSV show. Add one
          with <em>Create Funding Source</em>; each row has an{" "}
          <strong>Edit</strong> button, which changes only the explanation, and
          a <strong>Delete</strong> button. An abbreviation cannot be changed
          once created, since hiring records refer to it: to change one, delete
          it and create another. A source that a hiring record still carries
          cannot be deleted: Delete is refused with a message giving how many
          records use it, so clear the Funding of those rows on Soft Offer
          Results first. Hiring staff can see the list but not change it.
        </p>

        <h2 className="my-3 h4" id="courses">
          Courses
        </h2>
        <p>
          <Link to="/admin/courses">Courses</Link> is the table of courses in
          the configured subject area (CMPSC) that have been offered in some
          range of quarters. Choose a start quarter, an end quarter and a level
          and click <em>Populate</em>; a background job asks the UCSB curriculum
          API for every course offered in that range and adds any it has not
          seen. Re-running never removes a course or clears a flag.
        </p>
        <p>
          The <strong>TA</strong> and <strong>ULA</strong> boxes on each row are
          the point of the page: a recruitment of a given type includes only the
          lectures of courses with that box ticked. The same list also feeds the
          menu applicants use to add UCSB courses they have taken, so graduate
          courses belong in it too even though they rarely get TAs or ULAs.
        </p>
        <p data-testid="HelpAdminsPage-faculty-rankings">
          On a recruitment&apos;s own <strong>Courses</strong> page, after
          faculty reviews have started, the leftmost{" "}
          <strong>Faculty Rankings</strong> column (<em>Rankings</em> in the
          Columns menu) shows how many eligible applications have an entered
          ranking for each section. The number links to the ranking page;
          sections with no entered rankings link with a zero. As an admin you
          can enter or change the rankings there yourself, for instance for a
          course whose instructor is still TBD, or to adjust a ranking after
          faculty reviews have closed: what you save is the course&apos;s
          faculty ranking, the one its instructor sees, and a note on the page
          says when you are editing as an admin. Only the rankings of a course
          that has been removed, or is stale or cancelled, stay read-only. The{" "}
          <strong>Email</strong> column uses the instructor&apos;s catalog-name
          mapping from the Instructors page. Use its <em>Copy</em> control for
          one address, or <em>Copy emails of faculty with zero rankings</em> to
          prepare a reminder. Bulk reminders include only mapped addresses for
          the courses currently visible, deduplicated when an instructor has
          multiple sections. Turn on <em>Show removed courses</em> to include
          removed sections in both the table and reminder list.
        </p>
        <p id="course-columns" data-testid="HelpAdminsPage-course-columns">
          The table can be trimmed to what you need: the{" "}
          <strong>Columns</strong> menu above it lists every column but the
          course number, and unticking one hides it, heading, cells and totals
          alike, until you tick it again. <em>Show All</em> and{" "}
          <em>Show None</em> at the top of the menu show or hide every column at
          once. Each of those columns also has a small <strong>hide</strong>{" "}
          link at the top right of its heading: one click hides that column
          without opening the menu, exactly as unticking it there does. A
          recruitment&apos;s table starts with only the Course Number,
          Instructor, Enrolled and Max columns shown, on the view-only page and
          the edit page alike; tick the others (Rankings once reviews have
          started, Section, Title, Email, Days, Time, Room, Status, and the
          Remove / Unremove button) in the Columns menu when you need them. The
          budget columns (Enrollment Estimate, Allocation, Unrounded Allocation,
          Delta and the TA:student or ULA:student ratio) are not on these pages
          and not in their Columns menu: they are on the{" "}
          <Link to="#combined-allocations">Combined Allocation page</Link>,
          which both pages point to. Your choice is kept in this browser, for
          that recruitment and for both pages, so it is the same on your next
          visit from the same browser; it is not shared with other admins or
          other browsers. The <strong>Summer Session</strong> column appears
          only for a summer quarter. Headings are centred, numbers are
          right-aligned, and sorting by course number follows the padded course
          id exactly as it is shown, so CMPSC 5A comes before CMPSC 130A. In the{" "}
          <strong>Email</strong> column, the copy icon copies one address and{" "}
          <em>Not mapped</em> opens the Instructors page in a new tab, where the
          catalog name can be given an email.
        </p>
        <p id="hiring-target" data-testid="HelpAdminsPage-hiring-target">
          The hiring target, the{" "}
          <strong>total number of TAs (or ULAs) expected to be hired</strong>,
          is entered on the <Link to="#budget">Budget for Quarter</Link> page,
          beside the money; it must be at least 1. The view-only Courses page
          shows it, read-only, with a running count of how many positions are
          allocated so far and how many are left to assign, and warns when the
          allocations add up to more than the target; the edit page does not
          show it. Each lecture&apos;s share of it, its{" "}
          <strong>Allocation</strong>, is given on the{" "}
          <Link to="#combined-allocations">Combined Allocation page</Link>.
          Removed lectures keep their number but do not count. These are
          planning figures: changes to them are not recorded in the change
          history.
        </p>
        <p
          id="enrollment-estimates"
          data-testid="HelpAdminsPage-enrollment-estimates"
        >
          Opening the page also refreshes every lecture&apos;s enrollment and
          maximum enrollment from the UCSB schedule while you wait, so the
          figures you plan from are current; if the schedule cannot be reached,
          the page says so and shows the stored figures. The figures are kept
          once per quarter, shared by the TA and ULA recruitments, and trusted
          for 24 hours: when every one of them was checked within that time the
          page shows them as they are and does not ask the schedule again. Your
          own estimate of how many students each lecture will have, the{" "}
          <strong>Enrollment Estimate</strong>, and the{" "}
          <em>Set enrollment estimates from: max, actual</em> control that fills
          it from the schedule used to be on this page; they are on the{" "}
          <Link to="#combined-allocations">Combined Allocation page</Link> now,
          where the estimate is shared by the quarter&apos;s TA and ULA
          recruitments.
        </p>
        <p id="auto-assign" data-testid="HelpAdminsPage-auto-assign">
          <em>Auto assign TA allocations</em> (or ULA), and the{" "}
          <strong>Unrounded Allocation</strong>, <strong>Delta</strong> and{" "}
          <strong>TA:student ratio</strong> columns that guided it, have moved
          to the Combined Allocation page too, where they are explained. In all,
          what left the Courses pages is: the Enrollment Estimate, Allocation,
          Unrounded Allocation, Delta and TA:student / ULA:student ratio
          columns, <em>Set enrollment estimates from: max, actual</em>, and{" "}
          <em>Auto assign allocations</em>; and from the edit page alone, the
          hiring target block (the target is entered on the Budget for Quarter
          page), the paragraph explaining Populate, and the{" "}
          <em>Publish Assignments</em> panel, which is now at the top of the
          recruitment&apos;s Assignments page. Everything else stays: Populate,
          Add by enroll code, Remove / Unremove and Show removed courses, the
          refresh from the UCSB schedule and the last-refreshed line, the
          allocation visibility panel, Copy emails of faculty with zero
          rankings, the Summer Session column, the warning about other tabs, the
          developer buttons, and the totals row with its Total Course Count and
          the sums of Enrolled and Max; the view-only page also keeps the
          read-only hiring target and the pointer to the Combined Allocation
          page.
        </p>
        <p
          id="allocation-visibility"
          data-testid="HelpAdminsPage-allocation-visibility"
        >
          Who may see the allocations is one setting for the recruitment, shown
          under the hiring target as <em>Allocation visibility</em>; choose{" "}
          <strong>Change</strong> to pick one of two states.{" "}
          <strong>Admins only</strong> is where every recruitment starts: no
          faculty member sees any allocation.{" "}
          <strong>Faculty see their own courses</strong> is what{" "}
          <em>Release Allocations to Faculty</em> means: each faculty member
          sees the allocations for the courses they teach, as a small table on
          their home page card and at the top of each ranking page: the{" "}
          <strong>Hiring Target</strong> (the allocation), the{" "}
          <strong>Ranking Target</strong> (twice the allocation, but never more
          than the candidates who expressed interest in the course),{" "}
          <strong>Candidates Ranked</strong> so far and{" "}
          <strong>Rankings Still Needed</strong>. The read-only <em>Courses</em>{" "}
          page that each of their courses offers shows faculty no allocation
          figures: those are not even sent to their browser. Move off Admins
          only once the numbers are mostly final; you can still change an
          allocation afterwards, and faculty see the change immediately. Every
          change of state is recorded in the recruitment&apos;s change history.
          Do this before opening faculty reviews, so faculty know how many
          candidates to rank, and ask them to raise any concerns about their
          targets then.
        </p>

        <h2 className="my-3 h4" id="quarters">
          Quarters
        </h2>
        <p>
          <Link to="/admin/quarters">Quarters</Link> is the UCSB quarter
          calendar as this app has it: one card per quarter with its names, its
          academic year and every date the UCSB API gives for it (first and last
          days of classes and finals, the registration passes, the fee deadline,
          the add deadlines). It is read-only. Opening the page asks UCSB for
          any quarter newer than the latest on file, through the current quarter
          plus one (plus two during Spring, so Summer and Fall are both there),
          and populating the Courses page saves the quarters of its range as
          well. The cards can be sorted newest or oldest first. These dates are
          kept so that a later feature can offer them as fields in the notices
          text, such as the first day of the recruitment&apos;s quarter.
        </p>

        <h2 className="my-3 h4" id="budget">
          Budget for Quarter
        </h2>
        <p>
          <Link to="/admin/budget/selectQuarter">Budget for Quarter</Link> lists
          every quarter that has a recruitment, newest first, with an x under{" "}
          <strong>TA</strong> and under <strong>ULA</strong> for the
          recruitments it has; the quarter links to its budget page. That page
          is where the hiring for the quarter is planned holistically, against
          the money available. The <strong>Costs and funds</strong> table has
          the costs on the left: the estimated cost of one TA per quarter, the
          ULA hourly rate and the estimated hours each ULA works per quarter,
          and under them the estimated cost per ULA per quarter, which is not
          entered but computed, the rate times the hours. On the right are the
          funds: the three budget lines and any other funds available for ASEs,
          such as gift funds. Every box is saved as you type, and an entry that
          is not an amount in dollars and cents is dropped when you leave it;
          the boxes show whole dollars, except the hourly rate and the computed
          cost per ULA, which show cents. The <strong>hiring targets</strong> of
          both recruitments are entered here, beside what has been allocated to
          courses so far; when the two do not agree, the page says so and links
          to that recruitment&apos;s Courses page. The allocations themselves
          are adjusted on the{" "}
          <Link to="#combined-allocations">Combined Allocation page</Link>,
          which the <em>Combined allocations</em> link at the top of the Budget
          page opens. Both pages refresh themselves about every 10 seconds, so
          you can keep them open side by side in two windows: a change made in
          one shows in the other without clicking into it. A refresh never
          replaces what you are typing in a box; if someone changed that figure
          meanwhile, your save brings up <strong>Use theirs</strong> and{" "}
          <strong>Overwrite</strong> (for an allocation, the change is refused
          and the numbers are read again). The enrollment totals and ratios are
          over each recruitment&apos;s own courses, which may differ between TAs
          and ULAs. A new quarter&apos;s budget starts as a copy of the most
          recent earlier quarter&apos;s: its costs, funds and conversion factor,
          and each recruitment&apos;s hiring target from the same type of
          recruitment in that quarter; change whatever differs. At the bottom of
          the page, a closed <strong>Audit Trail</strong> card (&ldquo;Track
          changes to hiring targets&rdquo;) opens to list every change to the
          quarter&apos;s TA and ULA hiring targets, newest first, with who made
          it, the old and new values and the <em>Type</em> of recruitment; the
          same rows appear in each recruitment&apos;s own change history.
        </p>
        <p id="budget-lines" data-testid="HelpAdminsPage-budget-lines">
          The three budget lines are the <strong>unrestricted</strong> temp
          subzero, which may be spent on either TAs or ULAs, and the additional
          temp subzero for <strong>TAs only</strong> and for{" "}
          <strong>ULAs only</strong>, which may be spent only on positions of
          that type; any of the three may be zero in a given quarter. The{" "}
          <strong>other funds available for ASEs</strong>, such as gift funds,
          are a fourth line, counted with the three in the total funds. For
          planning, the restricted money is spent first: the cost of the TAs is
          paid from the TAs-only line, the cost of the ULAs from the ULAs-only
          line, and whatever is left of either cost comes from the unrestricted
          pool. The <strong>Budget</strong> section works this out: the
          anticipated cost of each type is its hiring target times its estimated
          cost per position (for ULAs, the computed rate times hours), the funds
          are the four lines added, and the bottom line is funds minus expenses,
          shown green with a plus sign when there is money to spare, red with a
          minus sign when the plan is over budget, and black when it comes out
          even. All of these are planning figures, shown in dollars and cents
          and not recorded in the change history.
        </p>

        <h2 className="my-3 h4" id="combined-allocations">
          Combined Allocation page
        </h2>
        <p data-testid="HelpAdminsPage-combined-allocations">
          <strong>/admin/allocations/QXX</strong> (for example{" "}
          <em>/admin/allocations/W26</em>) is where a quarter&apos;s enrollment
          estimates and its TA and ULA allocations are edited, side by side. You
          reach it from the{" "}
          <strong>Allocate TA and ULA slots to Courses</strong> button on the
          quarter&apos;s card on your home page (
          <strong>Allocate TA slots to Courses</strong> or{" "}
          <strong>Allocate ULA slots to Courses</strong> when the quarter has
          one recruitment), from the <em>Allocations</em> link of step 3 and the{" "}
          <em>(see allocations)</em> link of step 5 of each recruitment
          card&apos;s diagram, from the <em>Combined allocations</em> link at
          the top of the Budget for Quarter page, and from the pointer on each
          recruitment&apos;s view-only Courses page. Its rows are the courses of
          the TA recruitment and the ULA recruitment together: a section that is
          in both recruitments is one row, found by its enroll code, and a
          section that is in only one has blank cells for the other type. The
          single <strong>Enrollment Estimate</strong> is the section&apos;s one
          estimate for the quarter, kept once and shared by the TA and ULA
          recruitments, and every ratio on the page uses it. It is your own
          estimate of how many students the section will have, the basis for
          allocating positions: type it in the table and it is saved a second
          after the last keystroke, or at once when you leave the box; an empty
          box clears it; and whichever recruitment&apos;s row the page saves it
          under, both recruitments see the same value. For each type that has a
          recruitment the table has <strong>Allocation</strong> (how many TAs or
          ULAs of that recruitment the section gets; a whole number, saved as
          you type it, against the recruitment of that type),{" "}
          <strong>Unrounded Allocation</strong>, <strong>Delta</strong> and the{" "}
          <strong>TA:student</strong> or <strong>ULA:student</strong> ratio, so
          a quarter with only one recruitment shows only that type&apos;s
          columns.
        </p>
        <p data-testid="HelpAdminsPage-combined-allocations-guide">
          Those three columns guide the allocation of each type:{" "}
          <strong>Unrounded Allocation</strong> is how many positions each
          section would get if positions could be split into fractions and were
          shared out by enrollment estimate alone (hover its heading for the
          note); <strong>Delta</strong> is that share minus the allocation,
          green with a plus sign when a section is owed positions and red when
          it has more than its share; and the <strong>TA:student</strong> (or{" "}
          <strong>ULA:student</strong>) <strong>ratio</strong> is the estimated
          students per position, 1:N, a dash when there is no estimate or no
          positions.
        </p>
        <p data-testid="HelpAdminsPage-combined-allocations-columns">
          The table also has the descriptive columns of the Courses pages:{" "}
          <strong>TA Rankings</strong> and <strong>ULA Rankings</strong> (a type
          has one only once its faculty reviews have been opened),{" "}
          <strong>Section</strong>, <strong>Title</strong>,{" "}
          <strong>Instructor</strong>, <strong>Email</strong> (with the copy
          button), <strong>Days</strong>, <strong>Time</strong>,{" "}
          <strong>Room</strong>, <strong>Enrolled</strong>, <strong>Max</strong>{" "}
          and <strong>Status</strong>, and, for a summer quarter,{" "}
          <strong>Summer Session</strong>. A totals row under the table shows{" "}
          <strong>Total Course Count</strong> and the sums of Enrolled, Max,
          Enrollment Estimate and each type&apos;s Allocation. A column that
          starts with TA is not shown when the quarter has no TA recruitment,
          and one that starts with ULA is not shown when it has no ULA
          recruitment. For a section in both recruitments these describe the
          same course, and the TA recruitment&apos;s row is used, or the ULA
          recruitment&apos;s when there is none. <strong>Course Number</strong>{" "}
          is on two lines and just wide enough for the longest CMPSC course
          number, 11 characters (such as CMPSC 190DD); the digits of the numbers
          line up. Each type&apos;s Allocation, Unrounded Allocation and Delta
          headings are stacked, TA or ULA over the other words in smaller type,
          so the columns are narrow. Every heading except Course Number has a
          small <em>hide</em> link, and the <strong>Columns</strong> menu has{" "}
          <em>Show All</em>, <em>Show None</em> and a box for each column except
          Course Number, which is always shown. Your choice is remembered in
          this browser, separately for each quarter; until you make one,
          Section, Title, Email, Days, Time, Room, Status and the rankings are
          hidden.
        </p>
        <p data-testid="HelpAdminsPage-combined-allocations-controls">
          Above the table are two controls.{" "}
          <strong>Set enrollment estimates from: max, actual</strong> sets every
          section&apos;s Enrollment Estimate from the UCSB API&apos;s maximum or
          actual enrollment, in <em>every</em> recruitment of the quarter.{" "}
          <strong>Auto assign TA allocations</strong> and{" "}
          <strong>Auto assign ULA allocations</strong> (each only when the
          quarter has that recruitment; hover one for its note,{" "}
          <em>
            Automatically allocate the N TAs across courses based on enrollment
          </em>
          ) allocate that recruitment&apos;s hiring target across its courses by
          enrollment estimate, after asking you to confirm, since it overwrites
          every allocation of that type and cannot be undone. When there are at
          least as many positions as sections, every section gets at least one,
          and the rest are given out one at a time to the section furthest under
          its share, so that the biggest gap between any section&apos;s
          allocation and its share is as small as it can be. When there are
          fewer positions than sections, each section gets its share rounded,
          then positions are taken from the sections furthest over their share,
          or given to those furthest under it, one at a time until the total is
          exactly the hiring target. The purpose of this feature is to give
          admins a way to make a first-cut allocation based on enrollment, as
          close to fair as the numbers allow; it should not necessarily be
          considered the final allocation. Admins have the flexibility to adjust
          it up or down based on the particular needs of specific courses and
          other relevant factors. The <strong>total hiring target</strong> of
          each recruitment is not entered here: it is on the{" "}
          <Link to="#budget">Budget for Quarter</Link> page.
        </p>
        <p data-testid="HelpAdminsPage-combined-allocations-both">
          When the quarter has <em>both</em> a TA and a ULA recruitment, the
          page also has, at the top, a table of <strong>Cost per TA</strong> and{" "}
          <strong>Cost per ULA</strong> (the estimated cost per TA entered on
          the Budget for Quarter page, and the estimated cost per ULA computed
          there from the ULA hourly rate and hours per quarter) and{" "}
          <strong>TA Cost/ULA Cost</strong>, their ratio, which is empty while
          the cost per ULA is zero. Below it is the{" "}
          <strong>Nominal TA to ULA conversion factor</strong>, which is 3 until
          you change it. It must be greater than zero, and is saved as you type
          it, with the same warning as the Budget page if someone else changed
          it first.{" "}
          <span data-testid="HelpAdminsPage-conversion-factor">
            {CONVERSION_FACTOR_EXPLANATION}
          </span>{" "}
          It is used by the extra <strong>ASE:Student Ratio</strong> column, the
          number of students per TA-equivalent: 1:N, where N is the enrollment
          estimate divided by the TA allocation plus the ULA allocation divided
          by the conversion factor. It is a dash when there is no estimate or
          nothing is allocated.
        </p>
        <p data-testid="HelpAdminsPage-combined-allocations-warning">
          Only one tab or window should edit a quarter&apos;s allocations at a
          time; the page warns when another one, or either recruitment&apos;s
          Edit Courses page, is open (see{" "}
          <Link to="#simultaneous-editing">Simultaneous Editing</Link>). While
          Developer Mode is on, its footer has the Edit Courses page&apos;s fake
          data buttons, acting on both recruitments at once; see{" "}
          <Link to="/help/developer#developer-mode">Developer Mode</Link> on the
          developer help page.
        </p>

        <h2 className="my-3 h4" id="recruitments">
          Recruitments
        </h2>
        <p>
          <strong>Recruitments</strong>, on <Link to="/">your home page</Link>,
          is where each hiring round is run (issue #141 moved it there from the
          Admin menu). <em>Create New Recruitment</em> asks for a quarter, a
          type (TA or ULA), a tentative opening date and a primary consideration
          date; only one recruitment of each type may exist per quarter.
          Creating one launches the job that fills its course list, so the list
          is there without a second step. The recruitments are grouped by
          quarter: one card per quarter, headed by the quarter (for example{" "}
          <em>W26</em>) with three buttons on the same row:{" "}
          <strong>Budget Planning</strong> opens that quarter&apos;s Budget for
          Quarter page, one allocation button opens the quarter&apos;s Combined
          Allocation page, where the TA and ULA allocations are edited side by
          side; its label says which recruitments the quarter has:{" "}
          <strong>Allocate TA slots to Courses</strong>,{" "}
          <strong>Allocate ULA slots to Courses</strong> or{" "}
          <strong>Allocate TA and ULA slots to Courses</strong>; and{" "}
          <strong>Instructor Feedback</strong> opens a table of what instructors
          said about their courses&apos; allocations that quarter, one row per
          course and instructor, beside each course&apos;s current TA and ULA
          allocations. A preferred number shows only when its &ldquo;different
          number&rdquo; box is checked. Every column sorts, every column but
          Course Name can be hidden (this browser remembers which), and the
          Comments column can be dragged wider or narrower, down to 200px.{" "}
          <strong>Enrolled</strong> and <strong>Max Enroll</strong>, the
          section&apos;s enrollment figures from the Budget page, start hidden;
          tick them in the Columns menu to show them between Instructor and
          Alloc Reasonable. A <strong>Totals/Counts</strong> row under a thick
          black line gives the number of courses, how many of them checked each
          box (as k/n), the sum of each allocation column, and the sum of each
          preferred count, where a blank preferred count stands for the current
          allocation. Below it, <em>No Feedback Yet From These Instructors</em>{" "}
          lists each course whose instructor has not checked any box, including
          instructors who never opened the form, with a button that copies their
          emails. Clicking anywhere else on that row closes or opens the
          quarter&apos;s card (the caret at its left shows which it is);
          clicking a button on the row goes to its page and leaves the card as
          it was. The newest quarter starts open and the older quarters closed,
          and this browser remembers each card as you left it. The{" "}
          <strong>Quarters</strong> control above the cards puts the newest or
          the oldest quarter first. Inside a quarter&apos;s card is a nested
          card for each of its recruitments, headed <strong>TA</strong> or{" "}
          <strong>ULA</strong> with its status badges and how many applications
          it has; clicking that row closes or opens just that card. At its right
          are two buttons: an eye that hides the recruitment from students and
          instructors or shows it again (while hidden, it is left off their home
          pages, Upcoming Recruitments included, its pages are refused to them
          and it takes no new applications; an instructor&apos;s quarter with no
          other recruitment in it has no card, and an instructor left with no
          card at all reads that the recruitments for the courses they teach are
          not currently available; hiring staff do not get it either, in their
          Hiring Staff section or on Soft Offer Results; admins see it here in
          the Admin section as before, with a <strong>Hidden</strong> badge on
          its card, but not in the Instructor, Hiring Staff and Student sections
          of their own home page, which show what an instructor, hiring staff
          member or student sees; and the change is in its Change History), and
          the trash icon that deletes the recruitment. Open, the card shows the
          recruitment&apos;s dates, and under the dates the live{" "}
          <Link to="/help/recruitment-steps">Recruitment Steps</Link> diagram
          (collapsed to a one-line summary on older recruitments, expanded on
          the latest TA and ULA recruitments). Its boxes carry the lifecycle
          actions, and the card has Courses, Draft Applications, Applications,
          Make Assignments and View Assignments buttons:{" "}
          <strong>Make Assignments</strong> opens the page where candidates are
          assigned to slots, and <strong>View Assignments</strong> the read-only
          assignments page that admins and faculty share (until they are
          published, admins see the assignments so far under a red note, and
          faculty are told they are not published yet). Apart from them, at the
          right end of the same row, <strong>Change History</strong> opens the
          list of every change made to the recruitment itself (see{" "}
          <a href="#audit-trail">Audit Trail</a> below). In the diagram, step
          3&apos;s <em>Allocations</em> and step 5&apos;s{" "}
          <em>(see allocations)</em> links open the quarter&apos;s{" "}
          <Link to="#combined-allocations">Combined Allocation page</Link>, and
          the same two assignment pages are under steps 8 and 9 as{" "}
          <em>Make Assignments</em> and <em>View Assignments</em>.
        </p>
        <p>The lifecycle actions in the diagram and on the card are:</p>
        <ul data-testid="HelpAdminsPage-recruitment-buttons">
          <li
            id="open-close-applications"
            data-testid="HelpAdminsPage-open-close-applications"
          >
            <strong>Open Applications / Close Applications.</strong>{" "}
            Recruitments do not open or close by themselves on the tentative
            dates; an admin clicks. The first open stamps the actual opening
            date and never overwrites it; each close stamps the actual closing
            date. Applicants may apply only while the status is Open, and may
            edit only until the primary consideration date. Closing keeps every
            application on file, and a closed recruitment can be opened again.
            Each button first asks <em>Are you sure?</em> with a short account
            of what will happen, so a stray click changes nothing. Opening is
            step 2 of the diagram and closing is step 4.
          </li>
          <li id="faculty-reviews" data-testid="HelpAdminsPage-faculty-reviews">
            <strong>Open Faculty Reviews / Close Faculty Reviews.</strong>{" "}
            Faculty can see and rank the candidates for their courses only while
            reviews are Open. Opening asks for the faculty ranking deadline,
            after a short account of what will happen; the box proposes five
            working days (Monday to Friday) from today, which you may change.
            The first opening stamps the review opening date, which is kept if
            reviews are reopened, and <em>Change</em> beside the deadline edits
            it later. Closing also asks first, and warns you if the stated
            deadline has not passed yet; it stops faculty from changing their
            rankings and keeps both dates. Opening and closing, and deadline
            changes, are recorded in the recruitment&apos;s change history.
            Opening is step 6 of the diagram and closing is step 7.
          </li>
          <li>
            <strong>Courses.</strong> The recruitment&apos;s course list: one
            row per lecture of each flagged course offered that quarter, with
            instructor, meeting time, room and enrollment from the schedule.{" "}
            <em>Refresh</em>, in small type just above the table on both the
            view-only and the edit page, re-runs the job: it picks up newly
            flagged courses, refreshes the details, and marks <em>stale</em> any
            lecture it no longer finds; a stale or cancelled lecture is hidden
            from applicants and comes back by itself if a later run finds it
            again. <em>Remove</em> takes a lecture out of the recruitment for
            good (a later Refresh will not put it back), and the toggle shows
            removed rows so one can be restored. Open, upcoming and recently
            closed recruitments are also refreshed automatically every night at
            midnight, and the line beside Refresh says when the course data was
            last updated from the UCSB API. Enrollment estimates and allocations
            are not on this page: it points to the{" "}
            <Link to="#combined-allocations">Combined Allocation page</Link>,
            where they are edited for TAs and ULAs together.
          </li>
          <li>
            <strong>Test Application.</strong> The form exactly as an applicant
            for this recruitment sees it, even before it opens. Submitting saves
            a test application that never counts as a real one and is marked as
            such wherever it appears. The button is at the top of the
            Applications page.
          </li>
          <li>
            <strong>Download Applications as CSV.</strong> Every application to
            the recruitment as a spreadsheet, with the columns for its type (the
            layout is on the CSV formats page). The button is at the top of the
            Applications page; the rankings download,{" "}
            <strong>Download Rankings CSV</strong>, is on the recruitment&apos;s
            card once faculty reviews have been opened.
          </li>
          <li
            id="draft-applications"
            data-testid="HelpAdminsPage-draft-applications"
          >
            <strong>Draft Applications.</strong> The applications students have
            started but not yet submitted, which are not considered until they
            are. A student&apos;s draft appears as soon as they open the form,
            even if they have typed nothing, and is saved as they type, so the
            page always shows what they have so far; the count of drafts is at
            the top. The table has the same columns as the Applications table
            (and hiding or showing a column on one does the same on the other),
            except that there is no <em>Edit</em> column, since an admin may not
            change what a student has written, and <em>Submitted</em> is
            replaced by <em>Last saved</em>. <em>View</em> opens the draft read
            only, with a box for your own comments; the student never sees them.
            When the student submits, the draft leaves this page and your
            comments are copied to the new application&apos;s Admin Comments. A
            draft that goes any other way (for example, its recruitment is
            deleted) takes its comments with it. There is no CSV download of
            drafts, since a draft may be empty or half finished. Drafts show the
            same personal details as applications do, so the same care is asked
            of you. Above the table, when there are drafts, a{" "}
            <strong>Copy emails of draft applicants to clipboard</strong> button
            copies the email address of everyone with a draft, one per line, so
            that a day or two before applications close you can paste them into
            an email reminding those students to log in and submit before the
            primary consideration date, since drafts are not considered. A
            student never has both a draft and a submitted application to the
            same recruitment (one who cancelled may start a new draft). If one
            ever does, which would be a bug, a red <strong>WARNING</strong> at
            the top of this page and of the Applications page lists them, with
            links to the draft and the application.
          </li>
          <li>
            <strong>Applications.</strong> The list of applications, with a
            count that leaves test applications out. Each has a <em>View</em>{" "}
            page (everything the applicant wrote, read-only, plus a box for the
            admin&apos;s own comments) and an <em>Edit</em> page, the same form
            the applicant filled in, for correcting an answer on their behalf;
            every field changed that way goes into the Audit Trail.{" "}
            <span
              id="application-columns"
              data-testid="HelpAdminsPage-application-columns"
            >
              The table shows the id, View, Edit and Name first, then Submitted
              and the other answers, and takes only the width it needs. Every
              column but the first four can be hidden or shown from the{" "}
              <strong>Columns</strong> menu above it (use <em>Show All</em> or{" "}
              <em>Show None</em> at its top to show or hide them all, or click
              the small <strong>hide</strong> link at the top right of a
              column&apos;s heading), which lists every answer on the form for
              that recruitment&apos;s type (TA or ULA); the columns the table
              has always had start shown and the rest start hidden, and the
              choice is kept for that recruitment, for all admins. Only the ULA
              form asks about availability, so the <em>Lecture</em>,{" "}
              <em>Discussion</em> and <em>Availability</em> columns for each
              choice (1st and 2nd) are on ULA tables only. The long text columns
              (Other Courses of Interest, Topic Proficiencies, Interests,
              Previous Experience, Anything Else, Post-Application Comments and
              Admin Comments) are wide, 400 pixels to start with. Drag the thin
              bar at the right edge of such a heading to widen or narrow the
              column (never narrower than 200 pixels; there is no upper limit),
              or tab to the bar and press the left and right arrow keys. The
              widths last until you reload the page.
            </span>
          </li>
          <li>
            <strong>Assignments.</strong> The faculty rankings of every real
            applicant side by side, one column per lecture, with a{" "}
            <em>Tentative Assignment</em> dropdown on each row for pencilling
            the applicant into a lecture; the{" "}
            <a href="#assignments">Assignments</a> section below has the
            details. The card&apos;s <strong>Make Assignments</strong> button
            opens it, as does step 8 of the diagram.
          </li>
          <li>
            <strong>View Assignments.</strong> The read-only assignments page
            that admins and faculty share, with its two CSV downloads (see{" "}
            <a href="#publish-assignments">publishing</a> above). The
            card&apos;s <strong>View Assignments</strong> button and step 9 of
            the diagram open it. Until <em>Publish Assignments</em> has been
            clicked at the top of the Assignments page, admins see the
            assignments so far under a red <em>Not published yet</em> note, and
            faculty are told only that the assignments are not published yet.
            Once published, the page opens with the{" "}
            <a href="#instructor-release-notices">
              Notices for releasing TA/ULA Assignments to Instructors
            </a>{" "}
            text from the settings page of its type, until the students have
            been told: until the results are{" "}
            <a href="#release-results">released to applicants</a> (step 10) or,
            for a ULA recruitment, until soft offers are released.
          </li>
          <li id="soft-offers" data-testid="HelpAdminsPage-soft-offers">
            <strong>Release Soft Offers.</strong> On a ULA recruitment&apos;s
            card only, and only once hiring decisions are released. It asks for
            a deadline (the box proposes 5:00 pm Pacific five days from today,
            which you may change) and warns, in red, if no Soft Offer Notices
            text has been saved under ULA App Settings or if hiring decisions
            are tentative because applications or faculty ranking have been
            reopened. Releasing makes the recruitment&apos;s soft offers
            available to its assigned ULA applicants, who are asked to answer by
            the deadline; it records the moment and the deadline in the Change
            History. Once released, <strong>Soft Offer Results</strong> takes
            the button&apos;s place and opens a page with the release time, the
            deadline (and <strong>Change Deadline</strong>, recorded in the
            Change History too), the counts, and one row per assigned ULA as on
            the one-row-per-ULA assignments table plus Offer Status (Proceed,
            Declined or blank), Offer Response Date/Time (marked
            &ldquo;(late)&rdquo; after the deadline) and the applicant&apos;s
            Comments; an answer given for a lecture the applicant no longer
            holds reads &ldquo;Proceed (for CMPSC 8)&rdquo;, and answers from
            applicants no longer assigned at all are listed in a second table.
            Above the table, <strong>Copy Soft Offer Emails</strong> has four
            buttons that copy the assigned ULAs&apos; emails to the clipboard,
            one per line: <em>All</em>, <em>Responded &ldquo;Proceed&rdquo;</em>
            , <em>Responded &ldquo;Declined&rdquo;</em> and <em>No Response</em>{" "}
            (an answer for a lecture the applicant no longer holds counts as no
            response, as in the counts; a button with nobody to copy is greyed
            out). <strong>Download CSV</strong> saves the table with every
            column, and the <strong>Columns</strong> menu hides and shows any
            column but First name and Last name (each hideable heading has a
            small <em>hide</em> link too); the choice is kept in your browser
            for every recruitment&apos;s results, and the second table follows
            it. Five columns for the financial office staff (Perm number, Prev
            LA Qtrs, Expected grad date, Other Campus Job? and Employee ID
            number, between Email and Course assignment) start hidden until you
            show them. Nine more columns are that staff&apos;s own
            hiring-tracking fields, shown by default for admins and hiring staff
            alike and hideable like the others: <em>Funding</em>, right after
            Course assignment, a dropdown of the abbreviations from{" "}
            <a href="#funding-sources">Funding Sources</a> (the explanation is
            the tooltip); and, after Comments, Formal Offer Sent, Formal Offer
            Accepted, New Hire form done (or not needed), Other Campus Job FLSA
            conflict found, Other Campus Job FLSA conflict resolved, In UCPath,
            I-9 Complete and Staff Comments. Six of those are checkboxes that
            remember when they were ticked: the date (<em>mm/dd/yy</em>) and
            time (<em>h:mm AM/PM</em>), Pacific, appear under the box; unticking
            clears them, and ticking again records a new time. New Hire form is
            a dropdown (blank, Done or Not needed) with the same stamp under it,
            and Staff Comments is a text box that saves when you leave it (or
            press Ctrl+Enter or Cmd+Enter). Every change is saved at once, and
            admins and hiring staff may both make them. Sorting a stamped column
            puts the unticked (or blank) rows together and orders the rest by
            their time; New Hire form sorts by its value, then its time. The CSV
            is laid out for that staff: it always has those five, Course
            assignment in the fixed-width form that sorts in course order, the{" "}
            <em>Funding</em> column after it with the chosen abbreviation, the
            comments headed <em>Student Comments</em>, and the hiring-tracking
            columns at the end with their values: a checkbox as Yes or blank,
            and each stamped field followed by its Date/Time column. The
            Comments column can be dragged, by the handle at the right edge of
            its heading, between 200px and 80% of the window&apos;s width.
            Admins and <a href="#hiring-staff">hiring staff</a> only: the page
            holds the applicants&apos; comments. Soft offers are optional and
            not a step of the diagram.
          </li>
          <li id="release-results" data-testid="HelpAdminsPage-release-results">
            <strong>Release Results to Applicants.</strong> Step 10 of the
            card&apos;s diagram. Until it is done, an applicant who was not
            offered a position sees nothing about the outcome, and their
            application seems to stay pending. Releasing the results tells every
            applicant of the recruitment at once: an applicant offered a
            position sees it on their home page card (the course, the
            lecture&apos;s days and times, its discussion sections, and the
            instructor with their email where it is known), and everyone else
            sees <em>No offer</em>; the status on their application page says
            the same. A ULA applicant offered a position already sees it in
            their soft offer, so for a ULA recruitment the results can be
            released only after the soft offers, and the release adds{" "}
            <em>No offer</em> for the others. Releasing needs the hiring
            decisions released (step 9) first. The confirmation box shows, with
            real applicants of the recruitment, each kind of card before and
            after, and how many applicants will see each. Releasing also takes
            down the notice at the top of the instructors&apos; View Assignments
            page, since the students have now been told; the box shows that
            notice&apos;s text. Once released, step 10 shows a green check and
            the date, and opening it again offers{" "}
            <strong>Hide Recruitment Outcomes</strong>, which puts everything
            back as it was (the notice included). There is no need to hide the
            outcomes to keep working: an assignment made or changed afterwards
            is seen by the applicant at once (and, for a ULA, shows a soft
            offer). The outcomes are released or hidden for the whole
            recruitment, never one applicant at a time. Releasing and hiding are
            recorded in the Change History.
          </li>
          <li id="change-history" data-testid="HelpAdminsPage-change-history">
            <strong>Change History.</strong> Every change to the recruitment
            itself, newest first: when it was created, each time applications or
            faculty reviews were opened or closed, each date or setting that
            changed, and (<em>Changed By</em>) who made the change. The button
            is at the right end of the card&apos;s row of buttons, apart from
            the others, and opens the recruitment&apos;s own Change History
            page, which shows the recruitment&apos;s row above the list and has
            a page-size control and Previous and Next buttons. Changes to
            individual applications are not here but in the{" "}
            <a href="#audit-trail">Audit Trail</a>.
          </li>
          <li>
            <strong>Delete.</strong> Removes the recruitment, its course list
            and every application to it, after a warning that says how many
            applications that is.
          </li>
        </ul>

        <p id="hidden-applications" data-testid="HelpAdminsPage-hidden">
          <strong>Hiding an application.</strong> When an applicant should no
          longer be considered, for instance one who is now known to be a GSR,
          use the <strong>Hide</strong> button on their row of the Applications
          page. The application moves to the{" "}
          <strong>Hidden Applications</strong> list at the bottom of that page,
          where <strong>Unhide</strong> moves it back. A hidden application
          stays on file, and still counts in the number on the
          recruitment&apos;s card and at the top of the Applications page, but
          faculty no longer see it among the candidates they rank, and it is
          left out of the Assignments page, the published assignments and the
          rankings CSV. Its rankings and any tentative assignment are kept, so
          they return if it is unhidden. Hiding and unhiding are recorded in the
          Audit Trail (field <em>hidden</em>), and the applications CSV has a{" "}
          <em>hidden</em> column. The applicant is not told.
        </p>

        <p
          id="cancelled-and-new"
          data-testid="HelpAdminsPage-cancelled-and-new"
        >
          <strong>An applicant who cancelled and applied again.</strong> While
          applications are open, an applicant who cancelled may choose{" "}
          <em>Create a new application</em>, which turns the cancelled
          application back into a draft with its answers (not the reason for
          cancelling) and removes the cancelled row, so the applicant then has a
          draft and no application. Your comments on the application move to the
          draft and come back when it is submitted; the faculty&apos;s rankings
          of the cancelled application are removed with it, and its audit trail
          is kept. Applicants who started again before this button existed may
          still have a cancelled row beside the live one, so the same email
          address can appear twice: the earlier row (lower id) has the status
          CANCELLED and the later one is the live application. Only the live one
          is counted, ranked and assigned: the cancelled row is left out of the
          Assignments page, the rankings and their CSV, and the number of
          applications under the Applications step. The count on the
          recruitment&apos;s card is of applicants, so a person who cancelled
          and applied again counts once. Faculty see a person under
          &ldquo;Cancelled applications&rdquo; only while they have no live
          application.
        </p>

        <h2 className="my-3 h4" id="ta-app-settings">
          TA App Settings
        </h2>
        <p>
          <Link to="/admin/settings/ta">TA App Settings</Link> holds the lists a
          TA applicant chooses from: the <strong>Majors</strong> list and the{" "}
          <strong>Topics</strong> list (the areas each applicant rates themself
          in). Each list can be edited one entry at a time, or downloaded and
          uploaded as a CSV in the same shape. Changes take effect immediately
          for new applications and never alter ones already submitted.
        </p>
        <p>
          The <strong>Notices, Terms and Conditions</strong> card is the text
          every TA applicant must agree to before submitting. It is written in{" "}
          <a href="#markdown">Markdown</a> with a live preview, filled in for
          the quarter chosen above the editor (by default the quarter after the
          current one); each save is kept as a new version, and each application
          records which version its applicant agreed to. A field the preview
          does not recognise is shown in red, with a note under the preview.
        </p>
        <p id="notice-fields" data-testid="HelpAdminsPage-notice-fields">
          The text can carry fields that are filled in for each applicant from
          their recruitment: its quarter, its primary consideration date, and
          every date of that quarter from the Quarters calendar. They are all
          listed, with examples, on{" "}
          <Link to="/help/notice-fields">Help &rarr; Notices Fields</Link>.
        </p>
        <p
          id="instructor-release-notices"
          data-testid="HelpAdminsPage-instructor-release-notices"
        >
          The{" "}
          <strong>Notices for releasing TA Assignments to Instructors</strong>{" "}
          card holds the text shown at the top of a TA recruitment&apos;s
          read-only <strong>View Assignments</strong> page once its hiring
          decisions have been released to instructors but before the students
          have been told: by default, a warning that the placements are
          tentative and that instructors must not contact students until Maritza
          says they have been notified. It is edited like the notices, in
          Markdown with a live preview, and every save is a new version; it has
          no fields to fill in, so a <code>$&#123;quarter&#125;</code> is shown
          as written. The students of a TA recruitment are told outside this
          app, so the notice stays for as long as the assignments are published;
          ULA App Settings has the same card for ULA recruitments, whose notice
          comes down when soft offers are released.
        </p>
        <p>
          The <strong>Import Legacy TA Applications</strong> card loads a CSV
          exported from the old PHP application into a recruitment, for the
          history of past applicants; its format is on the CSV formats page.
        </p>

        <h2 className="my-3 h4" id="ula-app-settings">
          ULA App Settings
        </h2>
        <p>
          <Link to="/admin/settings/ula">ULA App Settings</Link> is the same for
          the ULA form: its <strong>Majors</strong>, <strong>Topics</strong> and{" "}
          <strong>Interests</strong> lists (the areas of ULA work each applicant
          rates their interest in), the ULA notices, terms and conditions (with
          the same <a href="#notice-fields">fields</a> available), and the
          import of the old ULA Google Form&apos;s response sheet.
        </p>
        <p data-testid="HelpAdminsPage-soft-offer-notices">
          Its <strong>Soft Offer Notices</strong> card holds the text a ULA
          applicant who has been assigned to a course reads when soft offers
          have been released (an optional, ULA-only step after hiring decisions
          are released), above the question whether to proceed to a formal offer
          or to decline. It is edited like the notices, with the same fields and
          preview, and every save is a new version, so a response can always
          show the exact text its applicant read. Until a version is saved, a
          soft offer shows the course details and the question alone.
        </p>
        <p data-testid="HelpAdminsPage-ula-instructor-release-notices">
          Its{" "}
          <strong>Notices for releasing ULA Assignments to Instructors</strong>{" "}
          card is the ULA counterpart of the{" "}
          <a href="#instructor-release-notices">TA card of the same name</a>:
          the text at the top of a ULA recruitment&apos;s View Assignments page
          from the release of its hiring decisions until its soft offers are
          released, by default a warning not to contact students until the ULA
          program directors say they have been notified.
        </p>

        <h2 className="my-3 h4" id="instructor-feedback-settings">
          Instructor Feedback Settings
        </h2>
        <p data-testid="HelpAdminsPage-instructor-feedback-settings">
          <Link to="/admin/instructorFeedbackSettings">
            Instructor Feedback Settings
          </Link>{" "}
          holds the <strong>Notes on TA/ULA tradeoffs</strong> that instructors
          can open under the form where they give feedback on each course&apos;s
          TA and ULA allocation. It is edited as the notices are: in{" "}
          <a href="#markdown">the same Markdown</a> with a live preview, filled
          in for a quarter chosen above the editor (by default the newest
          quarter with a recruitment), and each save is kept as a new version,
          listed with who saved it and when. Instructors always see the newest
          version. The text can carry the quarter&apos;s name and dates, as the
          notices can, and three fields of its own, the quarter&apos;s estimated
          cost of a TA, of a ULA and the ratio of the two, each &ldquo;not yet
          set&rdquo; until the quarter&apos;s budget has it. They are listed,
          with the text the notes started with as an example, on{" "}
          <Link to="/help/instructor-feedback-fields">
            Help &rarr; Instructor Feedback Fields
          </Link>
          . Above the notes, the checkbox{" "}
          <strong>
            Ask faculty for feedback on TA/ULA allocations after both have been
            released to instructors
          </strong>{" "}
          turns the whole feedback section of every course on the
          instructors&apos; home page on or off; it is saved when clicked, and
          is checked unless an admin unchecks it. While it is unchecked,
          instructors see no waiting message, form or notes, and cannot save
          feedback, but what they gave before is kept.
        </p>

        <h2 className="my-3 h4" id="markdown">
          Markdown
        </h2>
        <p data-testid="HelpAdminsPage-markdown">
          The Notices, Terms and Conditions text on the TA and ULA App Settings
          pages is written in Markdown, a plain-text way of marking up
          formatting, and rendered for applicants (and in the editor&apos;s
          preview) with GitHub-flavoured Markdown. The basics: a line starting
          with <code># </code> is a heading (<code>## </code> a smaller one);{" "}
          <code>*emphasis*</code> is italic and <code>**strong**</code> is bold;
          lines starting with <code>- </code> make a bulleted list and with{" "}
          <code>1. </code> a numbered one;{" "}
          <code>[text](https://example.com)</code> makes a link; a blank line
          starts a new paragraph, and a line starting with <code>&gt; </code> is
          a quotation. Tables are written with <code>|</code> between the cells.
          The editor&apos;s toolbar inserts each of these for you; the fields
          such as <code>{"${quarter}"}</code> are described under{" "}
          <Link to="/help/notice-fields">Help &rarr; Notices Fields</Link>.
        </p>

        <h2 className="my-3 h4" id="legacy-ta-application">
          Legacy TA Application
        </h2>
        <p>
          <Link to="/admin/legacy-ta-application">Legacy TA Application</Link>{" "}
          shows the old PHP app&apos;s TA form, as it was, for comparison with
          the new one. Nothing on it is live.
        </p>

        <h2 className="my-3 h4" id="audit-trail">
          Audit Trail
        </h2>
        <p>
          <Link to="/admin/audittrail">Audit Trail</Link> is every change an
          admin has made to a field of a student&apos;s application through the
          Edit page: which application, which field, the value before and after,
          and (<em>Edited By</em>) the email of the admin who made the change.
          It is paged and can be sorted by any column; a long value is cut short
          with a <em>[See value]</em> link that shows the whole thing. The trail
          for one application is also shown on that application&apos;s View
          page. A recruitment&apos;s own changes (its creation, opening, closing
          and dates) are not here: they are on its own Change History page,
          opened by the <strong>Change History</strong> button at the right end
          of its card&apos;s row of buttons on the home page, with the same{" "}
          <em>Changed By</em> column. Changes made before the email was recorded
          show that column blank. Its times, like every date and time on this
          site, are Pacific Time.
        </p>

        <h2
          className="my-3 h4"
          id="simultaneous-editing"
          data-testid="HelpAdminsPage-simultaneous-editing"
        >
          Simultaneous Editing
        </h2>
        <p data-testid="HelpAdminsPage-simultaneous-editing-refresh">
          If you, or another admin, is editing the same thing at the same time,
          you may get a warning on some pages, such as the draft application
          form. For a recruitment&apos;s settings and its Recruitment Steps
          (whether applications are open or closed, the faculty review dates,
          allocation visibility, whether assignments are published, and which
          boxes have a green check) there is <strong>no warning</strong>.
          Instead the page <strong>refreshes by itself</strong>, without
          reloading, about every 5 seconds (somewhere between 2 and 8, chosen at
          random each time). When another admin opens or closes something, you
          see it on its own within a few seconds, and so do instructors and
          students, about every 15 seconds.
        </p>
        <p data-testid="HelpAdminsPage-simultaneous-editing-admin-pages">
          The same is true of the <strong>Instructors</strong> page and the{" "}
          <strong>view-only Courses page</strong>: they refresh by themselves
          every few seconds, so an instructor added, removed or given a catalog
          name by another admin, or a course added, removed or changed on the
          edit page, appears on its own. There is no warning for these pages. A
          catalog name you are in the middle of choosing is not replaced. The
          Courses <strong>edit page</strong> does not refresh by itself; it
          warns instead (see below).
        </p>
        <p data-testid="HelpAdminsPage-simultaneous-editing-safe">
          <strong>What is safe.</strong> A click made in the few seconds before
          a refresh still reaches the server, which judges it: closing
          applications that are already closed changes nothing, and a step whose
          prerequisites are not met is refused. If a confirmation window is open
          for something that has just been done by someone else, it closes
          itself and tells you, and nothing is changed. A date you are typing is
          never replaced by a refresh.
        </p>
        <p data-testid="HelpAdminsPage-simultaneous-editing-ranking">
          If you, or another admin, or an instructor, is ranking the same course
          at the same time, you may get a warning that looks like this:
        </p>
        <MultipleTabsBanner
          others={EXAMPLE_OTHERS}
          noun="ranking"
          announce={false}
          testId="HelpAdminsPage-simultaneous-editing-example"
        />
        <p data-testid="HelpAdminsPage-simultaneous-editing-meaning">
          <strong>What it means.</strong> The rankings of the same course are
          open somewhere else: in another tab or window of this browser, on
          another device, or in the browser of someone else who can rank the
          course. This applies to the Candidate Ranking page, reached from the
          course on the Instructor section of the home page. Everyone ranking
          the course shares one list, so one person&apos;s change can be missed
          by the other. If you go on, the system will refuse a ranking saved
          from a copy of the list that is out of date, and say{" "}
          <em>
            Rankings for this course changed while you were editing; your change
            has not been saved.
          </em>{" "}
          The table is then read again, what you typed stays in its box, and you
          can press <strong>Save again</strong> once you have seen the new
          rankings. Rankings of a <em>different</em> course never cause a
          warning, even if the same person ranks both, and a page that only
          shows rankings (read-only) never warns.
        </p>
        <p data-testid="HelpAdminsPage-simultaneous-editing-modal">
          <strong>The question.</strong> The tab or window you opened{" "}
          <em>last</em> also asks what you want to do, in a box that covers the
          page until you answer. The one you opened first only shows the
          warning, so that it never interrupts you while you are typing. The box
          says who already has the ranking open, such as &ldquo;You and
          fay@ucsb.edu (Fay Faculty) already have this ranking open for editing
          in other windows or tabs.&rdquo; It offers three choices:
        </p>
        <ul data-testid="HelpAdminsPage-simultaneous-editing-choices">
          <li>
            <strong>Leave this page</strong> takes this tab or window to the
            home page. Your rankings are safe in the other one.
          </li>
          <li>
            <strong>
              Wait for the other tabs or windows to close, then resume here
            </strong>{" "}
            keeps the page covered. When the other tabs or windows are closed,
            the box closes by itself within a few seconds and you can carry on
            here.
          </li>
          <li>
            <strong>Continue anyway</strong> closes the box and keeps the
            warning on the page. Use it only if you are sure that the other copy
            will not be used to rank as well. The box does not come back.
          </li>
        </ul>
        <p data-testid="HelpAdminsPage-simultaneous-editing-ranking-todo">
          <strong>What to do.</strong> Close all the other tabs or windows that
          have this course&apos;s rankings open, and keep just one, or agree
          with the other person on who ranks this course. The warning goes away
          on its own within a few seconds after the others are closed, or in up
          to about twenty seconds if one of them could not say that it was
          leaving, such as when a computer lost its network connection.
        </p>
        <p data-testid="HelpAdminsPage-simultaneous-editing-application">
          <strong>Editing a student&apos;s application.</strong> If you, or
          another admin, is editing a student&apos;s application on the Edit
          Application page, and the student (or another admin) has the same
          application open, you may get a warning. When the student has it open,
          it says so, such as &ldquo;chris@ucsb.edu (Chris Student) already has
          this application open for editing. We recommend that you wait a few
          minutes or ask them to close it.&rdquo; When another admin has it
          open, it says &ldquo;We recommend that only one admin edits this page
          at a time.&rdquo; The student sees your name, and is asked to close
          their window and try again in a few minutes. If you save after the
          application has been saved by someone else since you opened it, the
          system refuses your save, says so, and offers <em>Reload</em>.
          Applications of different students never cause a warning.
        </p>
        <p data-testid="HelpAdminsPage-simultaneous-editing-assignments">
          <strong>The Assignments page.</strong> The whole Assignments page of
          one recruitment counts as one thing, because the counts under each
          lecture only mean something together. Only one tab or window, and one
          admin, should have it open at a time. If you open it in a second tab
          or window, or another admin has it open, you get a warning that looks
          like this:
        </p>
        <MultipleTabsBanner
          others={EXAMPLE_OTHERS}
          noun="assignments page"
          audience="admin"
          announce={false}
          testId="HelpAdminsPage-simultaneous-editing-assignments-example"
        />
        <p data-testid="HelpAdminsPage-simultaneous-editing-assignments-detail">
          The tab or window opened <em>last</em> also asks the same question as
          for rankings (<strong>Leave this page</strong>, wait, or continue
          anyway), and the warning only appears for the Assignments page of the{" "}
          <em>same</em> recruitment. If something changes while you are working,
          such as another admin&apos;s assignment, publishing the assignments or
          an applicant cancelling, your next change is not made and you see
          &ldquo;Assignments changed while you were working. The page has been
          refreshed; please check the placement and try again.&rdquo; The page
          already shows the up-to-date assignments, so check them and choose
          again if the move still makes sense. Your click is not repeated for
          you.
        </p>
        <p data-testid="HelpAdminsPage-simultaneous-editing-budget">
          <strong>The Budget for Quarter page.</strong> One quarter&apos;s
          budget counts as one thing. If another admin has the same
          quarter&apos;s budget open, or you have it open in a second tab or
          window, you get a warning that looks like this:
        </p>
        <MultipleTabsBanner
          others={EXAMPLE_OTHERS}
          noun="budget page"
          audience="admin"
          announce={false}
          testId="HelpAdminsPage-simultaneous-editing-budget-example"
        />
        <p data-testid="HelpAdminsPage-simultaneous-editing-budget-names">
          It names the other people who have it open, up to three and then
          &quot;and 2 others&quot;. If the other copy is your own, in another
          tab or window, it says &quot;You are also editing this budget page in
          another tab or window.&quot;, and if both are open it says &quot;You
          and phtcon@ucsb.edu (Phill Conrad) are also editing this budget page
          in other windows or tabs.&quot; Two admins on different quarters never
          see it. Every box saves as it is typed, so without the warning the
          last save would win and the earlier one would be lost without anyone
          noticing. The tab or window opened <em>last</em> also asks the same
          question as for rankings (<strong>Leave this page</strong>, wait, or{" "}
          <strong>Continue anyway</strong>), and says &quot;already has&quot;
          instead of &quot;is also editing&quot;.
        </p>
        <p data-testid="HelpAdminsPage-simultaneous-editing-budget-conflict">
          <strong>If a save is refused.</strong> When a figure was changed by
          someone else after your page last showed it, your save is not made.
          The page keeps what you typed and says, for example, &quot;The
          TAs-only budget was changed in another tab or window. It is now
          $45,000.00; you entered $40,000.00.&quot; The page then shows what is
          stored. Choose <strong>Use theirs</strong> to keep what is stored and
          drop what you typed, or <strong>Overwrite</strong> to save what you
          typed over it. This applies to the budget lines (the three temp
          subzero lines, the estimated cost per TA, the ULA hourly rate, the
          hours per ULA and the other funds for ASEs) and the two hiring
          targets. The <strong>TA to ULA conversion factor</strong>, which is
          changed on the Combined Allocation page, is counted separately from
          the three budget lines: a change to it there never refuses a budget
          line here, and a change to a budget line here never refuses the factor
          there. Only a change to the <em>same</em> figure is refused.
        </p>
        <p data-testid="HelpAdminsPage-simultaneous-editing-courses">
          <strong>The Courses pages.</strong> A recruitment&apos;s Courses page
          comes in two forms. The <strong>view-only</strong> page is the one you
          get when you open it: nothing on it can be changed, and any number of
          tabs or windows may show it, for you or for other admins, without any
          warning. Its <strong>Edit</strong> button, beside the words
          &ldquo;Click Edit to: add a lecture by enroll code, remove a course,
          or release allocations to faculty&rdquo;, takes you to the{" "}
          <strong>edit page</strong>, where you use those controls; it has a
          link back to the view-only page. The estimated enrollments and the
          allocations are edited on the Combined Allocation page, which counts
          as a tab of this edit page (below). Only <em>one</em> tab or window
          should have a given recruitment&apos;s edit page open at a time, and
          edit pages of different recruitments never warn each other. If another
          admin, or another tab of yours, has the same edit page open, you get a
          warning that looks like this:
        </p>
        <MultipleTabsBanner
          others={EXAMPLE_OTHERS}
          noun="page"
          audience="admin"
          announce={false}
          testId="HelpAdminsPage-simultaneous-editing-courses-example"
        />
        <p data-testid="HelpAdminsPage-simultaneous-editing-courses-meaning">
          The course list and the allocations only make sense together, so a
          copy that is out of date can leave a total that no longer matches the
          hiring target; that is why the edit page and the Combined Allocation
          page warn about each other. If you go on and change an allocation on
          the combined page, the system refuses a change made from a copy that
          is out of date, tells you, and reads the numbers again; whatever you
          typed there is lost. The tab or window opened <em>last</em> also asks
          the same question as for rankings, and says &ldquo;already has&rdquo;
          instead of &ldquo;is also editing&rdquo;; there{" "}
          <strong>Leave this page</strong> takes you to the view-only Courses
          page. To look at the numbers without risk, use the view-only page in
          as many tabs as you like.
        </p>
        <p data-testid="HelpAdminsPage-simultaneous-editing-combined">
          <strong>The Combined Allocation page.</strong> The{" "}
          <Link to="#combined-allocations">Combined Allocation page</Link> edits
          the same allocations and estimates as the edit pages of the
          quarter&apos;s TA and ULA recruitments, so it counts as having{" "}
          <em>both</em> of those edit pages open. If another admin, or another
          tab of yours, has the combined page of the same quarter open, or the
          edit page of either of its recruitments, you get a warning that looks
          like this, and so do they:
        </p>
        <MultipleTabsBanner
          others={EXAMPLE_OTHERS}
          noun="quarter's allocations"
          audience="admin"
          announce={false}
          testId="HelpAdminsPage-simultaneous-editing-combined-example"
        />
        <p data-testid="HelpAdminsPage-simultaneous-editing-combined-meaning">
          It names everyone who has either recruitment&apos;s allocations open,
          each person once. The tab or window opened <em>last</em> is asked the
          same question as for rankings; on this page{" "}
          <strong>Leave this page</strong> takes you to the quarter&apos;s
          Budget page. A refused change is handled as on the edit pages: the
          system tells you, reads the numbers again, and what you typed there is
          lost. The <strong>Nominal TA to ULA conversion factor</strong> is a
          budget figure, not an allocation, and is guarded the Budget
          page&apos;s way instead: if someone else changed it first, your save
          is not made and you choose <strong>Use theirs</strong> or{" "}
          <strong>Overwrite</strong>. The factor is counted separately from the
          three budget lines of the Budget page, so only another change to the
          factor itself is refused this way; a budget line changed on the Budget
          page meanwhile is not. Having the Budget page open does not by itself
          cause this warning, nor does the combined page cause the Budget
          page&apos;s.
        </p>
        <p data-testid="HelpAdminsPage-simultaneous-editing-todo">
          <strong>What to do.</strong> If a page looks out of date (for example
          the computer was asleep, or the tab was in the background, where
          nothing is refreshed), switch back to it and it updates at once, or
          reload the page.
        </p>
      </div>
    </BasicLayout>
  );
}
