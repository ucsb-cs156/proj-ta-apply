# Pacific Time (issues #293, #513)

Every date and time the app shows, accepts or stores is in the app's time zone, whatever zone the
server or the browser is in. The zone is Pacific (`America/Los_Angeles`), UC Santa Barbara's, unless
the one setting that names it says otherwise (see [The one setting](#the-one-setting-issue-513)).
Before issue #293 the deployed server ran in UTC, so every stamp it wrote (`LocalDateTime.now()`,
`@CreationTimestamp`) was UTC wall-clock time, the browser then read those zone-less strings as its
own local time, and "today" on the server rolled over at 4 or 5 p.m. in Santa Barbara.

This document says "Pacific" throughout for the default; read it as "the app's zone" wherever an
instance configures another.

## The rule

| Kind of value | Java | Column | Meaning |
| --- | --- | --- | --- |
| A calendar date a person enters (opening date, deadline, graduation) | `LocalDate` | `DATE` | Has no zone. Shown and compared as entered. |
| A date and time the app records (submitted, edited, created, refreshed) | `LocalDateTime` | `TIMESTAMP` | **Pacific wall-clock time.** Sent to the browser with no zone, shown as it reads. |
| An exact instant (when a user was last online) | `Instant` | `TIMESTAMP WITH TIME ZONE` | Stays an exact instant. Sent with a `Z`, converted to Pacific for display. |
| The UCSB quarter calendar | `LocalDateTime` | `TIMESTAMP` | Copied from the UCSB API, which already gives Pacific times. Not touched. |

"Now" and "today" come from one place on each side: `AppTime` (backend) and
`frontend/src/main/utils/pacificTime.ts`. A frontend test fails if any other file calls
`toLocaleString`, `new Date()` with no argument, `Date.now()`, `Intl.DateTimeFormat`,
`toISOString` or `getTimezoneOffset`.

## Why the date-time columns store Pacific wall-clock time

The issue asks for it, and these columns are already zone-less `TIMESTAMP`s written from the
server's wall clock, so changing what the wall clock is costs no schema change. The cost is that
the hour that repeats when clocks fall back each November (1:00 to 1:59 a.m. happens twice) cannot
be told apart in the column. Nothing computes with these stamps, and the lists order by `id`; the
one place they are ordered is the Audit Trail page when an admin sorts by its Edited column, where
two changes made within the repeated hour could swap. That is accepted for them. A value that is
compared or computed with, rather than displayed, would be stored as an instant instead; that is
why `users.last_online` is left a `TIMESTAMP WITH TIME ZONE`.

## Audit

Every date/time column, who writes it, and what is done to it.

| Column | Written by | Done |
| --- | --- | --- |
| `applications.submitted_at` | `@PrePersist` (was `@CreationTimestamp`) | Pacific; converted |
| `applications.cancelled_at` | `ApplicationsController.cancel` | Pacific; converted |
| `audit_trail.edited_at` | `@PrePersist` (was `@CreationTimestamp`) | Pacific; converted |
| `recruitment_audit_trail.changed_at` | `@PrePersist` (was `@CreationTimestamp`) | Pacific; converted |
| `notice_versions.created_at` | `NoticesController` | Pacific; converted |
| `recruitments.created_at` | `RecruitmentsController.create` | Pacific; converted |
| `recruitments.course_data_last_updated` (`last_populated_at` until #465) | `PopulateRecruitmentCoursesJob`, `RecruitmentCoursesRefreshService` | Pacific; converted |
| `recruitments.allocations_released_at` | `AllocationVisibilityService` | Pacific; converted |
| `recruitments.faculty_review_closed_at` | `RecruitmentsController` | Pacific; converted |
| `recruitments.assignments_published_at` | `RecruitmentsController` | Pacific; converted |
| `draft_applications.updated_at` | `@PrePersist` / `@PreUpdate` (was `@UpdateTimestamp`) | Pacific; converted |
| `jobs.created_at`, `jobs.updated_at`, `job_logs.created_at` | lib-jobs (`ZonedDateTime` in the JVM default zone) | Pacific because the JVM default zone is now Pacific; converted |
| `users.last_online` | `Instant.now()` | Exact instant; unchanged; displayed in Pacific |
| `ucsbapiquarter.*` | UCSB API (already Pacific) | Unchanged |
| `recruitments.*_date`, `applications.graduation_date`, `language_exam_date_passed` | People, forms | Calendar dates; unchanged |
| `recruitments.actual_opening_date`, `actual_closing_date`, `faculty_review_opening_date` | `LocalDate.now()` when a status button is pressed | Taken from `AppTime.today()` from now on. Existing values written between 4 or 5 p.m. and midnight Pacific are a day late; the time of day was not kept, so they cannot be corrected and are left alone |

Where else a date or time is made, read or shown:

- **Created:** `Instant.now()` (last online, the UCSB quarter cache) and `Clock.systemUTC()` (the
  multi-tab detector) are instants used for durations and never shown; they stay. The Mongo
  auditing `OffsetDateTime.now()` has no collections behind it and is an exact instant.
- **Parsed from input:** forms and API parameters carry `LocalDate`s (ISO `YYYY-MM-DD`, no zone).
  The legacy ULA CSV keeps the form's `Timestamp` as text in the admin comments; Google Forms
  stamps it in the sheet's zone, so the comment now says "Pacific time" after it. The legacy TA CSV
  carries only a date.
- **JSON columns:** the draft application's collections hold dates only (a graduation quarter, a
  `YYYY-MM-DD`), no times. The audit trail's old and new values are text of the same kind.
- **Serialized:** `spring.jackson.time-zone` is now set for every profile (it was production only).
  `LocalDateTime` goes out as `2026-11-01T19:30:00` and `Instant` as `...Z`.
- **Displayed:** the audit trail tables, the notice versions, "last refreshed", the application
  submitted and cancelled times, the jobs and users tables all go through
  `formatPacificDateTime`. "Today" in the frontend (the phase of an application, the days until a
  recruitment opens, the default review deadline, the quarter pickers) goes through
  `pacificWallClock` / `pacificTodayIso`, so someone browsing from New York at 9 p.m. Pacific no
  longer sees tomorrow.

## The one setting (issue #513)

The zone is defined once, as the `app.timeZone` property in `application.properties`, set by the
`APP_TIME_ZONE` environment variable (or `.env`) and `America/Los_Angeles` when that is unset. It is
one IANA zone id. Everything that needs the zone takes it from there:

| Who | How |
| --- | --- |
| `AppTime` (every "now" and "today" on the backend) | `AppTimeInitializer`, an `ApplicationContextInitializer` registered in `META-INF/spring.factories`, reads the property once the environment is prepared and before any bean exists, and calls `AppTime.configure`, which also makes it the JVM default zone. In the app and in every Spring test alike. A value that is not a zone id fails startup with a message naming it. |
| The JVM default zone (Hibernate, JDBC drivers, lib-jobs, log lines) | `AppTime.configure` installs it; `TaApplyApplication` installs the default in a static initializer so it is Pacific even before Spring has read the environment. `startup.sh` passes `-Duser.timezone=${APP_TIME_ZONE:-America/Los_Angeles}` so the very first log lines agree too; the `Dockerfile` sets `TZ` to the default. |
| JSON | `spring.jackson.time-zone=${app.timeZone}`. |
| The nightly course refresh (`RecruitmentCoursesRefreshScheduler`) | `@Scheduled(zone = "${app.timeZone:America/Los_Angeles}")`. |
| Changeset 050 (`UtcToPacificTimestamps`) | Converts to `AppTime.zone()`. On a fresh database it has nothing to convert. |
| The frontend | `/api/systemInfo` carries `timeZone`, exactly `AppTime.zone()`, and `useSystemInfo` hands it to `setAppTimeZone` in `pacificTime.ts` as soon as it arrives, so every formatter and every "today" follows. Until it arrives, and when the server names nothing or something that is not a zone id, the frontend stays in Pacific. |

Changing the setting needs a restart of the server, not a rebuild. It does **not** convert what is
already stored: the date-time columns keep the wall-clock time of the zone they were written in, so
it is a setting for a new deployment (another campus), not a switch to flip on a running one.

The code fallback, `AppTime.DEFAULT_ZONE_ID`, is the only other place the default is spelled in
code; the identifiers (`pacificTime.ts`, `formatPacificDateTime`, `PacificTimestampsTests`, this
file's name) still say Pacific and are renamed in a follow-up.

## Configuration

- `TaApplyApplication` makes the default zone the JVM default zone when the class loads, and
  `AppTimeInitializer` makes the configured one the JVM default once the environment is read, so
  anything that asks the JVM (Hibernate, JDBC drivers, lib-jobs, log lines) agrees with `AppTime`.
  The `Dockerfile` sets `TZ` and `startup.sh` passes `-Duser.timezone` as well, so the very first
  log lines are Pacific too.
- `spring.jackson.time-zone=${app.timeZone}` in `application.properties` (and the test one).
- `hibernate.jdbc.time_zone` is deliberately **not** set. It has to equal the JVM default zone to
  be harmless, and when it differs it shifts every stored `TIMESTAMP`.
- The stamping annotations `@CreationTimestamp` / `@UpdateTimestamp` are replaced by `@PrePersist` /
  `@PreUpdate` calling `AppTime.now()`, so a stamp does not depend on which zone the JVM has.
- Tests: surefire starts the JVM with `TZ=UTC` (override with `-Dtest.tz=Asia/Tokyo`), as a
  deployed server runs, and vitest sets `TZ=UTC`, so a test that quietly depends on the developer's
  own California clock fails. Then `AppTimeTestSession` (`src/test/java/.../time/`), a JUnit
  `LauncherSessionListener` registered in `src/test/resources/META-INF/services/`, puts the test JVM
  into the app's zone before the first test class loads, as `TaApplyApplication` does for the app,
  and has H2 read the zone right then (issue #523, below). A test that wants the JVM in another zone
  sets it itself and puts it back, as `AppTimeTests` and `PacificTimestampsTests` do.

### Why the test JVM's zone is set before the first test (issue #523)

H2 reads the JVM's default zone the first time it needs one and keeps that value for the rest of the
JVM (`org.h2.util.DateTimeUtils`). Loading `TaApplyApplication` installs the app's zone and every
Spring test loads it, but a plain-JDBC test (the Liquibase changelog tests under `migration/`) does
not; when one of those was the first to touch H2, H2 settled on UTC while the later Spring tests ran
in Pacific, and a `TIMESTAMP` read back through `java.sql.Timestamp` (how Hibernate reads one) came
out eight hours early. So `mvn test -Dsurefire.runOrder=alphabetical
-Dtest='BudgetCoursesChangelogTests,PacificTimestampsTests'` failed while the full suite passed,
only because of the order surefire happened to pick, which differs between macOS and Linux; a test
context started in `Asia/Tokyo` that was the first H2 user did the same by 17 hours. With H2 settled
on the app's zone at the start of the session, the order no longer matters, and a test that gives
the JVM another zone (or starts a Spring context in one) does not move H2.

## The one-time conversion (changeset 050)

`050-convert-timestamps-from-utc-to-pacific` runs `UtcToPacificTimestamps`, a Liquibase custom
change, over the zone-less `TIMESTAMP` columns above. It reads each value as UTC wall-clock time and
writes the Pacific wall-clock time of the same instant (`2026-07-01 07:00` becomes `2026-07-01
00:00`; `2027-01-01 07:59:59` becomes `2026-12-31 23:59:59`). It is done in Java rather than SQL so
that it follows the daylight saving rules exactly and works the same on H2 and PostgreSQL. Tables or
columns that do not exist yet (a fresh database; the lib-jobs tables are created by a later
changelog) are skipped, so a new database is unaffected.

**Back up the database before deploying.** Nothing about the conversion is idempotent: running it
twice would shift every value twice. Liquibase runs it once and records that it did.

**Rollback** (`liquibase rollback-count 1`, or restore the backup) converts every value from
Pacific back to UTC. The forward direction loses nothing. The backward direction cannot tell the
two passes through the repeated hour in November, so a value stamped in the second pass
(1:00 to 1:59 a.m. PST) comes back an hour early (as 08:xx rather than 09:xx UTC). A value in the
hour that spring forward skips cannot exist. Rolling back also needs the previous release of the
app, which writes UTC again.

A development H2 file (`target/db-development`) that was filled while running on a Pacific
machine already holds Pacific values, and the conversion would shift them a second time; delete it
(`mvn clean`) rather than migrating it.

Numbering: main has changesets up to 046 (`first_quarter` on applications and drafts, issue #292,
booleans only, no dates); the open pull requests #287 to #291 each add a 044. This one is 050, above
all of them, and leaves room.

## Tests

- `AppTimeTests`: `now` and `today` at midnight, both daylight saving changes and the repeated
  hour, whatever zone the clock or JVM has; configuring another zone moves them and the JVM default.
- `AppTimeInitializerTests`: the property, blank, missing, padded and malformed, the
  `spring.factories` registration, and a Spring application started with `app.timeZone=Asia/Tokyo`
  running in Tokyo (with no database; none is needed). `SystemInfoServiceImplTests` checks the zone
  reaches `/api/systemInfo`.
- `AppTimeTestSessionTests`: the listener is registered with JUnit; opening the session puts the
  JVM and H2 in the app's zone after H2 had settled on UTC; the eight-hour shift that H2 in one zone
  and the JVM in another produces, and that it is gone after `install()`; moving the JVM's zone
  afterwards does not move H2.
- `UtcToPacificTimestampsTests`: every listed column, nulls, missing tables and columns, values near
  midnight and at the daylight saving boundaries, forward and back, under four JVM zones.
- `PacificTimestampsChangelogTests`: the real changelog with rows in it: forward, rollback, forward
  again, and a fresh database.
- `PacificTimestampsTests`: every stamped entity under four JVM zones.
- `pacificTime.test.ts`, `pacificDefaults.test.ts`: the helpers across five browser zones, the
  daylight saving boundaries, midnight, New Year and the "today" defaults; and, once the server
  names another zone, every reading in that zone. `systemInfo.test.jsx`: the hook hands the zone on.
- `noScatteredTime.test.ts`: nothing but `pacificTime.ts` formats a time or reads the clock.

## Storybook runs at one fixed moment (issue #596)

A story whose component reads "now" through `pacificTime.ts` showed something different each day,
and Chromatic reported a visual change that no code had made: the Release Soft Offers modal proposes
a deadline five days from today, so its stories moved by a day every day. Rendering every story at
three different clock times found 26 such stories:

- the soft offer deadline in `ReleaseSoftOffersModal`;
- the preview quarter (the one after today's) in the notice editors and the TA and ULA App Settings
  pages;
- the list of terms, which ends at today's quarter, in the prior coursework modals;
- the student dashboard and the student, admin and instructor home pages, where an upcoming
  recruitment counts down to its opening, and a recruitment that closed moves to Past Recruitments;
- a closed application, which takes post-application comments for six months after closing.

So every story now runs at noon Pacific on Monday, December 14, 2026.
`frontend/.storybook/preview.jsx` sets that moment with
[mockdate](https://www.npmjs.com/package/mockdate) in a project-wide `beforeEach`, as the Storybook
documentation shows for mocking the date, and resets it when the story is torn down. No component
changed. A story that needs another moment calls `MockDate.set` in its own `beforeEach`, which runs
after the project's. The `MultipleTabsModal` stories call `MockDate.reset()` instead: that modal
ignores Enter for a moment after it appears, timed with `Date.now()`, and on a frozen clock the
moment would never end. It shows no date.

The student dashboard and logged-in home page stories run at another moment (issue #599): noon
Pacific on Monday, February 9, 2026, `THREE_RECRUITMENTS_NOW` in `recruitmentsFixtures.js`. Their
fixture, `threeRecruitments`, describes that moment: S26 TA not yet open, W26 ULA open with faculty
ranking until February 15, and W26 TA closed on February 1 and still current. In December 2026 the
S26 TA countdown read "any day now" and W26 TA had moved to Past Recruitments. Both story files set
the moment in their own `beforeEach`. `ApplicationPage: ClosedAndViewOnly` uses the same closed
recruitment but stays at December 2026, because it is view-only only once the six months for
post-application comments are over.
