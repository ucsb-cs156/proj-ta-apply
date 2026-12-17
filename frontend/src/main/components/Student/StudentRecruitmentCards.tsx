import { Badge, Button, Card, OverlayTrigger, Tooltip } from "react-bootstrap";
import { Link } from "react-router";
import type { Application } from "main/components/Applications/ApplicationTable";
import type { StudentRecruitment } from "main/components/Recruitments/RecruitmentTable";
import { yyyyqToQyy } from "main/utils/quarterUtilities";
import { DATE_KEYS } from "main/utils/recruitmentSort";
import { applicationFor } from "main/utils/studentRecruitments";
import {
  DRAFT_WARNING,
  draftFor,
  type DraftApplication,
} from "main/utils/draftApplications";
import SoftOfferSection from "main/components/Student/SoftOfferSection";
import ResultSection from "main/components/Student/ResultSection";
import { resultFor, type ApplicantResult } from "main/utils/applicantResults";
import {
  offerFor,
  type SoftOffer,
  type SoftOfferDecision,
} from "main/utils/softOffers";

/**
 * The button for an applicant who cancelled while applications are still open (issues #318,
 * #420): it turns the cancelled application back into a draft holding its answers.
 */
export const RESTART_LABEL = "Create a new application";

/** On the greyed-out Apply button of a closed recruitment. */
export const NOT_OPEN_TOOLTIP = "Applications are not open yet";

type StudentRecruitmentCardsProps = {
  /** The open and recently closed recruitments, in the order to show them. */
  recruitments: StudentRecruitment[];
  /** The student's own applications, to tell which recruitments they applied to. */
  applications: Application[];
  /** The student's drafts: applications started and not yet submitted (issue #270). */
  drafts?: DraftApplication[];
  onCancelRequested?: (
    application: Application,
    recruitment: StudentRecruitment,
  ) => void;
  /** Create a new application from a cancelled one (issue #420). */
  onRestartRequested?: (application: Application) => void;
  /** While a Create a new application request is under way, so it is not sent twice. */
  restarting?: boolean;
  /** The student's open soft offers (issue #486), shown on the card of their recruitment. */
  softOffers?: SoftOffer[];
  onRespondToOffer?: (
    offer: SoftOffer,
    decision: SoftOfferDecision,
    comments: string,
  ) => void;
  /** While an answer to a soft offer is being sent. */
  responding?: boolean;
  /** The student's released results (issue #609), shown on the card of their recruitment. */
  results?: ApplicantResult[];
  /**
   * Issue #609: the card as the Release Results modal shows it to an admin, a picture of what the
   * applicant sees, without the buttons along the bottom.
   */
  preview?: boolean;
  testIdPrefix?: string;
};

/**
 * One card per current or recent recruitment, as a student sees it (issue #107): the same header
 * and dates as the admin's cards, a badge saying whether they have applied, and the buttons that
 * fit: Apply to be a TA (or ULA) or, for an application begun and not submitted, Continue editing
 * draft application with a warning that it is not yet complete (issue #270); View submitted
 * application or View/Comment; and Cancel my Application. After a cancellation, while applications
 * are open, Create a new application turns the newest cancelled application back into a draft
 * with its answers (issues #318, #420). Once the recruitment's results are released, the card
 * shows the outcome: the position offered, or "No offer" (issue #609); a ULA applicant offered a
 * position sees it in their soft offer instead.
 */
