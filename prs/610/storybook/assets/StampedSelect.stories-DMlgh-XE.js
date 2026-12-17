import{n as e}from"./rolldown-runtime-sJBDdmOt.js";import{t}from"./react-DlPsW1c0.js";import{t as n}from"./jsx-runtime-MKhVqBIO.js";import{c as r,o as i}from"./pacificTime-DK7Cf4AY.js";import{n as a,t as o}from"./StampedSelect-COtSO_93.js";var s,c,l,u,d,f,p,m,h,g,_;function v(){return(v=e((()=>{s=t(),a(),i(),c=n(),{fn:l}=__STORYBOOK_MODULE_TEST__,u={title:`components/Common/StampedSelect`,component:o,tags:[`autodocs`],args:{id:`new-hire-form`,label:`New Hire form done (or not needed)`,options:[{value:`DONE`,label:`Done`},{value:`NOT_NEEDED`,label:`Not needed`}],onChange:l()}},d={args:{value:null,stamp:null}},f={args:{value:`DONE`,stamp:`2026-11-21T08:05:00`}},p={args:{value:`NOT_NEEDED`,stamp:`2026-11-23T16:45:00`}},m={args:{value:`DONE`,stamp:`2026-11-21T08:05:00`,disabled:!0}},h={args:{value:`DONE`,stamp:`2026-11-21T08:05:00`,hideLabel:!0}},g={render:e=>{let[t,n]=(0,s.useState)(null),[i,a]=(0,s.useState)(null);return(0,c.jsx)(o,{...e,value:t,stamp:i,onChange:t=>{e.onChange(t),n(t),a(t===null?null:r())}})}},_=[`Blank`,`Done`,`NotNeeded`,`Disabled`,`HiddenLabel`,`Interactive`],d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{
  args: {
    value: null,
    stamp: null
  }
}`,...d.parameters?.docs?.source},description:{story:`Nothing chosen yet, so no stamp either.`,...d.parameters?.docs?.description}}},f.parameters={...f.parameters,docs:{...f.parameters?.docs,source:{originalSource:`{
  args: {
    value: "DONE",
    stamp: "2026-11-21T08:05:00"
  }
}`,...f.parameters?.docs?.source}}},p.parameters={...p.parameters,docs:{...p.parameters?.docs,source:{originalSource:`{
  args: {
    value: "NOT_NEEDED",
    stamp: "2026-11-23T16:45:00"
  }
}`,...p.parameters?.docs?.source}}},m.parameters={...m.parameters,docs:{...m.parameters?.docs,source:{originalSource:`{
  args: {
    value: "DONE",
    stamp: "2026-11-21T08:05:00",
    disabled: true
  }
}`,...m.parameters?.docs?.source},description:{story:`Disabled, for someone who may look but not edit.`,...m.parameters?.docs?.description}}},h.parameters={...h.parameters,docs:{...h.parameters?.docs,source:{originalSource:`{
  args: {
    value: "DONE",
    stamp: "2026-11-21T08:05:00",
    hideLabel: true
  }
}`,...h.parameters?.docs?.source},description:{story:`In a table whose column heading is the label: the label is only for screen readers.`,...h.parameters?.docs?.description}}},g.parameters={...g.parameters,docs:{...g.parameters?.docs,source:{originalSource:`{
  render: args => {
    const [value, setValue] = useState<string | null>(null);
    const [stamp, setStamp] = useState<string | null>(null);
    return <StampedSelect {...args} value={value} stamp={stamp} onChange={chosen => {
      args.onChange(chosen);
      setValue(chosen);
      setStamp(chosen === null ? null : pacificNowLocalIso());
    }} />;
  }
}`,...g.parameters?.docs?.source},description:{story:`Choose and clear it. In the app the backend records the time and sends the stamp back; here a
stateful wrapper fakes that with the Pacific clock now.`,...g.parameters?.docs?.description}}}})))()}v();export{d as Blank,m as Disabled,f as Done,h as HiddenLabel,g as Interactive,p as NotNeeded,_ as __namedExportsOrder,u as default};