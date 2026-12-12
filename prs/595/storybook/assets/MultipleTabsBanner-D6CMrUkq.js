import{n as e}from"./rolldown-runtime-sJBDdmOt.js";import{t}from"./jsx-runtime-MKhVqBIO.js";import{r as n,t as r}from"./others-CxwwxXwi.js";function i({others:e,noun:t,audience:r,newest:i=!1,testId:o=`MultipleTabsBanner`,announce:s=!0}){return e.length===0?null:(0,a.jsx)(`div`,{className:`alert alert-warning`,role:s?`alert`:void 0,style:{overflowWrap:`anywhere`},"data-testid":o,children:n(e,t,r,i)})}var a;function o(){return(o=e((()=>{r(),a=t(),i.__docgenInfo={description:`The warning shown while the server says another tab or window is working on the same thing
(issue #273): who they are, then that it is risky. It is advice, so it has no buttons. The names
are shown as text, which React escapes, never as markup. Plain Bootstrap classes, so that nothing
but React is needed.`,methods:[],displayName:`MultipleTabsBanner`,props:{others:{required:!0,tsType:{name:`Array`,elements:[{name:`signature`,type:`object`,raw:`{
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
application open. Absent means not an admin.`}]}}],raw:`OtherClient[]`},description:`Who else is working on the same thing, as the server last said; nothing is shown if no one.`},noun:{required:!0,tsType:{name:`string`},description:`What is open twice, as it should read in the sentence: "application", "budget".`},audience:{required:!1,tsType:{name:`union`,raw:`"default" | "admin" | "applicant" | "applicationAdmin"`,elements:[{name:`literal`,value:`"default"`},{name:`literal`,value:`"admin"`},{name:`literal`,value:`"applicant"`},{name:`literal`,value:`"applicationAdmin"`}]},description:`Who is reading it, which decides the closing sentence; "default" if not said.`},newest:{required:!1,tsType:{name:`boolean`},description:`This tab arrived after every other one, so it says who is "already" there rather than who is
"also" editing. The banner of the tab that was open first leaves this false.`,defaultValue:{value:`false`,computed:!1}},testId:{required:!1,tsType:{name:`string`},description:``,defaultValue:{value:`"MultipleTabsBanner"`,computed:!1}},announce:{required:!1,tsType:{name:`boolean`},description:`Whether assistive technology should announce it when it appears. True for the live warning;
false for a picture of it in the Help, which is not a warning about anything.`,defaultValue:{value:`true`,computed:!1}}}}})))()}export{o as n,i as t};