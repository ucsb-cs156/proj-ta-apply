import PositionDetails from "main/components/Student/PositionDetails";
import {
  NO_OFFER,
  NO_OFFER_SENTENCE,
  OFFERED_INTRO,
  OUTCOME_HEADING,
  type ApplicantResult,
} from "main/utils/applicantResults";

type ResultSectionProps = {
  result: ApplicantResult;
  testIdPrefix?: string;
};

/**
 * The Outcome section of a student's recruitment card once the results are released (issue #609):
 * the position they were offered (the lecture, its instructor and times, and its sections), or "No
 * offer".
 */
export default function ResultSection({
  result,
  // Stryker disable next-line StringLiteral : every caller passes its own prefix
  testIdPrefix = "ResultSection",
}: ResultSectionProps): React.JSX.Element {
  const id = (suffix: string) => `${testIdPrefix}-${suffix}`;
  return (
    <section className="mt-3 pt-3 border-top" data-testid={testIdPrefix}>
      <h3 className="h6" data-testid={id("title")}>
        {OUTCOME_HEADING}
      </h3>
      {result.offered && result.position !== null ? (
        <>
          <p data-testid={id("intro")}>{OFFERED_INTRO}</p>
          <PositionDetails
            course={result.position}
            sections={result.sections}
            testIdPrefix={testIdPrefix}
          />
        </>
      ) : (
        <>
          <p className="fw-bold mb-1" data-testid={id("no-offer")}>
            {NO_OFFER}
          </p>
          <p className="mb-0" data-testid={id("no-offer-sentence")}>
            {NO_OFFER_SENTENCE}
          </p>
        </>
      )}
    </section>
  );
}
