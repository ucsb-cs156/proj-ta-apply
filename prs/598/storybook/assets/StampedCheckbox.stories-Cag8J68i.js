import{n as e}from"./rolldown-runtime-sJBDdmOt.js";import{t}from"./react-DlPsW1c0.js";import{t as n}from"./jsx-runtime-MKhVqBIO.js";import{c as r,o as i}from"./pacificTime-DK7Cf4AY.js";import{n as a,t as o}from"./StampedCheckbox-C71RDSeL.js";var s,c,l,u,d,f,p,m,h,g,_;function v(){return(v=e((()=>{s=t(),a(),i(),c=n(),{fn:l}=__STORYBOOK_MODULE_TEST__,u={title:`components/Common/StampedCheckbox`,component:o,tags:[`autodocs`],args:{id:`formal-offer-sent`,label:`Formal Offer Sent`,onChange:l()}},d={args:{stamp:`2026-11-21T08:05:00`}},f={args:{stamp:null}},p={args:{stamp:`2026-11-21T08:05:00`,disabled:!0}},m={args:{stamp:null,disabled:!0}},h={args:{stamp:`2026-11-21T08:05:00`,hideLabel:!0}},g={render:e=>{let[t,n]=(0,s.useState)(null);return(0,c.jsx)(o,{...e,stamp:t,onChange:t=>{e.onChange(t),n(t?r():null)}})}},_=[`Checked`,`Unchecked`,`DisabledChecked`,`DisabledUnchecked`,`HiddenLabel`,`Interactive`],d.parameters={...d.parameters,docs:{...d.parameters?.docs,source:{originalSource:`{
  args: {
    stamp: "2026-11-21T08:05:00"
  }
}`,...d.parameters?.docs?.source},description:{story:`Checked, with when it was checked under it.`,...d.parameters?.docs?.description}}},f.parameters={...f.parameters,docs:{...f.parameters?.docs,source:{originalSource:`{
  args: {
    stamp: null
  }
}`,...f.parameters?.docs?.source},description:{story:`Unchecked: no stamp, nothing under the box.`,...f.parameters?.docs?.description}}},p.parameters={...p.parameters,docs:{...p.parameters?.docs,source:{originalSource:`{
  args: {
    stamp: "2026-11-21T08:05:00",
    disabled: true
  }
}`,...p.parameters?.docs?.source},description:{story:`Disabled, for someone who may look but not edit.`,...p.parameters?.docs?.description}}},m.parameters={...m.parameters,docs:{...m.parameters?.docs,source:{originalSource:`{
  args: {
    stamp: null,
    disabled: true
  }
}`,...m.parameters?.docs?.source}}},h.parameters={...h.parameters,docs:{...h.parameters?.docs,source:{originalSource:`{
  args: {
    stamp: "2026-11-21T08:05:00",
    hideLabel: true
  }
}`,...h.parameters?.docs?.source},description:{story:`In a table whose column heading is the label: the label is only for screen readers.`,...h.parameters?.docs?.description}}},g.parameters={...g.parameters,docs:{...g.parameters?.docs,source:{originalSource:`{
  render: args => {
    const [stamp, setStamp] = useState<string | null>(null);
    return <StampedCheckbox {...args} stamp={stamp} onChange={checked => {
      args.onChange(checked);
      setStamp(checked ? pacificNowLocalIso() : null);
    }} />;
  }
}`,...g.parameters?.docs?.source},description:{story:`Tick and untick it. In the app the backend records the time and sends the stamp back; here a
stateful wrapper fakes that with the Pacific clock now.`,...g.parameters?.docs?.description}}}})))()}v();export{d as Checked,p as DisabledChecked,m as DisabledUnchecked,h as HiddenLabel,g as Interactive,f as Unchecked,_ as __namedExportsOrder,u as default};