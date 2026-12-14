import{n as e}from"./rolldown-runtime-sJBDdmOt.js";import{c as t,s as n}from"./cookieStore-BfWymzj6.js";import{n as r,t as i}from"./http-DN5juuvx.js";import{t as a}from"./jsx-runtime-MKhVqBIO.js";import{n as o,t as s}from"./InterestLegend-MEi60Lzw.js";import{a as c,i as l,r as u,t as d}from"./candidatesFixtures-K7sN4FDB.js";var f,p,m,h,g,_,v,y,b,x,S,C,w,T;function E(){return(E=e((()=>{c(),o(),u(),r(),t(),f=a(),p={title:`components/Instructor/CandidateTable`,component:l,args:{candidates:d,type:`TA`,editable:!0,apiUrl:`/api/instructor/recruitments/1/courses/2/candidates`,applicationUrl:`/recruitments/1/courses/2/applications`,columnsStorageKey:`candidateRanking.hiddenColumns.storybook.TA`},parameters:{msw:{handlers:[i.put(`/api/instructor/recruitments/1/courses/2/candidates/:id/rank`,async({request:e})=>n.json({...await e.json(),version:4}))]}}},m={},h={args:{type:`ULA`}},g={args:{type:`ULA`,columnsStorageKey:`candidateRanking.hiddenColumns.storybook.comments`},decorators:[e=>(localStorage.setItem(`candidateRanking.hiddenColumns.storybook.comments.shown`,JSON.stringify([`comments`])),(0,f.jsx)(e,{}))]},_={args:{editable:!1}},v={args:{candidates:[]}},y={parameters:{chromatic:{delay:2500}},args:{candidates:d.map(e=>({...e,rank:1}))}},b={parameters:{chromatic:{delay:2500}},args:{candidates:d.map((e,t)=>({...e,rank:t<2?1:t<4?2:null}))}},x={args:{type:`ULA`,candidates:d.map((e,t)=>t===0?{...e,firstQuarter:!0,gpaMajor:null,gpaOverall:null}:e)}},S={args:{columnsStorageKey:`candidateRanking.hiddenColumns.storybook.some`},decorators:[e=>(localStorage.setItem(`candidateRanking.hiddenColumns.storybook.some`,JSON.stringify([`email`,`major`])),(0,f.jsx)(e,{}))]},C={parameters:{chromatic:{delay:2500}},args:{columnsStorageKey:`candidateRanking.hiddenColumns.storybook.tied`,candidates:d.map(e=>({...e,rank:1}))},decorators:[e=>(localStorage.setItem(`candidateRanking.hiddenColumns.storybook.tied`,JSON.stringify([`email`,`major`,`classLevel`])),(0,f.jsx)(e,{}))]},w={parameters:{chromatic:{delay:2500}},args:{candidates:d.map((e,t)=>({...e,rank:t<2?1:t+1}))},decorators:[e=>(0,f.jsxs)(f.Fragment,{children:[(0,f.jsx)(e,{}),(0,f.jsx)(s,{testIdPrefix:`CandidateTable-story-legend`})]})]},T=[`TA`,`ULA`,`ULAWithComments`,`ReadOnly`,`Empty`,`Tied`,`TwoTiedGroups`,`FirstQuarterCandidate`,`SomeColumnsHidden`,`TiedWithColumnsHidden`,`InterestColours`],m.parameters={...m.parameters,docs:{...m.parameters?.docs,source:{originalSource:`{}`,...m.parameters?.docs?.source}}},h.parameters={...h.parameters,docs:{...h.parameters?.docs,source:{originalSource:`{
  args: {
    type: "ULA"
  }
}`,...h.parameters?.docs?.source}}},g.parameters={...g.parameters,docs:{...g.parameters?.docs,source:{originalSource:`{
  args: {
    type: "ULA",
    columnsStorageKey: "candidateRanking.hiddenColumns.storybook.comments"
  },
  decorators: [Story => {
    localStorage.setItem("candidateRanking.hiddenColumns.storybook.comments.shown", JSON.stringify(["comments"]));
    return <Story />;
  }]
}`,...g.parameters?.docs?.source},description:{story:`Issue #447 review: the ULA table with the opt-in Comments column shown, as the instructor's
browser remembers it, at its default width (25% of the window, at least 200px).`,...g.parameters?.docs?.description}}},_.parameters={..._.parameters,docs:{..._.parameters?.docs,source:{originalSource:`{
  args: {
    editable: false
  }
}`,..._.parameters?.docs?.source}}},v.parameters={...v.parameters,docs:{...v.parameters?.docs,source:{originalSource:`{
  args: {
    candidates: []
  }
}`,...v.parameters?.docs?.source}}},y.parameters={...y.parameters,docs:{...y.parameters?.docs,source:{originalSource:`{
  parameters: {
    chromatic: {
      delay: 2500
    }
  },
  args: {
    candidates: candidatesFixtures.map(candidate => ({
      ...candidate,
      rank: 1
    }))
  }
}`,...y.parameters?.docs?.source}}},b.parameters={...b.parameters,docs:{...b.parameters?.docs,source:{originalSource:`{
  parameters: {
    chromatic: {
      delay: 2500
    }
  },
  args: {
    candidates: candidatesFixtures.map((candidate, i) => ({
      ...candidate,
      rank: i < 2 ? 1 : i < 4 ? 2 : null
    }))
  }
}`,...b.parameters?.docs?.source},description:{story:`Issue #311: two groups of tied rankings, each with its own warning under its last row.`,...b.parameters?.docs?.description}}},x.parameters={...x.parameters,docs:{...x.parameters?.docs,source:{originalSource:`{
  args: {
    type: "ULA",
    candidates: candidatesFixtures.map((candidate, i) => i === 0 ? {
      ...candidate,
      firstQuarter: true,
      gpaMajor: null,
      gpaOverall: null
    } : candidate)
  }
}`,...x.parameters?.docs?.source},description:{story:`Issue #292: a first quarter applicant has no GPAs yet, so the cells say so.`,...x.parameters?.docs?.description}}},S.parameters={...S.parameters,docs:{...S.parameters?.docs,source:{originalSource:`{
  args: {
    columnsStorageKey: "candidateRanking.hiddenColumns.storybook.some"
  },
  decorators: [Story => {
    localStorage.setItem("candidateRanking.hiddenColumns.storybook.some", JSON.stringify(["email", "major"]));
    return <Story />;
  }]
}`,...S.parameters?.docs?.source},description:{story:`Issue #312: some columns hidden, as the instructor's browser remembers them.`,...S.parameters?.docs?.description}}},C.parameters={...C.parameters,docs:{...C.parameters?.docs,source:{originalSource:`{
  parameters: {
    chromatic: {
      delay: 2500
    }
  },
  args: {
    columnsStorageKey: "candidateRanking.hiddenColumns.storybook.tied",
    candidates: candidatesFixtures.map(candidate => ({
      ...candidate,
      rank: 1
    }))
  },
  decorators: [Story => {
    localStorage.setItem("candidateRanking.hiddenColumns.storybook.tied", JSON.stringify(["email", "major", "classLevel"]));
    return <Story />;
  }]
}`,...C.parameters?.docs?.source},description:{story:`Issue #312: with columns hidden the tied warning still spans the table.`,...C.parameters?.docs?.description}}},w.parameters={...w.parameters,docs:{...w.parameters?.docs,source:{originalSource:`{
  parameters: {
    chromatic: {
      delay: 2500
    }
  },
  args: {
    candidates: candidatesFixtures.map((candidate, i) => ({
      ...candidate,
      rank: i < 2 ? 1 : i + 1
    }))
  },
  decorators: [Story => <>
        <Story />
        <InterestLegend testIdPrefix="CandidateTable-story-legend" />
      </>]
}`,...w.parameters?.docs?.source},description:{story:`Issue #441: a filled-in table with every level of interest (1st choice, 2nd choice,
Enthusiastic, Would Consider, Not Interested), each Course Preference cell in its pastel
colour, the two candidates tied at rank 1 in yellow, and the legend underneath to compare the
cells against. If the cells lose their colours (as they did once Bootstrap's table rule
outranked the colour classes), this story's Chromatic snapshot shows plain white cells beside
coloured swatches.`,...w.parameters?.docs?.description}}}})))()}E();export{v as Empty,x as FirstQuarterCandidate,w as InterestColours,_ as ReadOnly,S as SomeColumnsHidden,m as TA,y as Tied,C as TiedWithColumnsHidden,b as TwoTiedGroups,h as ULA,g as ULAWithComments,T as __namedExportsOrder,p as default};