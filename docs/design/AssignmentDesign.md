# proj-ta-apply Assignment phase design

* The InitialDesign.md document only dealt with the design of the application process.
* The ReviewDesign.md document dealt with the phase where faculty review and rank applications.

> **Where these features live now (issue #358).** Increments 1 to 3 below were built on the
> RecruitmentCourses page as written. Since issue #358 the enrollment estimates, the "Set enrollment
> estimates from: max, actual" buttons, the Allocation, Unrounded Allocation, Delta and TA:student
> ratio columns and the "Auto assign TA allocations" button are on the **Combined Allocation page**,
> `/admin/allocations/QXX`, for a quarter's TA and ULA recruitments together; the total hiring
> target is entered on the Budget for Quarter page (and still at the top of the Recruitment Courses
> edit page). The algorithm and the field meanings below are unchanged; see
> `AdminUserInterfaceDesign.md`.
  
We now need to consider the Assignment Phase, where admins assign candidates to 
positions based on faculty rankings, and the need to cover all of the courses.

Since part of this involves money, let's make an initial blanket statement
that all quantities that are dollar amounts should be formatted as dollar amounts,
hown as dollar amounts with dollars and two decimal places for cents.

# Increment 1: Ability for Admin to assign target numbers to hire.

There should be a field on the recruitment database record called "totalHiringTarget".

This is the total number of either TAs or ULAs that are expected to be hired.

Label it as "Total number of TAs (or ULAs) expected to be hired: "

Change the label based on whether this is TA or ULA recruitment.

Value should be an integer > 0.  Default value is 1.

Allow the admin to update this field at the top of the RecruitmentCourses page.
It will not be visible anywhere else, for now.

Update the database should update as soon as the admin enters or edits the number to another valid value.  If the admin leaves the page with an invalid value,
the old stored value in the database should "come back".

Then, for each course, there should be a field where the admin can enter "allocation", the number of TAs (or ULAs) allocated to be
hired for that course.

As soon as each number is entered, update the RecruitmentCourse table with the number.

Finally, at the top of the recruitment page, just under the place where the admin updates the "Total number of TAs (or ULAs) to be hired",
there should be a read only display of the number allocated so far (a total of the hiring targets for each course), 
and the number of "TA/ULA allocations left to assign". Those two numbers should add up to the target number of TAs to hire.

The number "left to assign" can be negative; in this case, put a message saying that "Please either increase the hiring target,
or reduce the allocations for one more courses".   

The intent is to help guide the Admin make an allocation that adds up to the number in the hiring target.

These changes to the database do not require an audit trail.

# Increment 2: Ability to add enrollment estimates

When bringing up the Recruitment Course page, make a call to the UCSB API for each course and update the data for the course; the main purpose of this 
is to have updated values for maxEnroll and enrollment.

Add a field to the Recruitment Course called "enrollmentEstimate".  

> **As built since issue #363:** the enrollment estimate, and the cached `enrollment` and
> `maxEnroll` figures, are no longer columns of `recruitment_courses`. They live once per section
> per quarter in `budget_courses` (entity `BudgetCourse`, keyed on the quarter and the enroll code,
> many rows to one `Budget`), because a section can be in both the TA and the ULA recruitment and
> must have exactly one estimate. `RecruitmentCourse` still carries the three figures in its JSON,
> as transient fields filled from that table by `BudgetCourseService.attach`, so the API shapes did
> not change. Liquibase changeset `063-create-budget-courses.json` created the table, copied the data
> in (the higher of two disagreeing estimates kept) and dropped the three columns.

On the RecruitmentCourse view for the admins, make this field an integer that can be entered by the Admin.  Data values should be saved within 1-2 seconds
of any change to any of the values.   

There should be a two buttons with the labels "max" and "actual", and they should come after the label text: "Set enrollment estimate from: "
so that it reads, left to right, as "Set enrollment estimates from: [max](#), [actual](#)." 

These buttons will load the enrollment estimates from either the maxEnroll or enrollment fields, respectively.

These changes to the database do not require an audit trail.

# Increment 3: Ability to automatically assign TAs allocations based on enrollment estimates.

Add, to the bottom of the RecruitmentTable, a totals row that shows the totals of "estimatedEnrollment", "maxEnroll" and "enrollment",
and under the list of course names, "Total Course Count: n" where n is the total number of courses.

Add a field to the RecruitmentCourse table called "unroundedAllocation" that is computed as follows, and updated each time a change is made to either the 
(1) totalHiringTarget, or (2) enrollmentEstimate of any course:

unroundedAllocation = hiringTarget * (estimatedEnrollment / totalEstimatedEnrollment )

Put a tooltip that explains: unroundedAllocation is how many TAs the course would receive if TAs could be divided into "fractional bits", and were 
divided based only on estimatedEnrollment.  In reality, one must round up or round down, but this number provides a guide for approaching a fair allocation.

Calculate this as a double, but display it with only one decimal place after the decimal point.  
Always show this, so it is an integer value 1, it shows as 1.0.

Also display a field called allocationDelta that is calculated (no need to store it separately) that shows the difference between the unroundedAllocation and the current
allocation.  This is also a floating point number, displayed with just one decimal point. 
Display positive numbers in green with an actual plus sign in front of them.  Display the number 0.0 (including non zero values that round to 0.0),
in black.  Display negative numbers in red.

Finally, display a field that shows the estimated TA:student ratio.  Stack this column heading so it's not too wide. Display the values
in the format "1:n" where n is the estimatedEnrollment divided by the allocation.

Then, have a button that says: "Auto assign TA allocations".  This button should have a tooltip that says: 

"Automatically allocate the ${totalHiringTarget} TAs (or ULAs) across courses based on enrollment".

This button should bring up a modal that says: 

> You have requested an automatic allocation based on estimated enrollment.
>
> This will overwrite all values currently in the allocation fields.
> This cannot be undone.
> 
> Are you sure?

Then the two buttons should say: "Yes, overwrite allocations" and "No, keep my current allocations".

If the button is pressed, use this heuristic to come up with a best effort allocation:

1. First, assign every course an allocation by rounding up or rounding down to the nearest integer.
2. Next, if the total number allocated is higher than the totalHiringTarget, find the course with the
   maximum value over all allocationDeltas, and reduce it's allocation by one.  Repeat this process until
   the allocation reaches the totalHiringTarget.

   If the total number allocated is less then that totalHiringTarget, use the dual of this approach;
   that is, find the course with the minimum value among all allocationDeltas, and increase that courses
   allocation by one.  Repeat this process until the allocation reaches the totalHiringTarget.
3. Then return to the page, showing the new allocation targets.

**Revision (issue #257): at least one each.** The rounding heuristic above applies only when there are
more courses (non-removed sections) than the hiring target, since then some courses must get none. When
the number of courses is less than or equal to the hiring target, every course gets at least one, and the
rest are placed to minimize the largest absolute allocation delta over all courses:

1. Give every course an allocation of 1.
2. Repeat until the total is the hiring target: give one more to the course with the largest
   `unroundedAllocation - allocation` (the first in page order on ties).

This greedy method is exactly optimal for "minimize the maximum of |allocation - unroundedAllocation|
subject to every allocation being at least 1 and the total being the hiring target", so no approximation
or heuristic is involved; the proof is in the comments of `MinimaxAllocator`. It runs in O(n * (T - n))
time for n courses and a hiring target of T.

The help pages should explain that the purpose of this features is to give Admins a way to make a first cut
allocation that is based on enrollment, to try to come as close as possible, but that this should not necessarily
be considered the final allocation; Admins have the flexibility to adjust this initial allocation up or down based on a number of factors, 
including the particular needs of specific courses, and other relevant factors.

# Increment 4: Budget Screen

Add a new item to the Admin menu called "Budget for Quarter"

Also add a new database table called "Budget" where the primary key is a quarter code such as "F26".

The "Admin/Budget for Quarter" page brings up a page where the admin is first shown a page /admin/budget/selectQuarter, where they are shown 
a list of quarters for which recruitments are available.  First column is the name of a quarter (e.g. F26), and is a link to the page:
/admin/budget/{qxx} (where qxx is the quarter code, e.g. F26).  The second column is labelled TA and the third column is labelled ULA, and shows an x if there is a recruitment of that type for that quarter.  The table should be sorted from most recent quarter, to least recent quarter.

When the admin navigates to the /admin/budget/{qxx} page, they can enter/update values for the following, which are new database fields to be added to the budget table:

(1) avgCostPerTA: Total estimated average cost in dollars and cents per TA (store this on the TA recruitment; grey out if there is not TA recruitment for that quarter)
(2) avgCostPerULA: Total estimated average cost in dollars and cents per ULA (store this on the ULA recruitment; grey out if there is not TA recruitment for that quarter)

> **Superseded by #388 (2026-11-07).** Items (1) and (2) no longer live on the recruitments. The
> budget row holds `taCostPerQuarter` (the estimated cost per TA), `ulaRateDollarsPerHour` and
> `estimatedHoursPerULAPerQuarter`; the estimated cost per ULA per quarter is the product of the
> last two, computed by the backend and shown read-only. The budget row also holds
> `giftFundsForASEs`, other funds available for ASEs, counted with the three lines below in the
> total funds. The page shows the costs and the funds as one six-column table (costs on the left,
> funds on the right), with every amount as whole dollars except the hourly rate and the computed
> cost per ULA, which show cents. Changeset 067 added the four columns and dropped
> `recruitments.avg_cost_per_position` (one column shared by the TA and the ULA recruitment could
> not serve one type only; every planning figure but the hiring targets now lives on the budget row,
> which #384 will copy from quarter to quarter). The hiring targets stay on the recruitments.
(3) unrestrictedBudget: Total estimated "unrestricted" budget in dollars and cents (to be allocated among TAs and ULAs)
(4) tasOnlyBudget: Total estimated additional "TAs only" budget in dollars and cents (to be used for TAs only)
(5) ulasOnlyBudget: Total estimated additional "ULAs only" budget in dollars and cents (to be used for ULAs only)

Make notes that these three budget lines may include both subzero and/or gift money, and that any of them might be zero in a given quarter.  The idea is that for budgeting purposes, restricted money is spent first, then any additional expense is paid for from the shared pool.  This should be explain *very concisely* directly on the page, with a direct deep link to a longer explanation in the Admin Help pages.

Then, show the totalHiringTarget fields for TAs and ULAs for this recruitment, and make them editable fields.  This allows the admin to adjust the budget in one place, holistically.    Show the total allocations for TAs and ULAs as well, and the differences, and highlight this when the two numbers are not equal, with a message that this will need to be adjusted on the RecruitmentCourses page, and offer deep link(s) to those page(s).

Also show the total estimated enrollment for all of the recruitment courses for TAs and all recruitment courses for ULAs (noting that these may be different, since the two recruitments may cover different courses.)

Show the overall TA:student and ULA:student ratios.

Then, show a section called "Budget".  All amounts here should be shown as dollar amounts with dollars and two decimal places for cents.

On the Expenses side, show all of these, formatted as dollar amounts rounded to whole dollars:

* Row 1: Total anticipated cost for TAs (i.e. totalHiringTarget(TAs) * avgCostPerTA
* Row 2: Total anticipated cost for ULAs (i.e. totalHiringTarget(ULAs) * avgCostPerULA
* Row 3: is deliberately blank
* Row 4: Total anticipated expenses: sum of those two lines

Then, on the Funds side show:

* Row 1: tasOnlyBudget
* Row 2: ulasOnlyBudget
* Row 3: unrestrictedBudget
* Row 4: Total anticipated funds: sum of previous three lines

Then show bottom line: either in red with a minus sign if it is negative, zero in black if it is zero, and green with a + sign, i.e, total funds minus total expenses.

As the Admin updates the inputs to this, the numbers should update in the database immediately, and update the entire display.

These changes to the database do not require an audit trail, since they are for planning purposes only.


# Increment 5: Allow Admin to show or hide allocations on faculty facing pages

Give the admin an option at the top of the RecruitmentCourses page for a recruitment to "Show" or "Hide" the allocations
of TAs and ULAs on the faculty facing pages for the recruitment.

The default is that the allocations are hidden, and the button says: "Show".

The UX element should say either this:

"Allocations of TAs/ULAs per course are currently hidden from faculty."
then the button says: [Show Allocations to Faculty]

OR:

"Allocations of TAs/ULAs per course are currently shown to faculty (though only for their own courses)"
then the button says: [Hide Allocations from Faculty]

When showing the allocations is enabled:

* On the home page, next to each course, include a user interface element that shows the faculty how many TAs or ULAs are allocated to their course
* Also show this allocation at the top of the ranking page. Note that faculty should to rank at least as many candidates as this target, but preferably twice as many.


# Increment 6: Make an assignment page

Add a button to the Admins button panel on the home page under each recruitment called "Assignments"

The starting point for this page is to simply display, in table format, the fields in the CSV file that
is currently part of the application where the admin can download faculty rankings.

Here are the additional features that are needed:

(1) The ability to sort by any column.  When sorting by the columns for the various courses, sort the rankings that are non-empty at the top, followed by all of the empty ones.

(2) The header cell for each course should actually have three values in rows that do not move under it: the total allocation for the course, and the number assigned so far (initially zero), and the number left to assign (which could be negative if the admin has assigned more than the allocation).

(3) There should be a column just to the left of all of the columns for the various courses that has a dropdown in each row for all of the RecruitmentCourses.  The default is blank (for a null value) and all of the other values are the courses in the recruitment.
This field is "tentativeAssignment" and should be stored on the Application row in the database, but NOT yet shown to the student.  It will be shown to the student only at a later stage in the process, when the Admin is ready to move forward from tentative assignments to actual assignments.  It should also NOT be visible to faculty at this stage, only admins.

As tentativeAssignments are made, the values at the top of each course column should update.

Once these features are in place, the CSV download should be modified to include these extra rows and columns.

## How the page names a lecture (issue #355)

The lecture headings, the Tentative Assignment dropdown and the Columns menu all name a lecture
the same way, built by `labelCourses` in `frontend/src/main/utils/assignments.ts`:

* the course number alone, without the subject (`CMPSC     8` is `8`), as the rankings CSV heads
  its columns (`AssignmentsService.headings` on the backend);
* the digits right-aligned in a field of three, so the letters line up as in the UCSB listing
  (`  5A`, `  8`, ` 16`, `130A`, `190DD`);
* the section in parentheses only when the recruitment has more than one section of that course
  (the CSV's rule), with the number padded to five so the parentheses line up too
  (`  8   (0100)`, `  8   (0200)`, `190DD (0100)`).

The labels are shown in a monospace font with their spaces kept (`white-space: pre`); the
dropdown's options use non-breaking spaces, because browsers collapse an option's ASCII whitespace
whatever its CSS. The Tentative Assignment column, its dropdown and every lecture column are sized
to the longest label the rule can produce, `190DD (0100)` (12 characters), not to the longest
label present, so the columns are the same width on every recruitment. The three count lines under
a lecture's name are padded so the numbers line up (`Allocation 1`, `  Assigned 1`, ` To Assign 0`).

### UX tweaks, 2026-11-08 (issue #415)

* The third count line reads `To Assign` (it was `Left`; the rankings CSV's `Left to assign` row
  label is unchanged), and the three count lines are smaller than before (`0.65em`, the
  `course-heading-count` class), small enough that a line such as ` To Assign -10` fits the 100px
  column.
* Every lecture column is a fixed 100px wide (the `course-column` class on its heading and cells,
  passed through OurTable's column `meta.className`), with 3px of horizontal padding instead of the
  table's 16px. The lecture's name at the top of the heading is shown at 80% of the heading size, the
  size of the stacked "Tentative Assignment" heading beside it, so that `190DD (0100)` (12 monospace
  characters, about 92px) still fits on one line.
* In each row, the lecture cell matching the row's `tentativeAssignment` gets the
  `selected-course-assignment-cell` class: `border: 5px solid black`.
* The pastel interest colours are classes (`candidate-course-rank-enthusiastic`,
  `candidate-course-rank-would-consider`, `candidate-course-rank-not-applicable`) that
  `interestDisplay(preference).className` names, instead of inline background colours. All of these
  classes live in `frontend/src/index.css`.

# Increment 7: Allow Admin to publish assignments

When the admin is satisfied that the tentative assignments are final, there should be a button on the RecruitmentCourses page at the very bottom that says: "Publish Assignments".

Clicking this will bring up a modal that says: 

> Proceeding will create a new page that shows the table of Assignments, with all courses, and information about the TAs (or ULAs) hired, and make this available to admins and faculty.  It will also unlock the ability to download a CSV file of assignments to pass off to the financial office to start hiring paperwork.
>
> It is still possible to update assignments after this point, but it's best to wait on this step until most assignments are
> finalized
>
> Proceed? [Yes] [No]

Store the value of this field, assignmentsPublished, on the recruitment.  Boolean, default value false.

When assignments are published, show this as a badge on the Admin and Instructor views, and provide a button labelled "Assignments".

*(Issue #581, 2026-12-11: on the instructor home page the button is "View TA Assignments" or "View ULA Assignments", in the top row of the quarter's card; the page is headed "Tentative {TA/ULA} Assignments for {QXX}"; and both layouts below open in course order. Details in AdminUserInterfaceDesign.md, "Hiring decisions and reopening". The admin card's button has been "View Assignments" since issue #317.)*

It should bring up a read only page visible to both Admins and Instructors.   

On this page, there should be a radio button to select two options: 
* () One Row per course
* () One Row per TA/ULA

The one row per course view should have these columns:
* Course number (e.g. CMPSC 5A)
* Instructor name (in format shown in catalog)
* Instructor email
* TA/ULA 1
* TA/ULA 2
* TA/ULA 3
* etc.

The TA/ULA columns should simply be labelled TA or ULA without the numbers.  The contents should be a single string that is `{FirstName} {LastName} ((emailAddress})`.

The one row per TA/ULA view should have these columns:

* First name
* Last name
* email
* Course assignment (e.g. CMPSC 5A)
* Course instructor (in Catalog format)
* Course instructor email

In addition, for the ULAs, one additional column:

* First time ULA (value is either yes or no, depending on self-reported previous quarters of ULA experience).

There should be buttons: [Download CSV (row per course)] [Download CSV (row per student)]






## How the CSV downloads write a course (issue #584)

A spreadsheet sorts a column of course ids as text, and as text `CMPSC 130A` comes before
`CMPSC 16`, and `CMPSC 8` last. So every CSV download that names a course writes it in one
fixed-width form, in which text order is course order: the subject left-aligned in seven
characters, a space, the number's digits right-aligned in three, then any suffix letters, with
no trailing spaces.

```
CMPSC     8
CMPSC    16
CMPSC   130A
```

This is the form the course tables already store (`UCSBCurriculumService.normalizeCourseId`).
The downloads go through one function, `ApplicationCsvService.courseId`, which applies it to
whatever is on file, so a course written with single spaces comes out the same. Text that is not
a subject and a number is left as it is.

| Download | Columns in this form |
| --- | --- |
| Published assignments, row per course | `Course` |
| Published assignments, row per student, and first time ULAs | `Course assignment` |
| Soft Offer Results | `Course assignment` |
| Rankings CSV | `tentativeAssignment` |
| Admin Assignments page | `Tentative Assignment` |
| Applications | `firstChoiceCourse`, `secondChoiceCourse`, and the courses of `courseInterests` |

Three things are deliberately unchanged:

* The pages. The published assignments page and the Soft Offer Results page show the same rows
  as their downloads but read `CMPSC 8`, as a person writes it; only the CSV differs
  (`PublishedAssignmentsService.csv`, `SoftOffersService.resultsCsv`).
* The lecture column headings of the rankings CSV and the admin Assignments CSV, which stay the
  bare course number (`16`, or `16 (section 0100)`: issues #188 and #475). A heading is not
  sorted. The tentative assignment cells beside them now name the same lecture as
  `CMPSC    16`, or `CMPSC    16 (section 0100)`, with the section under the headings' rule
  (`AssignmentsService.assignmentCells`).
* `priorCoursework` in the applications download, whose course numbers are the applicant's own
  text.

Trailing spaces after the suffix are left off: they change nothing about the order, and a cell
that ends in spaces is easy to mismatch in a lookup.

## Every other application column on demand (issue #574)

The admin Assignments page's Columns menu offers, besides the identity columns the rankings CSV
carries and the lectures, every other answer on the application for the recruitment's type: the
"detail columns", catalogued in `frontend/src/main/utils/assignmentDetails.ts`.

* They reuse the admin Applications page's column catalogue (`applicationColumns.ts`) for their
  labels, TA/ULA split and formatting (enum labels, Yes/No, "First quarter" GPAs), plus two of their
  own: Middle Name (which that page folds into its Name column) and Prior Coursework (which it
  leaves out). A field the Assignments page names itself on the other type of recruitment keeps
  that name ("GPA (Major)", not "GPA in Major"). The Applications page's Cancelled column is left
  out: the page lists no cancelled application.
* They sit between the identity columns and Tentative Assignment, in the order of the application
  form, and whichever of them is already an identity column for the recruitment's type is not
  repeated (the GPAs and Previous ULA Quarters on a ULA recruitment; Class Level on a TA one).
* They start hidden, so the page looks as it always did. The first time the page is opened for a
  recruitment, `useHiddenColumns` writes them to the hidden-columns table together with the marker
  `_defaultsApplied` (the Applications page's marker, under this table's key), keeping whatever the
  admin had hidden already; with the marker on file nothing is written again, so an admin who shows
  every column keeps them shown.
* Their values come from `GET /api/admin/applications/all?recruitmentId=`, read once by the page and
  joined to the rows by application id, so a tentative assignment (which answers with the whole
  page) does not carry every application again. The backend's assignments payload, the rankings
  CSV and the page's Download CSV are unchanged: the CSV keeps the identity columns.
* A shown detail column has the same hide and freeze links as an identity column, and is inside
  the frozen range when the table is frozen through Tentative Assignment.
* The long text answers get the wide, resizable width of issue #342 (`wideColumnProps`), and so
  does Prior Coursework, a list of courses and grades: `priorCoursework` is in `WIDE_COLUMN_IDS`,
  which only this table shows as a column.
* The ULA form's Video Link (`link: true` in the catalogue, `LINK_COLUMN_IDS`) is rendered as an
  anchor to the URL as given, opening in a new tab; a blank stays blank. The accessor is still the
  URL text, so the column sorts.
