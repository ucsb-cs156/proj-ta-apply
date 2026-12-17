import React from "react";
import { HttpResponse, http } from "msw";
import { fn } from "storybook/test";
import ReleaseResultsModal from "main/components/Recruitments/ReleaseResultsModal";
import recruitmentsFixtures from "fixtures/recruitmentsFixtures";
import { resultsPreviewFixtures } from "fixtures/applicantResultFixtures";

const RELEASED_URL = "/api/admin/recruitments/resultsReleased";

/** Handlers for one story: the preview it shows, and a PUT that succeeds. */
const handlers = (preview) => [
  http.get("/api/admin/recruitments/:id/results/preview", () =>
    HttpResponse.json(preview),
  ),
  http.put(RELEASED_URL, () => HttpResponse.json({})),
];

export default {
  title: "components/Recruitments/ReleaseResultsModal",
  component: ReleaseResultsModal,
  args: {
    recruitment: recruitmentsFixtures.publishedTa,
    show: true,
    onHide: fn(),
  },
};

const Template = (args) => <ReleaseResultsModal {...args} />;

/**
 * Issue #609: step 10 of a TA recruitment whose hiring decisions are released. The counts, an
 * offered applicant's card and a not-offered applicant's card before and after, and the notice on
 * the instructors' page that releasing takes down.
 */
export const Release = Template.bind({});
Release.parameters = {
  msw: { handlers: handlers(resultsPreviewFixtures.taToRelease) },
};

/** Once released, the same step offers Hide Recruitment Outcomes, in red. */
export const Hide = Template.bind({});
Hide.args = { recruitment: recruitmentsFixtures.resultsReleasedTa };
Hide.parameters = {
  msw: { handlers: handlers(resultsPreviewFixtures.taReleased) },
};

/**
 * A ULA recruitment with soft offers released: the offered applicants already see their soft
 * offer, so only the No offer card is shown, and the notice has already come down.
 */
export const UlaRelease = Template.bind({});
UlaRelease.args = { recruitment: recruitmentsFixtures.releasedUla };
UlaRelease.parameters = {
  msw: { handlers: handlers(resultsPreviewFixtures.ulaToRelease) },
};

/** A ULA recruitment whose soft offers are not released yet: the button is greyed out. */
export const UlaBeforeSoftOffers = Template.bind({});
UlaBeforeSoftOffers.args = { recruitment: recruitmentsFixtures.publishedUla };
UlaBeforeSoftOffers.parameters = {
  msw: {
    handlers: handlers({
      ...resultsPreviewFixtures.ulaToRelease,
      blockedReason:
        "Release soft offers before releasing results to applicants.",
    }),
  },
};

/** Nobody was offered a position and no notice text is saved: only the No offer card. */
export const NoneOffered = Template.bind({});
NoneOffered.parameters = {
  msw: { handlers: handlers(resultsPreviewFixtures.noneOffered) },
};

/** The backend refuses (here: hiring decisions were taken back meanwhile). */
export const Refused = Template.bind({});
Refused.parameters = {
  msw: {
    handlers: [
      http.put(RELEASED_URL, () =>
        HttpResponse.json(
          {
            message:
              "Release hiring decisions (step 9) before releasing results to applicants.",
          },
          { status: 400 },
        ),
      ),
      ...handlers(resultsPreviewFixtures.taToRelease),
    ],
  },
};
