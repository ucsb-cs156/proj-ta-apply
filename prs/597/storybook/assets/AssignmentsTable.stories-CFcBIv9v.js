import{a as e,n as t}from"./rolldown-runtime-sJBDdmOt.js";import{t as n}from"./react-DlPsW1c0.js";import{t as r}from"./jsx-runtime-MKhVqBIO.js";import{n as i,t as a}from"./assignmentsFixtures-WuGSREZr.js";import{i as o,l as s,n as c,o as l,r as u,s as d,t as f}from"./assignmentApplicationsFixtures-DShmnGvm.js";var p,m,h,g,_,v,y,b,x,S,C,w,T,E,D,O,k;function A(){return(A=t((()=>{p=e(n(),1),o(),s(),i(),c(),m=r(),{fn:h}=__STORYBOOK_MODULE_TEST__,g={title:`components/Assignments/AssignmentsTable`,component:u,args:{onAssign:h()}},_=e=>(0,m.jsx)(u,{...e}),v=_.bind({}),v.args={data:a.taPage},y=_.bind({}),y.args={data:a.taPageManyCourses},b=_.bind({}),b.args={data:a.ulaPage},x=_.bind({}),x.args={data:a.empty},S=_.bind({}),S.args={data:a.taPage,applications:f.taApplications},C=_.bind({}),C.args={data:a.ulaPage,applications:f.ulaApplications},w=({frozenThrough:e,hiddenColumns:t,...n})=>{let[r,i]=(0,p.useState)(e),[a,o]=(0,p.useState)(t);return(0,m.jsx)(u,{...n,hiddenColumns:a,hideLinks:{choices:l(n.data),onHide:e=>o([...a,e])},freezeLinks:{choices:d(n.data),frozenThrough:r,onFreeze:i}})},T={data:a.taPageManyCourses,frozenThrough:null,hiddenColumns:[]},E=w.bind({}),E.args=T,D=w.bind({}),D.args={...T,frozenThrough:`lastName`},O=w.bind({}),O.args={...T,frozenThrough:`tentativeAssignment`,hiddenColumns:[`email`,`major`,`classLevel`,`yearInProgram`,`graduationDate`]},k=[`Default`,`ManyCourses`,`UlaRecruitment`,`Empty`,`DetailColumns`,`UlaDetailColumns`,`FreezeLinks`,`FrozenThroughLastName`,`FrozenThroughTentativeAssignment`],v.parameters={...v.parameters,docs:{...v.parameters?.docs,source:{originalSource:`args => <AssignmentsTable {...args} />`,...v.parameters?.docs?.source},description:{story:`Issue #415: each lecture column is 100px wide, its heading shows Allocation, Assigned and To
Assign in a smaller font, and the cell of the lecture each row is pencilled into (Ada's CMPSC 8,
Grace's and Alan's CMPSC 16) has a thick black outline. The cells' colours are classes, not inline
styles. CMPSC 24 is no longer offered, so its heading carries the badge.`,...v.parameters?.docs?.description}}},y.parameters={...y.parameters,docs:{...y.parameters?.docs,source:{originalSource:`args => <AssignmentsTable {...args} />`,...y.parameters?.docs?.source},description:{story:`Issue #355 and #415: nine lectures, with two sections each of CMPSC 8 and CMPSC 190DD, so the
longest name the page can produce, "190DD (0100)" (12 characters), is on show. It fits on one line
in its 100px column because the name is shown at 80% of the heading size.`,...y.parameters?.docs?.description}}},b.parameters={...b.parameters,docs:{...b.parameters?.docs,source:{originalSource:`args => <AssignmentsTable {...args} />`,...b.parameters?.docs?.source},description:{story:`A ULA recruitment: its own identity columns, and nobody assigned yet, so no cell is outlined.`,...b.parameters?.docs?.description}}},x.parameters={...x.parameters,docs:{...x.parameters?.docs,source:{originalSource:`args => <AssignmentsTable {...args} />`,...x.parameters?.docs?.source},description:{story:`Nothing to show: headings alone.`,...x.parameters?.docs?.description}}},S.parameters={...S.parameters,docs:{...S.parameters?.docs,source:{originalSource:`args => <AssignmentsTable {...args} />`,...S.parameters?.docs?.source},description:{story:`Issue #574: given the recruitment's applications, the table has a column for every other answer
on a TA application, between Graduation Date and Tentative Assignment, in the order of the form:
Middle Name, the GPAs, Residency Status, the language exam, Prior Coursework, Topic Proficiencies,
the choices, the comments, Submitted, Status, Notice Version. The page hides them until the admin
shows one; here they are all shown. Alan is in his first quarter, so his GPAs say so; the fourth
applicant's application has blank answers.`,...S.parameters?.docs?.description}}},C.parameters={...C.parameters,docs:{...C.parameters?.docs,source:{originalSource:`args => <AssignmentsTable {...args} />`,...C.parameters?.docs?.source},description:{story:`Issue #574: a ULA recruitment's detail columns are its own: Changing Major, Perm Number, Video
Link, the BS/MS, employment, I-9 and training answers, Interests, and the availability for each
choice; the GPAs and Previous ULA Quarters are identity columns already, so not repeated.`,...C.parameters?.docs?.description}}},E.parameters={...E.parameters,docs:{...E.parameters?.docs,source:{originalSource:`({
  frozenThrough: initial,
  hiddenColumns: hiddenAtFirst,
  ...args
}) => {
  const [frozenThrough, setFrozenThrough] = useState(initial);
  const [hiddenColumns, setHiddenColumns] = useState(hiddenAtFirst);
  return <AssignmentsTable {...args} hiddenColumns={hiddenColumns} hideLinks={{
    choices: assignmentColumnChoices(args.data),
    onHide: id => setHiddenColumns([...hiddenColumns, id])
  }} freezeLinks={{
    choices: assignmentFreezeChoices(args.data),
    frozenThrough,
    onFreeze: setFrozenThrough
  }} />;
}`,...E.parameters?.docs?.source},description:{story:`Issue #525: nothing frozen. Each identity heading has "freeze" at its top left and "hide" at its
top right; Tentative Assignment has "freeze" alone (it cannot be hidden); the lecture headings
have "hide" alone. Click a "freeze" link to freeze the columns from the left through that one.`,...E.parameters?.docs?.description}}},D.parameters={...D.parameters,docs:{...D.parameters?.docs,source:{originalSource:`({
  frozenThrough: initial,
  hiddenColumns: hiddenAtFirst,
  ...args
}) => {
  const [frozenThrough, setFrozenThrough] = useState(initial);
  const [hiddenColumns, setHiddenColumns] = useState(hiddenAtFirst);
  return <AssignmentsTable {...args} hiddenColumns={hiddenColumns} hideLinks={{
    choices: assignmentColumnChoices(args.data),
    onHide: id => setHiddenColumns([...hiddenColumns, id])
  }} freezeLinks={{
    choices: assignmentFreezeChoices(args.data),
    frozenThrough,
    onFreeze: setFrozenThrough
  }} />;
}`,...D.parameters?.docs?.source},description:{story:`Issue #525: frozen through Last Name. Scroll sideways: First Name and Last Name stay put and the
other columns pass under them. Last Name's link reads "unfreeze"; First Name has none.`,...D.parameters?.docs?.description}}},O.parameters={...O.parameters,docs:{...O.parameters?.docs,source:{originalSource:`({
  frozenThrough: initial,
  hiddenColumns: hiddenAtFirst,
  ...args
}) => {
  const [frozenThrough, setFrozenThrough] = useState(initial);
  const [hiddenColumns, setHiddenColumns] = useState(hiddenAtFirst);
  return <AssignmentsTable {...args} hiddenColumns={hiddenColumns} hideLinks={{
    choices: assignmentColumnChoices(args.data),
    onHide: id => setHiddenColumns([...hiddenColumns, id])
  }} freezeLinks={{
    choices: assignmentFreezeChoices(args.data),
    frozenThrough,
    onFreeze: setFrozenThrough
  }} />;
}`,...O.parameters?.docs?.source},description:{story:`Issue #525: with the columns between hidden, the names and the Tentative Assignment dropdown are
frozen side by side, so each row can be assigned while its lecture ranks scroll past.`,...O.parameters?.docs?.description}}}})))()}A();export{v as Default,S as DetailColumns,x as Empty,E as FreezeLinks,D as FrozenThroughLastName,O as FrozenThroughTentativeAssignment,y as ManyCourses,C as UlaDetailColumns,b as UlaRecruitment,k as __namedExportsOrder,g as default};