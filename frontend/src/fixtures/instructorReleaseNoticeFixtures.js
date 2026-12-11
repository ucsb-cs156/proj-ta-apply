// The Notices for releasing TA/ULA Assignments to Instructors (issue #579): versions as
// /api/admin/instructorReleaseNotices/all returns them. Version 1 of each type is the wording the
// issue asks for, which the Liquibase changeset seeds.
const instructorReleaseNoticeFixtures = {
  taV1: {
    id: 1,
    type: "TA",
    content:
      "Notice: These are *tentative placements*.   Instructors MUST NOT contact any students until AFTER the students have been officially notified.   Please wait for notice from Maritza that this has taken place before contacting students",
    createdAt: "2026-03-01T09:00:00",
  },
  ulaV1: {
    id: 2,
    type: "ULA",
    content:
      "Notice: These are *tentative placements*.   Please DO NOT contact any students until AFTER the students have been officially notified.   Please wait for notice from the ULA program directors (Phill/Ziad) that this has taken place before contacting students",
    createdAt: "2026-03-01T09:00:00",
  },
  taV2: {
    id: 3,
    type: "TA",
    content:
      "Notice: These are *tentative placements*.\n\nInstructors **must not** contact any students until Maritza says they have been notified.",
    createdAt: "2026-03-02T10:30:00",
  },
};

/** Newest first, as the history endpoint returns them. */
instructorReleaseNoticeFixtures.taHistory = [
  instructorReleaseNoticeFixtures.taV2,
  instructorReleaseNoticeFixtures.taV1,
];
instructorReleaseNoticeFixtures.ulaHistory = [
  instructorReleaseNoticeFixtures.ulaV1,
];

export default instructorReleaseNoticeFixtures;
