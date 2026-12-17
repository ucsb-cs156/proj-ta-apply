import{n as e}from"./rolldown-runtime-sJBDdmOt.js";import{c as t,s as n}from"./cookieStore-BfWymzj6.js";import{n as r,t as i}from"./http-DN5juuvx.js";import{t as a}from"./jsx-runtime-MKhVqBIO.js";import{n as o,t as s}from"./Button-DOykcUEi.js";import{i as c,n as l}from"./developerModeFooter-BKyEo1x9.js";import{n as u,t as d}from"./Footer-BaFo9bFb.js";var f,p,m,h,g,_;function v(){return(v=e((()=>{t(),r(),o(),u(),c(),f=a(),p={title:`components/Nav/Footer`,component:d,parameters:{layout:`fullscreen`,msw:{handlers:[i.get(`/api/developerMode`,()=>n.json({available:!1,on:!1}))]}},tags:[`autodocs`]},m={},h={parameters:{msw:{handlers:[i.get(`/api/developerMode`,()=>n.json({available:!0,on:!0}))]}}},g={parameters:h.parameters,render:()=>(0,f.jsx)(l.Provider,{value:(0,f.jsx)(s,{size:`sm`,variant:`outline-danger`,children:`Create Fake Things`}),children:(0,f.jsx)(d,{})})},_=[`Default`,`DeveloperModeOn`,`DeveloperModeOnWithControls`],m.parameters={...m.parameters,docs:{...m.parameters?.docs,source:{originalSource:`{}`,...m.parameters?.docs?.source}}},h.parameters={...h.parameters,docs:{...h.parameters?.docs,source:{originalSource:`{
  parameters: {
    msw: {
      handlers: [http.get("/api/developerMode", () => HttpResponse.json({
        available: true,
        on: true
      }))]
    }
  }
}`,...h.parameters?.docs?.source},description:{story:`Developer mode is on (issue #217): the red badge sits flush right.`,...h.parameters?.docs?.description}}},g.parameters={...g.parameters,docs:{...g.parameters?.docs,source:{originalSource:`{
  parameters: DeveloperModeOn.parameters,
  render: () => <DeveloperModeFooterControlsContext.Provider value={<Button size="sm" variant="outline-danger">
          Create Fake Things
        </Button>}>
      <Footer />
    </DeveloperModeFooterControlsContext.Provider>
}`,...g.parameters?.docs?.source},description:{story:`A page has registered controls for the slot, which appear to the left of the badge.`,...g.parameters?.docs?.description}}}})))()}v();export{m as Default,h as DeveloperModeOn,g as DeveloperModeOnWithControls,_ as __namedExportsOrder,p as default};