export default function StudentRecruitmentCards({
  recruitments,
  applications,
  // Stryker disable next-line all : don't test default value of empty list
  drafts = [],
  onCancelRequested = () => {},
  onRestartRequested = () => {},
  restarting = false,
  // Stryker disable next-line all : don't test default value of empty list
  softOffers = [],
  onRespondToOffer = () => {},
  responding = false,
  // Stryker disable next-line all : don't test default value of empty list
  results = [],
  preview = false,
  testIdPrefix = "StudentRecruitmentCards",
}: StudentRecruitmentCardsProps): React.JSX.Element {
  const list = Array.isArray(recruitments) ? recruitments : [];
  const applicationList = Array.isArray(applications) ? applications : [];
  // Stryker disable next-line all : don't test default value of empty list
  const draftList = Array.isArray(drafts) ? drafts : [];

  return (
    <div data-testid={testIdPrefix}>
      {list.map((recruitment) => {
        const id = (suffix: string) =>
          `${testIdPrefix}-card-${recruitment.id}-${suffix}`;
        const open = recruitment.applicationStatus === "OPEN";
        const application = applicationFor(applicationList, recruitment.id);
        const cancelled = application?.status === "CANCELLED";
        const draft = draftFor(draftList, recruitment.id);
        const offer = offerFor(softOffers, recruitment.id);
        // A cancelled application is told nothing more; an offered ULA's soft offer says it all.
        const result =
          application === undefined || cancelled
            ? undefined
            : resultFor(results, application.id);
        const showResult =
          result !== undefined && !(result.offered && offer !== undefined);
        // Nothing submitted, or only a cancelled application: the applicant may begin one while
        // applications are open (issue #318).
        const mayApply = application === undefined || cancelled;
        const applyLabel = `Apply to be a ${recruitment.type}`;
        const badge = cancelled
          ? { bg: "secondary", text: "Application cancelled" }
          : application
            ? { bg: "success", text: "Application on File" }
            : draft
              ? { bg: "warning", text: "Draft application, not submitted" }
              : { bg: "secondary", text: "No application submitted yet" };
        return (
          <Card
            key={recruitment.id}
            className="mb-3"
            style={{ maxWidth: "48rem" }}
            data-testid={id("card")}
          >
            <Card.Header className="d-flex align-items-center flex-wrap gap-3">
              <strong className="fs-5" data-testid={id("quarter")}>
                {yyyyqToQyy(recruitment.quarter)}
              </strong>
              <span data-testid={id("type")}>{recruitment.type}</span>
              <Badge
                bg={open ? "success" : "secondary"}
                data-testid={id("applicationStatus")}
              >
                {recruitment.applicationStatus}
              </Badge>
              <Badge
                bg={badge.bg}
                text={badge.bg === "warning" ? "dark" : undefined}
                className="ms-auto"
                data-testid={id("applied")}
              >
                {badge.text}
              </Badge>
            </Card.Header>
            <Card.Body>
              <dl className="row mb-0">
                {DATE_KEYS.map(({ key, label }) => (
                  <div className="col-sm-6 d-flex" key={key}>
                    <dt className="me-2">{label}:</dt>
                    <dd className="mb-1" data-testid={id(key)}>
                      {recruitment[key] ?? ""}
                    </dd>
                  </div>
                ))}
              </dl>
              {/* Issue #486: the soft offer, once released, for an applicant assigned to a lecture. */}
              {offer !== undefined && (
                <SoftOfferSection
                  offer={offer}
                  recruitment={recruitment}
                  onRespond={(decision, comments) =>
                    onRespondToOffer(offer, decision, comments)
                  }
                  responding={responding}
                  testIdPrefix={id("soft-offer")}
                />
              )}
              {showResult && (
                <ResultSection result={result} testIdPrefix={id("result")} />
              )}
            </Card.Body>
            {!preview && (
              <Card.Footer className="d-flex flex-wrap gap-2">
                {mayApply && open && draft !== undefined && (
                  <div>
                    <Link
                      className="btn btn-success"
                      to={`/apply/${recruitment.id}`}
                      data-testid={id("draft")}
                    >
                      Continue editing draft application
                    </Link>
                    <div
                      className="text-danger mt-2"
                      data-testid={id("draft-warning")}
                    >
                      {DRAFT_WARNING}
                    </div>
                  </div>
                )}
                {cancelled && open && draft === undefined && (
                  <Button
                    variant="success"
                    disabled={restarting}
                    onClick={() => onRestartRequested(application)}
                    data-testid={id("restart")}
                  >
                    {RESTART_LABEL}
                  </Button>
                )}
                {application === undefined &&
                  (open ? (
                    draft === undefined && (
                      <Link
                        className="btn btn-success"
                        to={`/apply/${recruitment.id}`}
                        data-testid={id("apply")}
                      >
                        {applyLabel}
                      </Link>
                    )
                  ) : (
                    <OverlayTrigger
                      placement="top"
                      overlay={
                        <Tooltip id={id("apply-tooltip")}>
                          {NOT_OPEN_TOOLTIP}
                        </Tooltip>
                      }
                    >
                      {/* A disabled button gets no mouse events, so the wrapper carries the tooltip. */}
                      <span
                        className="d-inline-block"
                        tabIndex={0}
                        data-testid={id("apply-wrapper")}
                      >
                        <Button
                          variant="secondary"
                          disabled
                          style={{ pointerEvents: "none" }}
                          data-testid={id("apply")}
                        >
                          {applyLabel}
                        </Button>
                      </span>
                    </OverlayTrigger>
                  ))}
                {application !== undefined && (
                  <Link
                    className={
                      cancelled
                        ? "btn btn-outline-secondary"
                        : "btn btn-success"
                    }
                    to={`/applications/${application.id}`}
                    data-testid={id("view")}
                  >
                    {cancelled
                      ? "View my Application"
                      : open
                        ? "View submitted application"
                        : "View/Comment on My Application"}
                  </Link>
                )}
                {application !== undefined && !cancelled && (
                  <Button
                    variant="danger"
                    className="ms-auto"
                    onClick={() => onCancelRequested(application, recruitment)}
                    data-testid={id("cancel")}
                  >
                    Cancel my Application
                  </Button>
                )}
              </Card.Footer>
            )}
          </Card>
        );
      })}
    </div>
  );
}
