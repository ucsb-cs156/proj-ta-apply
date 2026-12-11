import React from "react";
import { HttpResponse, http } from "msw";
import InstructorReleaseNoticeEditorCard from "main/components/Notices/InstructorReleaseNoticeEditorCard";
import instructorReleaseNoticeFixtures from "fixtures/instructorReleaseNoticeFixtures";

const save = http.post(
  "/api/admin/instructorReleaseNotices",
  async ({ request }) => {
    const body = await request.json();
    return HttpResponse.json({
      id: 4,
      type: new URL(request.url).searchParams.get("type"),
      content: body.content,
      createdAt: new Date().toISOString().slice(0, 19),
    });
  },
);

const history = (versions) =>
  http.get("/api/admin/instructorReleaseNotices/all", () =>
    HttpResponse.json(versions),
  );

export default {
  title: "components/Notices/InstructorReleaseNoticeEditorCard",
  component: InstructorReleaseNoticeEditorCard,
};

const Template = (args) => <InstructorReleaseNoticeEditorCard {...args} />;

/** The TA card, with the seeded default and one later version. */
export const TaWithHistory = Template.bind({});
TaWithHistory.args = { type: "TA" };
TaWithHistory.parameters = {
  msw: {
    handlers: [history(instructorReleaseNoticeFixtures.taHistory), save],
  },
};

/** The ULA card, with the seeded default alone. */
export const UlaDefault = Template.bind({});
UlaDefault.args = { type: "ULA" };
UlaDefault.parameters = {
  msw: {
    handlers: [history(instructorReleaseNoticeFixtures.ulaHistory), save],
  },
};

/** Every version removed by hand: the editor is empty and the page shows no notice. */
export const Empty = Template.bind({});
Empty.args = { type: "TA" };
Empty.parameters = {
  msw: { handlers: [history([]), save] },
};
