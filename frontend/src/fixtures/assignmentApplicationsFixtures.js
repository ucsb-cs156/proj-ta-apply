import applicationsFixtures from "fixtures/applicationsFixtures";

// GET /api/admin/applications/all?recruitmentId= as the admin Assignments page reads it (issue
// #574): the applications behind the rows of assignmentsFixtures, by id, so the page's detail
// columns have answers to show. The TA ones match taPage's rows (ids 1 to 4), the ULA one ulaPage's
// row (id 5).

const { oneTaApplication, oneUlaApplication } = applicationsFixtures;

const taApplications = [
  {
    ...oneTaApplication,
    id: 1,
    recruitmentId: 7,
    email: "ada@ucsb.edu",
    firstName: "Ada",
    middleName: "M",
    lastName: "Lovelace",
    classLevel: "PHD",
    yearInProgram: "3",
    graduationDate: "Spring 2027",
  },
  {
    ...oneTaApplication,
    id: 2,
    recruitmentId: 7,
    email: "grace@ucsb.edu",
    firstName: "Grace",
    middleName: null,
    lastName: "Hopper",
    major: "Computer Engineering",
    gpaMajor: 3.2,
    gpaOverall: 3.1,
    classLevel: "MS",
    yearInProgram: "1",
    graduationDate: "Spring 2028",
    residencyStatus: "US_CITIZEN",
    languageExam: "EXEMPT_US_CITIZEN",
    languageExamDatePassed: null,
    priorCoursework: [
      {
        id: 21,
        ucsbCourse: true,
        otherSchool: null,
        courseNumber: "CMPSC 148",
        courseTitle: "Computer Science Project",
        term: "S25",
        grade: null,
      },
    ],
    topicProficiencies: { Python: 4 },
    submittedAt: "2026-01-13T08:00:00",
    adminComments: "Spoke on 1/14; prefers CMPSC 16.",
    postApplicationComments: "Now also free Fridays.",
    prevExperience: "",
    comments: null,
    firstChoiceCourse: "CMPSC    16",
    secondChoiceCourse: null,
    courseInterests: {},
    status: "HIRED",
    noticeVersionId: 2,
  },
  {
    ...oneTaApplication,
    id: 3,
    recruitmentId: 7,
    email: "alan@ucsb.edu",
    firstName: "Alan",
    middleName: "Mathison",
    lastName: "Turing",
    gpaMajor: null,
    gpaOverall: null,
    firstQuarter: true,
    classLevel: "PHD",
    yearInProgram: "5",
    graduationDate: "Winter 2027",
    submittedAt: null,
  },
  {
    ...oneTaApplication,
    id: 4,
    recruitmentId: 7,
    email: "blank@ucsb.edu",
    firstName: "",
    middleName: null,
    lastName: "",
    major: "",
    classLevel: null,
    yearInProgram: "",
    graduationDate: "",
    priorCoursework: [],
    topicProficiencies: {},
    prevExperience: null,
    comments: null,
    firstChoiceCourse: null,
    secondChoiceCourse: null,
    courseInterests: {},
    residencyStatus: null,
    languageExam: null,
    languageExamDatePassed: null,
  },
];

const ulaApplications = [
  {
    ...oneUlaApplication,
    id: 5,
    recruitmentId: 2,
    email: "edsger@ucsb.edu",
    firstName: "Edsger",
    middleName: "Wybe",
    lastName: "Dijkstra",
    gpaMajor: 3.9,
    gpaOverall: 3.8,
    yearInProgram: "3",
    graduationDate: "Spring 2027",
    previousServiceAsUla: 0,
    changingMajor: true,
    trainingCommitment: "AGREE",
    trainingCommitmentExplanation: null,
    secondChoiceCourse: "CMPSC   130A",
    availableForLecturesSecondChoice: true,
    availabilityCommentsSecondChoice: "Not on Mondays.",
  },
];

const assignmentApplicationsFixtures = { taApplications, ulaApplications };

export default assignmentApplicationsFixtures;
