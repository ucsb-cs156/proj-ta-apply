import { useState } from "react";
import { Alert, Button, Col, Modal, Row } from "react-bootstrap";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { toast } from "react-toastify";
import type { Application } from "main/components/Applications/ApplicationTable";
import type { Recruitment } from "main/components/Recruitments/RecruitmentTable";
import StudentRecruitmentCards from "main/components/Student/StudentRecruitmentCards";
import NamedModal from "main/components/Common/NamedModal";
import { apiErrorMessage } from "main/utils/apiError";
import { yyyyqToQyy } from "main/utils/quarterUtilities";
import { MORE_ABOUT_TEXT } from "main/utils/recruitmentActions";
import {
  AFTER_RELEASE_NOTE,
  HIDE_OUTCOMES_CANCEL,
  HIDE_OUTCOMES_LABEL,
  HIDE_OUTCOMES_TITLE,
  OUTCOMES_HIDDEN_TOAST,
  RELEASE_RESULTS_CANCEL,
  RELEASE_RESULTS_LABEL,
  RELEASE_RESULTS_TITLE,
  RESULTS_HELP,
  RESULTS_PREVIEW_KEY,
  RESULTS_RELEASED_TOAST,
  RESULTS_RELEASED_URL,
  ULA_OFFERED_NOTE,
  countsSentence,
  noticeSentence,
  releaseExplanation,
  resultsPreviewUrl,
  resultsReleased,
  resultsUnmetPrerequisite,
  type ResultExample,
  type ResultsPreview,
} from "main/utils/applicantResults";
import {
  HOME_PAGE_QUERY_KEYS,
  STEPS_QUERY_KEY,
} from "main/utils/recruitmentSteps";
import { useBackend, useBackendMutation } from "main/utils/useBackend";

type ReleaseResultsModalProps = {
  recruitment: Recruitment;
  show: boolean;
  onHide: () => void;
  testIdPrefix?: string;
};

/**
 * Release Results to Applicants, step 10 of the card's diagram (issue #609), and, once released,
 * Hide Recruitment Outcomes. Either way it says what the button does, how many applicants see each
 * outcome, and shows, with a real applicant of each kind, their card before and after; then the
 * notice on the instructors' assignments page that releasing takes down (or hiding brings back).
 * A prerequisite still to meet, or the backend's refusal, shows in red and the button is greyed
 * out. Success toasts, re-reads the recruitments, the steps and the home page sections, and closes.
 */
