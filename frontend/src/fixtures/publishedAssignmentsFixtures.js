/**
 * What GET /api/assignments returns once a recruitment's assignments are published (issue #180),
 * or to an admin before then, with published false (issue #471). Both recruitments are W27's
 * (quarter 20271), which heads the page (issue #581).
 */
const publishedAssignmentsFixtures = {
  /** TA recruitment 1, one row per course: two TAs at most in a course. */
  taByCourse: {
    recruitmentId: 1,
    type: "TA",
    quarter: "20271",
    layout: "course",
    published: true,
    headers: ["Course", "Instructor", "Instructor email", "TA", "TA"],
    rows: [
      [
        "CMPSC 8",
        "CONRAD P",
        "pconrad@ucsb.edu",
        "Grace Hopper (grace@ucsb.edu)",
        "Ada Lovelace (ada@ucsb.edu)",
      ],
      ["CMPSC 16", "SMITH J", "Not mapped", "Alan Turing (alan@ucsb.edu)", ""],
      ["CMPSC 130A", "", "Not mapped", "", ""],
    ],
  },

  /** The same table while applications or faculty ranking are open again (issue #237). */
  get taByCourseTentative() {
    return { ...this.taByCourse, tentative: true };
  },

  /** The same table as an admin sees it before publishing (issue #471). */
  get taByCourseUnpublished() {
    return { ...this.taByCourse, published: false };
  },

  /** The same table while the students have not yet been told (issue #579). */
  get taByCourseWithNotice() {
    return {
      ...this.taByCourse,
      instructorNotice:
        "Notice: These are *tentative placements*.   Instructors MUST NOT contact any students until AFTER the students have been officially notified.   Please wait for notice from Maritza that this has taken place before contacting students",
    };
  },

  /** TA recruitment 1, one row per TA. */
  taByStudent: {
    recruitmentId: 1,
    type: "TA",
    quarter: "20271",
    layout: "student",
    published: true,
    headers: [
      "First name",
      "Last name",
      "Email",
      "Course assignment",
      "Course instructor",
      "Course instructor email",
    ],
    rows: [
      [
        "Grace",
        "Hopper",
        "grace@ucsb.edu",
        "CMPSC 8",
        "CONRAD P",
        "pconrad@ucsb.edu",
      ],
      [
        "Ada",
        "Lovelace",
        "ada@ucsb.edu",
        "CMPSC 8",
        "CONRAD P",
        "pconrad@ucsb.edu",
      ],
      ["Alan", "Turing", "alan@ucsb.edu", "CMPSC 16", "SMITH J", "Not mapped"],
    ],
  },

  /** ULA recruitment 2, one row per ULA, with previous ULA quarter counts. */
  ulaByStudent: {
    recruitmentId: 2,
    type: "ULA",
    quarter: "20271",
    layout: "student",
    published: true,
    headers: [
      "First name",
      "Last name",
      "Email",
      "Course assignment",
      "Course instructor",
      "Course instructor email",
      "Previous ULA Quarters",
    ],
    rows: [
      [
        "Bob",
        "Brown",
        "bob@ucsb.edu",
        "CMPSC 1A",
        "CONRAD P",
        "pconrad@ucsb.edu",
        "0",
      ],
      [
        "Zed",
        "Zhang",
        "zed@ucsb.edu",
        "CMPSC 1A",
        "CONRAD P",
        "pconrad@ucsb.edu",
        "2",
      ],
    ],
  },

  /** ULA recruitment 2, only first-time ULAs, without the previous-service column. */
  ulaFirstTime: {
    recruitmentId: 2,
    type: "ULA",
    quarter: "20271",
    layout: "first-time-ula",
    published: true,
    headers: [
      "First name",
      "Last name",
      "Email",
      "Course assignment",
      "Course instructor",
      "Course instructor email",
    ],
    rows: [
      [
        "Bob",
        "Brown",
        "bob@ucsb.edu",
        "CMPSC 1A",
        "CONRAD P",
        "pconrad@ucsb.edu",
      ],
    ],
  },

  /** ULA recruitment 2, one row per course, nobody assigned anywhere. */
  ulaByCourseEmpty: {
    recruitmentId: 2,
    type: "ULA",
    quarter: "20271",
    layout: "course",
    published: true,
    headers: ["Course", "Instructor", "Instructor email"],
    rows: [["CMPSC 1A", "CONRAD P", "pconrad@ucsb.edu"]],
  },
};

export default publishedAssignmentsFixtures;
