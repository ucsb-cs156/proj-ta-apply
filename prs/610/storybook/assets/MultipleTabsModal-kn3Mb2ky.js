import{n as e}from"./rolldown-runtime-sJBDdmOt.js";import{t}from"./react-DlPsW1c0.js";import{t as n}from"./jsx-runtime-MKhVqBIO.js";import{i as r,n as i,r as a,t as o}from"./NamedModal-C31YlZeC.js";import{r as s,t as c}from"./others-CxwwxXwi.js";function l({others:e,newest:t,arrivedAt:n,noun:r,audience:i,onLeave:c,testId:l=`MultipleTabsModal`}){let[f,p]=(0,u.useState)(null),m=(0,u.useRef)(0),h=f?.arrivedAt===n?f.choice:null,g=t&&e.length>0&&h!==`continue`;if((0,u.useEffect)(()=>{m.current=Date.now()},[g]),!g)return null;let _=e=>p({choice:e,arrivedAt:n});return(0,d.jsxs)(o,{show:!0,backdrop:`static`,centered:!0,"data-testid":l,onKeyDownCapture:e=>{e.key===`Enter`&&Date.now()-m.current<1e3&&e.preventDefault()},children:[(0,d.jsx)(a.Header,{children:(0,d.jsxs)(o.Title,{children:[`This `,r,` is open in more than one place`]})}),(0,d.jsxs)(a.Body,{style:{overflowWrap:`anywhere`},children:[(0,d.jsx)(`p`,{"data-testid":`${l}-message`,children:s(e,r,i,!0)}),h===`wait`&&(0,d.jsx)(`p`,{role:`status`,"data-testid":`${l}-waiting`,children:`Waiting for the other tabs or windows to close. This will close by itself when they have, and you can carry on here.`}),(0,d.jsxs)(`div`,{className:`d-grid gap-2`,children:[(0,d.jsx)(`button`,{type:`button`,className:`btn btn-primary`,onClick:c,"data-testid":`${l}-leave`,children:`Leave this page`}),(0,d.jsx)(`button`,{type:`button`,className:`btn btn-outline-secondary`,disabled:h===`wait`,onClick:()=>_(`wait`),"data-testid":`${l}-wait`,children:`Wait for the other tabs or windows to close, then resume here`}),(0,d.jsx)(`button`,{type:`button`,className:`btn btn-outline-danger`,onClick:()=>_(`continue`),"data-testid":`${l}-continue`,children:`Continue anyway`})]})]})]})}var u,d;function f(){return(f=e((()=>{u=t(),r(),i(),c(),d=n(),l.__docgenInfo={description:`The question put to the newer of several tabs on the same thing (issue #284), which must be
answered, with three choices:

- Leave this page: {@link MultipleTabsModalProps.onLeave}.
- Wait for the other tabs or windows to close, then resume here: the page stays covered, and the
  modal closes by itself when the server says there is no one else.
- Continue anyway: the modal closes and does not come back for this tab's stay, though the banner
  remains. It comes back only if this tab arrives afresh.

Only the newest tab is asked. The older tabs keep the banner alone, so that whoever was there
first is never interrupted while typing, and two tabs cannot both choose to wait for the other
and be stuck: the oldest tab is never asked to wait for anyone. A tab that is waiting and then
stops being the newest, because another tab has arrived, is released at once for the same
reason.

The modal does not take focus onto any button, so Enter typed for the form cannot choose
anything, and Enter is ignored for the first {@link ENTER_IGNORED_MS} milliseconds besides.
Escape does nothing: the question must be answered, and Escape is too easily pressed in passing.
Focus stays inside it, it is labelled by its title, and it is announced as a dialog.`,methods:[],displayName:`MultipleTabsModal`,props:{others:{required:!0,tsType:{name:`Array`,elements:[{name:`signature`,type:`object`,raw:`{
  /** What to call them: for the people of this app, "email (Full Name)", or just the email. */
  label: string;
  /** They are the same person as the one asking: another tab or window of their own. */
  samePerson: boolean;
  /**
   * They are an admin (issue #302), which lets an applicant be told that an admin has their
   * application open. Absent means not an admin.
   */
  admin?: boolean;
}`,signature:{properties:[{key:`label`,value:{name:`string`,required:!0},description:`What to call them: for the people of this app, "email (Full Name)", or just the email.`},{key:`samePerson`,value:{name:`boolean`,required:!0},description:`They are the same person as the one asking: another tab or window of their own.`},{key:`admin`,value:{name:`boolean`,required:!1},description:`They are an admin (issue #302), which lets an applicant be told that an admin has their
application open. Absent means not an admin.`}]}}],raw:`OtherClient[]`},description:`Who else is working on the same thing, as the server last said.`},newest:{required:!0,tsType:{name:`boolean`},description:`This tab arrived after every other one, so it is the one that is asked. Others never see it.`},arrivedAt:{required:!0,tsType:{name:`number`},description:`When the server counts this tab as having arrived. A choice is remembered only for as long as
this stays the same, so a tab that arrives afresh is asked afresh.`},noun:{required:!0,tsType:{name:`string`},description:`What is open twice, as it should read in the sentence: "application", "budget".`},audience:{required:!1,tsType:{name:`union`,raw:`"default" | "admin" | "applicant" | "applicationAdmin"`,elements:[{name:`literal`,value:`"default"`},{name:`literal`,value:`"admin"`},{name:`literal`,value:`"applicant"`},{name:`literal`,value:`"applicationAdmin"`}]},description:`Who is reading it, which decides the closing sentence; "default" if not said.`},onLeave:{required:!0,tsType:{name:`signature`,type:`function`,raw:`() => void`,signature:{arguments:[],return:{name:`void`}}},description:`Called when the user chooses to leave. It should say goodbye and take the user away.`},testId:{required:!1,tsType:{name:`string`},description:``,defaultValue:{value:`"MultipleTabsModal"`,computed:!1}}}}})))()}export{f as n,l as t};