export default function ReleaseResultsModal({
  recruitment,
  show,
  onHide,
  // Stryker disable next-line StringLiteral : every caller passes its own prefix
  testIdPrefix = "ReleaseResultsModal",
}: ReleaseResultsModalProps): React.JSX.Element {
  const id = (suffix: string) => `${testIdPrefix}-${suffix}`;
  const released = resultsReleased(recruitment);
  // What is known without asking: hiding is never refused.
  const blocked = released ? null : resultsUnmetPrerequisite(recruitment);
  const [refusal, setRefusal] = useState<string | null>(null);
  const hide = () => {
    setRefusal(null);
    onHide();
  };

  const { data: preview } = useBackend<ResultsPreview | null>(
    [RESULTS_PREVIEW_KEY, recruitment.id],
    // Stryker disable next-line StringLiteral : axios sends a GET whatever the method says
    { method: "GET", url: resultsPreviewUrl(recruitment.id) },
    null,
  );

  const mutation = useBackendMutation<void, Recruitment>(
    () => ({
      url: RESULTS_RELEASED_URL,
      method: "PUT",
      params: { id: recruitment.id, released: !released },
    }),
    {
      onSuccess: () => {
        hide();
        toast(released ? OUTCOMES_HIDDEN_TOAST : RESULTS_RELEASED_TOAST);
      },
      onError: (error) => setRefusal(apiErrorMessage(error)),
    },
    [
      "/api/admin/recruitments/all",
      STEPS_QUERY_KEY,
      RESULTS_PREVIEW_KEY,
      ...HOME_PAGE_QUERY_KEYS,
    ],
  );

  /** The applicant's card as they see it, with or without the outcome. */
  const card = (example: ResultExample, withResult: boolean, when: string) => (
    <StudentRecruitmentCards
      recruitments={[recruitment]}
      applications={[
        {
          id: example.result.applicationId,
          recruitmentId: recruitment.id,
          status: "PENDING",
        } as Application,
      ]}
      results={withResult ? [example.result] : undefined}
      preview
      testIdPrefix={id(
        `${example.result.offered ? "offered" : "not-offered"}-${when}`,
      )}
    />
  );

  /** One applicant's card before and after: the outcome appears on release, goes on hiding. */
  const beforeAndAfter = (example: ResultExample) => (
    <Row className="g-3">
      <Col lg={6}>
        <div className="fw-semibold mb-1">Before</div>
        {card(example, released, "before")}
      </Col>
      <Col lg={6}>
        <div className="fw-semibold mb-1">After</div>
        {card(example, !released, "after")}
      </Col>
    </Row>
  );

  const exampleHeading = (kind: string, example: ResultExample) => (
    <h3 className="h6 mt-3" data-testid={id(`${kind}-heading`)}>
      {kind === "offered"
        ? "An applicant offered a position"
        : "An applicant not offered a position"}
      : {example.name} ({example.email})
    </h3>
  );

  const notice = preview?.instructorNotice ?? null;

  return (
    <NamedModal
      show={show}
      onHide={hide}
      size="xl"
      scrollable
      data-testid={id("modal")}
    >
      <Modal.Header closeButton>
        <NamedModal.Title>
          {released ? HIDE_OUTCOMES_TITLE : RELEASE_RESULTS_TITLE}:{" "}
          {yyyyqToQyy(recruitment.quarter)} {recruitment.type}
        </NamedModal.Title>
      </Modal.Header>
      <Modal.Body>
        <p data-testid={id("explanation")}>
          {releaseExplanation(released, recruitment.type)}{" "}
          <a
            href={RESULTS_HELP}
            target="_blank"
            rel="noreferrer"
            data-testid={id("help")}
          >
            {MORE_ABOUT_TEXT}
          </a>
        </p>
        <p data-testid={id("after-release")}>{AFTER_RELEASE_NOTE}</p>
        {!preview ? (
          <p className="text-muted" data-testid={id("loading")}>
            Loading what applicants will see…
          </p>
        ) : (
          <>
            <p className="fw-semibold" data-testid={id("counts")}>
              {countsSentence(preview, released)}
            </p>
            {preview.offered !== null &&
              (recruitment.type === "ULA" ? (
                <p data-testid={id("ula-offered")}>{ULA_OFFERED_NOTE}</p>
              ) : (
                <div data-testid={id("offered")}>
                  {exampleHeading("offered", preview.offered)}
                  {beforeAndAfter(preview.offered)}
                </div>
              ))}
            {preview.notOffered !== null && (
              <div data-testid={id("not-offered")}>
                {exampleHeading("not-offered", preview.notOffered)}
                {beforeAndAfter(preview.notOffered)}
              </div>
            )}
            {notice !== null && notice.trim() !== "" && (
              <div className="mt-3" data-testid={id("notice")}>
                <p data-testid={id("notice-sentence")}>
                  {noticeSentence(released)}
                </p>
                <Alert
                  variant="warning"
                  className="mb-0"
                  data-testid={id("notice-text")}
                >
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {notice}
                  </ReactMarkdown>
                </Alert>
              </div>
            )}
          </>
        )}
        {(blocked ?? refusal) !== null && (
          <Alert
            variant="danger"
            className="mb-0 mt-3"
            data-testid={id("refusal")}
          >
            {blocked ?? refusal}
          </Alert>
        )}
      </Modal.Body>
      <Modal.Footer>
        <Button
          variant={released ? "danger" : "primary"}
          disabled={mutation.isPending || blocked !== null}
          onClick={() => {
            setRefusal(null);
            mutation.mutate();
          }}
          data-testid={id("confirm")}
        >
          {released ? HIDE_OUTCOMES_LABEL : RELEASE_RESULTS_LABEL}
        </Button>
        <Button variant="secondary" onClick={hide} data-testid={id("cancel")}>
          {released ? HIDE_OUTCOMES_CANCEL : RELEASE_RESULTS_CANCEL}
        </Button>
      </Modal.Footer>
    </NamedModal>
  );
}
