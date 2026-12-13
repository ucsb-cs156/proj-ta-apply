import{n as e}from"./rolldown-runtime-sJBDdmOt.js";import{t}from"./react-DlPsW1c0.js";import{c as n,s as r}from"./cookieStore-BfWymzj6.js";import{n as i,t as a}from"./http-DN5juuvx.js";import{t as o}from"./jsx-runtime-MKhVqBIO.js";import{n as s,t as c}from"./FakeAllocationsModal-CnVXI5j3.js";var l,u,d,f,p,m,h,g;function _(){return(_=e((()=>{t(),n(),i(),s(),l=o(),u={title:`components/Recruitments/FakeAllocationsModal`,component:c,parameters:{msw:{handlers:[a.post(`/api/admin/developer/fakeAllocations`,()=>r.json([]))]}}},d=({courseCount:e})=>(0,l.jsx)(c,{recruitments:[{recruitmentId:1,courseCount:e}],onHide:()=>{},testIdPrefix:`Story`}),f=d.bind({}),f.args={courseCount:4},p=d.bind({}),p.args={courseCount:1},m=d.bind({}),m.args={courseCount:0},h=()=>(0,l.jsx)(c,{recruitments:[{recruitmentId:5,courseCount:4,type:`TA`},{recruitmentId:6,courseCount:2,type:`ULA`}],onHide:()=>{},testIdPrefix:`Story`}),h.__docgenInfo={description:`Both recruitments of a quarter, as on the Combined Allocation page (issue #358): a box for each
type's target, sized to its own courses; the estimates and visibility apply to both.`,methods:[],displayName:`TwoRecruitments`},g=[`FourCourses`,`OneCourse`,`NoCourses`,`TwoRecruitments`],f.parameters={...f.parameters,docs:{...f.parameters?.docs,source:{originalSource:`({
  courseCount
}) => <FakeAllocationsModal recruitments={[{
  recruitmentId: 1,
  courseCount
}]} onHide={() => {}} testIdPrefix="Story" />`,...f.parameters?.docs?.source},description:{story:`Four courses: the target starts at four, and may go up to twelve (three per course).`,...f.parameters?.docs?.description}}},p.parameters={...p.parameters,docs:{...p.parameters?.docs,source:{originalSource:`({
  courseCount
}) => <FakeAllocationsModal recruitments={[{
  recruitmentId: 1,
  courseCount
}]} onHide={() => {}} testIdPrefix="Story" />`,...p.parameters?.docs?.source},description:{story:`One course: the target starts at one, and may go up to three.`,...p.parameters?.docs?.description}}},m.parameters={...m.parameters,docs:{...m.parameters?.docs,source:{originalSource:`({
  courseCount
}) => <FakeAllocationsModal recruitments={[{
  recruitmentId: 1,
  courseCount
}]} onHide={() => {}} testIdPrefix="Story" />`,...m.parameters?.docs?.source},description:{story:`No courses: there is nothing to allocate to, so the target is flagged and Fake is disabled.`,...m.parameters?.docs?.description}}},h.parameters={...h.parameters,docs:{...h.parameters?.docs,source:{originalSource:`() => <FakeAllocationsModal recruitments={[{
  recruitmentId: 5,
  courseCount: 4,
  type: "TA"
}, {
  recruitmentId: 6,
  courseCount: 2,
  type: "ULA"
}]} onHide={() => {}} testIdPrefix="Story" />`,...h.parameters?.docs?.source},description:{story:`Both recruitments of a quarter, as on the Combined Allocation page (issue #358): a box for each
type's target, sized to its own courses; the estimates and visibility apply to both.`,...h.parameters?.docs?.description}}}})))()}_();export{f as FourCourses,m as NoCourses,p as OneCourse,h as TwoRecruitments,g as __namedExportsOrder,u as default};