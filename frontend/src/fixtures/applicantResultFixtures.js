// Issue #609: what GET /api/results/mine answers once a recruitment's results are released, and
// what GET /api/admin/recruitments/{id}/results/preview answers for the Release Results modal.

/** CMPSC 156 lecture 0100 of W26, with its instructor and three sections. */
const position = {
  recruitmentCourseId: 10,
  courseNumber: "CMPSC 156",
  section: "0100",
  title: "ADV APP PROGRAM",
  instructor: "GAUCHO C",
  instructorEmail: "cgaucho@ucsb.edu",
  days: "T R",
  beginTime: "14:00",
  endTime: "15:15",
};

const sections = [
  { section: "0101", days: "W", beginTime: "09:00", endTime: "09:50" },
  { section: "0102", days: "F", beginTime: "09:00", endTime: "09:50" },
  { section: "0103", days: null, beginTime: null, endTime: null },
];

/** The W26 TA recruitment (id 1): application 1 was offered CMPSC 156. */
const offeredTa = {
  recruitmentId: 1,
  quarter: "20261",
  type: "TA",
  applicationId: 1,
  releasedAt: "2026-03-01T10:00:00",
  offered: true,
  position,
  sections,
};

const noOfferTa = {
  ...offeredTa,
  offered: false,
  position: null,
  sections: null,
};

/** The W26 ULA recruitment (id 2), application 2. */
const offeredUla = {
  ...offeredTa,
  recruitmentId: 2,
  type: "ULA",
  applicationId: 2,
};

const noOfferUla = {
  ...offeredUla,
  offered: false,
  position: null,
  sections: null,
};

const applicantResultFixtures = {
  position,
  sections,
  offeredTa,
  noOfferTa,
  offeredUla,
  noOfferUla,
  /** The UCSB API could not be reached, and the instructor's email is not known. */
  offeredBare: {
    ...offeredTa,
    position: {
      ...position,
      instructor: null,
      instructorEmail: null,
      days: null,
      beginTime: null,
      endTime: null,
    },
    sections: null,
  },
  /** A lecture the API lists no sections for. */
  offeredNoSections: { ...offeredTa, sections: [] },
};

const notice =
  "**Please do not contact the students yet.** They have not been told whether they have a position. Questions to ta-hiring@example.edu.";

/**
 * The F25 TA recruitment (recruitmentsFixtures.publishedTa, id 6) before its results are released:
 * twelve applicants offered a position and thirty not.
 */
const taToRelease = {
  recruitmentId: 6,
  type: "TA",
  released: false,
  releasedAt: null,
  offeredCount: 12,
  notOfferedCount: 30,
  offered: {
    name: "Chris Gaucho",
    email: "cgaucho@umail.ucsb.edu",
    result: {
      ...offeredTa,
      recruitmentId: 6,
      quarter: "20254",
      applicationId: 41,
      releasedAt: null,
    },
  },
  notOffered: {
    name: "Pat Storke",
    email: "pstorke@umail.ucsb.edu",
    result: {
      ...noOfferTa,
      recruitmentId: 6,
      quarter: "20254",
      applicationId: 42,
      releasedAt: null,
    },
  },
  instructorNotice: notice,
  blockedReason: null,
};

const withReleasedAt = (example, releasedAt) => ({
  ...example,
  result: { ...example.result, releasedAt },
});

const releasedAt = "2025-10-28T10:00:00";

export const resultsPreviewFixtures = {
  notice,
  taToRelease,
  /** The same recruitment once released (recruitmentsFixtures.resultsReleasedTa). */
  taReleased: {
    ...taToRelease,
    released: true,
    releasedAt,
    offered: withReleasedAt(taToRelease.offered, releasedAt),
    notOffered: withReleasedAt(taToRelease.notOffered, releasedAt),
  },
  /** The F25 ULA recruitment (recruitmentsFixtures.releasedUla, id 5), soft offers released. */
  ulaToRelease: {
    ...taToRelease,
    recruitmentId: 5,
    type: "ULA",
    offeredCount: 1,
    notOfferedCount: 1,
    offered: {
      ...taToRelease.offered,
      result: { ...taToRelease.offered.result, recruitmentId: 5, type: "ULA" },
    },
    notOffered: {
      ...taToRelease.notOffered,
      result: {
        ...taToRelease.notOffered.result,
        recruitmentId: 5,
        type: "ULA",
      },
    },
    // A ULA recruitment's notice comes down with the soft offers.
    instructorNotice: null,
  },
  /** Everyone was offered a position: there is no example of "No offer". */
  allOffered: {
    ...taToRelease,
    offeredCount: 3,
    notOfferedCount: 0,
    notOffered: null,
  },
  /** Nobody was offered a position, and no notice text has been saved. */
  noneOffered: {
    ...taToRelease,
    offeredCount: 0,
    notOfferedCount: 42,
    offered: null,
    instructorNotice: null,
  },
};

export default applicantResultFixtures;
