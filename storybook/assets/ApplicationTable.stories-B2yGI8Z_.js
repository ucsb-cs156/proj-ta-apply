import{n as e}from"./rolldown-runtime-sJBDdmOt.js";import{t}from"./react-DlPsW1c0.js";import{t as n}from"./jsx-runtime-MKhVqBIO.js";import{n as r,o as i}from"./iframe-JxAcScYZ.js";import{n as a,t as o}from"./Button-DOykcUEi.js";import{i as s,n as c,r as l,t as u}from"./OverlayTrigger-BdGfissG.js";import{n as d,r as f}from"./OurTable-BqhgxRwZ.js";import{n as p,t as m}from"./applicationsFixtures-vN7JLajg.js";import{c as h,n as g}from"./quarterUtilities-DiEFC1Pa.js";import{a as _,n as v,r as y,t as b}from"./applicationAccess-CZQECwfZ.js";import{n as x,t as S}from"./recruitmentsFixtures-CMvRMnWe.js";function C({applications:e,recruitments:t,showTestColumn:n=!1,testIdPrefix:i=`ApplicationTable`}){let a=new Map((Array.isArray(t)?t:[]).map(e=>[e.id,e])),s={style:{width:`1%`,whiteSpace:`nowrap`}},c=[{header:`Quarter`,id:`quarter`,accessorFn:e=>a.get(e.recruitmentId)?.quarter??``,meta:s,cell:({cell:e})=>{let t=a.get(e.row.original.recruitmentId)?.quarter;return t?h(t):``}},{header:`Type`,id:`type`,accessorFn:e=>a.get(e.recruitmentId)?.type??``,meta:s},{header:`Status`,accessorKey:`status`,meta:s},...n?[{header:`Origin`,accessorKey:`origin`,meta:s}]:[],{header:`First Choice`,accessorKey:`firstChoiceCourse`,meta:s,cell:({cell:e})=>(0,w.jsx)(`span`,{style:{whiteSpace:`pre`,fontFamily:`monospace`},children:e.row.original.firstChoiceCourse})},{header:`Second Choice`,accessorKey:`secondChoiceCourse`,meta:{style:{width:`100%`}},cell:({cell:e})=>(0,w.jsx)(`span`,{style:{whiteSpace:`pre`,fontFamily:`monospace`},children:e.row.original.secondChoiceCourse})},{header:(0,w.jsx)(`span`,{className:`visually-hidden`,children:`Action`}),id:`action`,meta:s,cell:({cell:e})=>{let t=e.row.original,n=a.get(t.recruitmentId),s=`/applications/${t.id}`,c=`${i}-cell-row-${e.row.index}-col-action`;return y(_(n))?(0,w.jsx)(r,{to:s,className:`btn btn-primary btn-sm`,"data-testid":`${c}-edit`,children:`Edit`}):(0,w.jsxs)(w.Fragment,{children:[(0,w.jsx)(u,{placement:`top`,overlay:(0,w.jsx)(l,{id:`${c}-tooltip`,children:b(n)}),children:(0,w.jsx)(`span`,{className:`d-inline-block me-2`,tabIndex:0,"data-testid":`${c}-edit-wrapper`,children:(0,w.jsx)(o,{size:`sm`,disabled:!0,style:{pointerEvents:`none`},"data-testid":`${c}-edit`,children:`Edit`})})}),(0,w.jsx)(r,{to:s,"data-testid":`${c}-view`,children:`View`})]})}}];return(0,w.jsx)(d,{data:Array.isArray(e)?e:[],columns:c,testid:i})}var w;function T(){return(T=e((()=>{f(),a(),c(),s(),i(),g(),v(),w=n(),C.__docgenInfo={description:``,methods:[],displayName:`ApplicationTable`,props:{applications:{required:!0,tsType:{name:`Array`,elements:[{name:`signature`,type:`object`,raw:`{
  id: number;
  /**
   * How many times the application has been saved. A save carries the one the form last saw, and
   * is refused if the application has been saved since (issue #302).
   */
  version?: number;
  recruitmentId: number;
  /**
   * 1, or higher for an application started after cancelling an earlier one to the same
   * recruitment (issue #318).
   */
  attemptNumber?: number;
  email: string;
  status: "PENDING" | "HIRED" | "NOT_HIRED" | "CANCELLED";
  postApplicationComments: string | null;
  /**
   * Where it came from: an applicant, an admin previewing the form (TestApplicationPage), or Developer
   * Mode's generator (issue #219).
   */
  origin: ApplicationOrigin;
  /**
   * Whether an admin has hidden the application (issue #440): listed apart on the admin's
   * Applications page, and left out of the rankings and the course assignments. Only an admin is
   * ever told; an applicant's own copy never says so.
   */
  hidden?: boolean;
  firstName: string | null;
  middleName: string | null;
  lastName: string | null;
  major: string | null;
  gpaMajor: number | null;
  gpaOverall: number | null;
  /** Issue #292: the applicant has no GPAs yet, and the tables say "First quarter" instead. */
  firstQuarter: boolean;
  yearInProgram: string | null;
  graduationDate: string | null;
  /** The courses listed as relevant background, with their ids. */
  priorCoursework: PriorCourse[];
  /** Topic name to self-rated proficiency (1..5 TA, 1..3 ULA); only rated topics appear. */
  topicProficiencies: Record<string, number> | null;
  /** ULA only: interest area to level 1..5; only answered areas appear. Empty for a TA. */
  interests: Record<string, number> | null;
  prevExperience: string | null;
  comments: string | null;
  firstChoiceCourse: string | null;
  secondChoiceCourse: string | null;
  availableForLecturesFirstChoice: boolean;
  availableForLecturesSecondChoice: boolean;
  availableForDiscussionFirstChoice: boolean;
  availableForDiscussionSecondChoice: boolean;
  availabilityCommentsFirstChoice: string | null;
  availabilityCommentsSecondChoice: string | null;
  /** Course id to ENTHUSIASTIC or WOULD_CONSIDER; a course not listed is not of interest. */
  courseInterests: Record<string, string>;
  residencyStatus: string | null;
  languageExam: string | null;
  languageExamDatePassed: string | null;
  classLevel: string | null;
  videoLink: string | null;
  previousServiceAsUla: number | null;
  /** ULA only (issue #72); all null on a TA application. */
  permNumber: string | null;
  bsMsStudent: boolean | null;
  studentStatusNextQuarter: string | null;
  wantsTaEligibility: boolean | null;
  otherCampusJob: string | null;
  priorUcsbEmployment: boolean | null;
  employeeId: string | null;
  i9Appointment: boolean | null;
  trainingCommitment: string | null;
  trainingCommitmentExplanation: string | null;
  changingMajor: boolean | null;
  /** When the application was first submitted, as an ISO date-time; null for rows older than it. */
  submittedAt: string | null;
  /** An admin's free-text notes; null until an admin writes some. */
  adminComments: string | null;
  /** The notice version the applicant agreed to; null for applications older than any notice. */
  noticeVersionId: number | null;
  /** Why and when the applicant cancelled (issue #107); both null unless the status is CANCELLED. */
  cancellationReason: string | null;
  cancelledAt: string | null;
}`,signature:{properties:[{key:`id`,value:{name:`number`,required:!0}},{key:`version`,value:{name:`number`,required:!1},description:`How many times the application has been saved. A save carries the one the form last saw, and
is refused if the application has been saved since (issue #302).`},{key:`recruitmentId`,value:{name:`number`,required:!0}},{key:`attemptNumber`,value:{name:`number`,required:!1},description:`1, or higher for an application started after cancelling an earlier one to the same
recruitment (issue #318).`},{key:`email`,value:{name:`string`,required:!0}},{key:`status`,value:{name:`union`,raw:`"PENDING" | "HIRED" | "NOT_HIRED" | "CANCELLED"`,elements:[{name:`literal`,value:`"PENDING"`},{name:`literal`,value:`"HIRED"`},{name:`literal`,value:`"NOT_HIRED"`},{name:`literal`,value:`"CANCELLED"`}],required:!0}},{key:`postApplicationComments`,value:{name:`union`,raw:`string | null`,elements:[{name:`string`},{name:`null`}],required:!0}},{key:`origin`,value:{name:`union`,raw:`"APPLICANT" | "ADMIN_TEST" | "DEVELOPER_MODE"`,elements:[{name:`literal`,value:`"APPLICANT"`},{name:`literal`,value:`"ADMIN_TEST"`},{name:`literal`,value:`"DEVELOPER_MODE"`}],required:!0},description:`Where it came from: an applicant, an admin previewing the form (TestApplicationPage), or Developer
Mode's generator (issue #219).`},{key:`hidden`,value:{name:`boolean`,required:!1},description:`Whether an admin has hidden the application (issue #440): listed apart on the admin's
Applications page, and left out of the rankings and the course assignments. Only an admin is
ever told; an applicant's own copy never says so.`},{key:`firstName`,value:{name:`union`,raw:`string | null`,elements:[{name:`string`},{name:`null`}],required:!0}},{key:`middleName`,value:{name:`union`,raw:`string | null`,elements:[{name:`string`},{name:`null`}],required:!0}},{key:`lastName`,value:{name:`union`,raw:`string | null`,elements:[{name:`string`},{name:`null`}],required:!0}},{key:`major`,value:{name:`union`,raw:`string | null`,elements:[{name:`string`},{name:`null`}],required:!0}},{key:`gpaMajor`,value:{name:`union`,raw:`number | null`,elements:[{name:`number`},{name:`null`}],required:!0}},{key:`gpaOverall`,value:{name:`union`,raw:`number | null`,elements:[{name:`number`},{name:`null`}],required:!0}},{key:`firstQuarter`,value:{name:`boolean`,required:!0},description:`Issue #292: the applicant has no GPAs yet, and the tables say "First quarter" instead.`},{key:`yearInProgram`,value:{name:`union`,raw:`string | null`,elements:[{name:`string`},{name:`null`}],required:!0}},{key:`graduationDate`,value:{name:`union`,raw:`string | null`,elements:[{name:`string`},{name:`null`}],required:!0}},{key:`priorCoursework`,value:{name:`Array`,elements:[{name:`PriorCourse`}],raw:`PriorCourse[]`,required:!0},description:`The courses listed as relevant background, with their ids.`},{key:`topicProficiencies`,value:{name:`union`,raw:`Record<string, number> | null`,elements:[{name:`Record`,elements:[{name:`string`},{name:`number`}],raw:`Record<string, number>`},{name:`null`}],required:!0},description:`Topic name to self-rated proficiency (1..5 TA, 1..3 ULA); only rated topics appear.`},{key:`interests`,value:{name:`union`,raw:`Record<string, number> | null`,elements:[{name:`Record`,elements:[{name:`string`},{name:`number`}],raw:`Record<string, number>`},{name:`null`}],required:!0},description:`ULA only: interest area to level 1..5; only answered areas appear. Empty for a TA.`},{key:`prevExperience`,value:{name:`union`,raw:`string | null`,elements:[{name:`string`},{name:`null`}],required:!0}},{key:`comments`,value:{name:`union`,raw:`string | null`,elements:[{name:`string`},{name:`null`}],required:!0}},{key:`firstChoiceCourse`,value:{name:`union`,raw:`string | null`,elements:[{name:`string`},{name:`null`}],required:!0}},{key:`secondChoiceCourse`,value:{name:`union`,raw:`string | null`,elements:[{name:`string`},{name:`null`}],required:!0}},{key:`availableForLecturesFirstChoice`,value:{name:`boolean`,required:!0}},{key:`availableForLecturesSecondChoice`,value:{name:`boolean`,required:!0}},{key:`availableForDiscussionFirstChoice`,value:{name:`boolean`,required:!0}},{key:`availableForDiscussionSecondChoice`,value:{name:`boolean`,required:!0}},{key:`availabilityCommentsFirstChoice`,value:{name:`union`,raw:`string | null`,elements:[{name:`string`},{name:`null`}],required:!0}},{key:`availabilityCommentsSecondChoice`,value:{name:`union`,raw:`string | null`,elements:[{name:`string`},{name:`null`}],required:!0}},{key:`courseInterests`,value:{name:`Record`,elements:[{name:`string`},{name:`string`}],raw:`Record<string, string>`,required:!0},description:`Course id to ENTHUSIASTIC or WOULD_CONSIDER; a course not listed is not of interest.`},{key:`residencyStatus`,value:{name:`union`,raw:`string | null`,elements:[{name:`string`},{name:`null`}],required:!0}},{key:`languageExam`,value:{name:`union`,raw:`string | null`,elements:[{name:`string`},{name:`null`}],required:!0}},{key:`languageExamDatePassed`,value:{name:`union`,raw:`string | null`,elements:[{name:`string`},{name:`null`}],required:!0}},{key:`classLevel`,value:{name:`union`,raw:`string | null`,elements:[{name:`string`},{name:`null`}],required:!0}},{key:`videoLink`,value:{name:`union`,raw:`string | null`,elements:[{name:`string`},{name:`null`}],required:!0}},{key:`previousServiceAsUla`,value:{name:`union`,raw:`number | null`,elements:[{name:`number`},{name:`null`}],required:!0}},{key:`permNumber`,value:{name:`union`,raw:`string | null`,elements:[{name:`string`},{name:`null`}],required:!0},description:`ULA only (issue #72); all null on a TA application.`},{key:`bsMsStudent`,value:{name:`union`,raw:`boolean | null`,elements:[{name:`boolean`},{name:`null`}],required:!0}},{key:`studentStatusNextQuarter`,value:{name:`union`,raw:`string | null`,elements:[{name:`string`},{name:`null`}],required:!0}},{key:`wantsTaEligibility`,value:{name:`union`,raw:`boolean | null`,elements:[{name:`boolean`},{name:`null`}],required:!0}},{key:`otherCampusJob`,value:{name:`union`,raw:`string | null`,elements:[{name:`string`},{name:`null`}],required:!0}},{key:`priorUcsbEmployment`,value:{name:`union`,raw:`boolean | null`,elements:[{name:`boolean`},{name:`null`}],required:!0}},{key:`employeeId`,value:{name:`union`,raw:`string | null`,elements:[{name:`string`},{name:`null`}],required:!0}},{key:`i9Appointment`,value:{name:`union`,raw:`boolean | null`,elements:[{name:`boolean`},{name:`null`}],required:!0}},{key:`trainingCommitment`,value:{name:`union`,raw:`string | null`,elements:[{name:`string`},{name:`null`}],required:!0}},{key:`trainingCommitmentExplanation`,value:{name:`union`,raw:`string | null`,elements:[{name:`string`},{name:`null`}],required:!0}},{key:`changingMajor`,value:{name:`union`,raw:`boolean | null`,elements:[{name:`boolean`},{name:`null`}],required:!0}},{key:`submittedAt`,value:{name:`union`,raw:`string | null`,elements:[{name:`string`},{name:`null`}],required:!0},description:`When the application was first submitted, as an ISO date-time; null for rows older than it.`},{key:`adminComments`,value:{name:`union`,raw:`string | null`,elements:[{name:`string`},{name:`null`}],required:!0},description:`An admin's free-text notes; null until an admin writes some.`},{key:`noticeVersionId`,value:{name:`union`,raw:`number | null`,elements:[{name:`number`},{name:`null`}],required:!0},description:`The notice version the applicant agreed to; null for applications older than any notice.`},{key:`cancellationReason`,value:{name:`union`,raw:`string | null`,elements:[{name:`string`},{name:`null`}],required:!0},description:`Why and when the applicant cancelled (issue #107); both null unless the status is CANCELLED.`},{key:`cancelledAt`,value:{name:`union`,raw:`string | null`,elements:[{name:`string`},{name:`null`}],required:!0}}]}}],raw:`Application[]`},description:``},recruitments:{required:!0,tsType:{name:`Array`,elements:[{name:`Recruitment`}],raw:`Recruitment[]`},description:`Every recruitment the user could have applied to, so each row can name its quarter.`},showTestColumn:{required:!1,tsType:{name:`boolean`},description:`Whether to show the Origin column. Only an admin's own list can hold a test application, so an
ordinary applicant is not shown the column (issue #98).`,defaultValue:{value:`false`,computed:!1}},testIdPrefix:{required:!1,tsType:{name:`string`},description:``,defaultValue:{value:`"ApplicationTable"`,computed:!1}}}}})))()}var E,D,O,k,A,j,M;function N(){return(N=e((()=>{t(),T(),p(),S(),E=n(),D={title:`components/Applications/ApplicationTable`,component:C},O=e=>(0,E.jsx)(C,{...e}),k=O.bind({}),k.args={applications:[],recruitments:[]},A=O.bind({}),A.args={applications:m.twoApplications,recruitments:x.threeRecruitments},j=O.bind({}),j.args={applications:m.threeApplicationsIncludingATest,recruitments:x.threeRecruitments,showTestColumn:!0},M=[`Empty`,`TwoApplications`,`IncludingATestApplication`],k.parameters={...k.parameters,docs:{...k.parameters?.docs,source:{originalSource:`args => <ApplicationTable {...args} />`,...k.parameters?.docs?.source}}},A.parameters={...A.parameters,docs:{...A.parameters?.docs,source:{originalSource:`args => <ApplicationTable {...args} />`,...A.parameters?.docs?.source},description:{story:`Edit while applications are open; once closed, a disabled Edit (hover it) and a View link.`,...A.parameters?.docs?.description}}},j.parameters={...j.parameters,docs:{...j.parameters?.docs,source:{originalSource:`args => <ApplicationTable {...args} />`,...j.parameters?.docs?.source},description:{story:`An admin's test run sits alongside real applications, flagged in the Test column.`,...j.parameters?.docs?.description}}}})))()}N();export{k as Empty,j as IncludingATestApplication,A as TwoApplications,M as __namedExportsOrder,D as default};