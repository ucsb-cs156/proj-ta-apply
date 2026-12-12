import{n as e}from"./rolldown-runtime-sJBDdmOt.js";import{n as t,t as n}from"./DateTimeStamp-D8f9CaPk.js";var r,i,a,o,s,c,l;function u(){return(u=e((()=>{t(),r={title:`components/Common/DateTimeStamp`,component:n,tags:[`autodocs`]},i={args:{stamp:`2026-11-21T08:05:00`}},a={args:{stamp:`2026-07-04T15:30:00`}},o={args:{stamp:`2026-01-01T00:00:00`}},s={args:{stamp:`2026-11-02T03:30:00Z`}},c={args:{stamp:null}},l=[`Morning`,`Afternoon`,`Midnight`,`ZonedInstant`,`NoStamp`],i.parameters={...i.parameters,docs:{...i.parameters?.docs,source:{originalSource:`{
  args: {
    stamp: "2026-11-21T08:05:00"
  }
}`,...i.parameters?.docs?.source},description:{story:`A Pacific wall-clock stamp as the API sends it: shown as it reads, mm/dd/yy over h:mm AM/PM.`,...i.parameters?.docs?.description}}},a.parameters={...a.parameters,docs:{...a.parameters?.docs,source:{originalSource:`{
  args: {
    stamp: "2026-07-04T15:30:00"
  }
}`,...a.parameters?.docs?.source}}},o.parameters={...o.parameters,docs:{...o.parameters?.docs,source:{originalSource:`{
  args: {
    stamp: "2026-01-01T00:00:00"
  }
}`,...o.parameters?.docs?.source}}},s.parameters={...s.parameters,docs:{...s.parameters?.docs,source:{originalSource:`{
  args: {
    stamp: "2026-11-02T03:30:00Z"
  }
}`,...s.parameters?.docs?.source},description:{story:`An instant with a zone is converted to Pacific: 03:30 UTC is 7:30 PM the evening before.`,...s.parameters?.docs?.description}}},c.parameters={...c.parameters,docs:{...c.parameters?.docs,source:{originalSource:`{
  args: {
    stamp: null
  }
}`,...c.parameters?.docs?.source},description:{story:`No stamp: nothing is rendered at all.`,...c.parameters?.docs?.description}}}})))()}u();export{a as Afternoon,o as Midnight,i as Morning,c as NoStamp,s as ZonedInstant,l as __namedExportsOrder,r as default};