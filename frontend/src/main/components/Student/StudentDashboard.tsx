import { useState } from "react";
import { toast } from "react-toastify";
import type { Application } from "main/components/Applications/ApplicationTable";
import type { StudentRecruitment } from "main/components/Recruitments/RecruitmentTable";
import CancelApplicationModals from "main/components/Student/CancelApplicationModals";
import PastRecruitmentsTable from "main/components/Student/PastRecruitmentsTable";
import StudentRecruitmentCards from "main/components/Student/StudentRecruitmentCards";
import UpcomingRecruitmentsTable from "main/components/Student/UpcomingRecruitmentsTable";
import { useBackendMutation } from "main/utils/useBackend";
import { useCreateFromCancelled } from "main/utils/useCreateFromCancelled";
import { yyyyqToQyy } from "main/utils/quarterUtilities";
import { todayIso } from "main/utils/applicationAccess";
import { classifyRecruitments } from "main/utils/studentRecruitments";
import type { DraftApplication } from "main/utils/draftApplications";
import type { ApplicantResult } from "main/utils/applicantResults";
import {
  RESPONSE_RECORDED_TOAST,
  SOFT_OFFERS_MINE_URL,
  SOFT_OFFERS_RESPOND_URL,
  type SoftOffer,
  type SoftOfferDecision,
} from "main/utils/softOffers";

type StudentDashboardProps = {
  /** Every recruitment, past or present. */
  recruitments: StudentRecruitment[];
  /** The student's own applications. */
  applications: Application[];
  /** The student's drafts: applications started and not yet submitted (issue #270). */
  drafts?: DraftApplication[];
  /** The student's open soft offers (issue #486). */
  softOffers?: SoftOffer[];
  /** The student's released results (issue #609). */
  results?: ApplicantResult[];
  testIdPrefix?: string;
};

type PendingCancel = {
  application: Application;
  recruitment: StudentRecruitment;
};

/**
 * The Student section of the home page (issue #107): upcoming recruitments, the current and
 * recent ones as cards with the actions that fit, and the past ones the student applied to. A
 * recruitment the admin has hidden (issue #496) is in none of them, on an admin's own page too
 * (issue #582).
 */
export default function StudentDashboard({
  recruitments,
  applications,
  // Stryker disable next-line all : don't test default value of empty list
  drafts = [],
  // Stryker disable next-line all : don't test default value of empty list
  softOffers = [],
  // Stryker disable next-line all : don't test default value of empty list
  results = [],
  testIdPrefix = "StudentDashboard",
}: StudentDashboardProps): React.JSX.Element {
  const { upcoming, current, past } = classifyRecruitments(
    recruitments,
    applications,
    todayIso(),
  );
  const applicationList = Array.isArray(applications) ? applications : [];

  const [pendingCancel, setPendingCancel] = useState<PendingCancel | null>(
    null,
  );

  const cancelMutation = useBackendMutation<
    { id: number; reason: string },
    Application
  >(
    ({ id, reason }) => ({
      url: "/api/applications/cancel",
      method: "PUT",
      params: { id, reason },
    }),
    {
      onSuccess: () => {
        setPendingCancel(null);
        toast("Your application has been cancelled.");
      },
    },
    ["/api/applications/mine", "/api/applications"],
  );

  // Create a new application: the cancelled one becomes a draft, which opens (issue #420).
  const restartMutation = useCreateFromCancelled();

  // Issue #486: answering a soft offer; the offers are re-read so the card turns read-only.
  const respondMutation = useBackendMutation<
    { applicationId: number; decision: SoftOfferDecision; comments: string },
    unknown
  >(
    ({ applicationId, decision, comments }) => ({
      url: SOFT_OFFERS_RESPOND_URL,
      method: "POST",
      params: { applicationId, decision },
      data: { comments },
    }),
    { onSuccess: () => toast(RESPONSE_RECORDED_TOAST) },
    [SOFT_OFFERS_MINE_URL],
  );

  const id = (suffix: string) => `${testIdPrefix}-${suffix}`;

  return (
    <div data-testid={testIdPrefix}>
      {upcoming.length > 0 && (
        <>
          <h3 className="h5 mt-3">Upcoming Recruitments</h3>
          <UpcomingRecruitmentsTable
            recruitments={upcoming}
            testIdPrefix={id("upcoming")}
          />
        </>
      )}

      <h3 className="h5 mt-3">Current and Recent Recruitments</h3>
      {current.length === 0 ? (
        <p data-testid={id("none-open")}>
          Applications are not currently being accepted.
        </p>
      ) : (
        <StudentRecruitmentCards
          recruitments={current}
          applications={applicationList}
          drafts={drafts}
          onCancelRequested={(application, recruitment) =>
            setPendingCancel({ application, recruitment })
          }
          onRestartRequested={(application) =>
            restartMutation.mutate(application.id)
          }
          restarting={restartMutation.isPending}
          softOffers={softOffers}
          onRespondToOffer={(offer, decision, comments) =>
            respondMutation.mutate({
              applicationId: offer.applicationId,
              decision,
              comments,
            })
          }
          responding={respondMutation.isPending}
          results={results}
          testIdPrefix={id("current")}
        />
      )}

      {past.length > 0 && (
        <>
          <h3 className="h5 mt-3">Past Recruitments</h3>
          <PastRecruitmentsTable
            recruitments={past}
            applications={applicationList}
            testIdPrefix={id("past")}
          />
        </>
      )}

      {/* Keyed by application, so each request starts at step one with a blank reason. */}
      {pendingCancel && (
        <CancelApplicationModals
          key={pendingCancel.application.id}
          show
          recruitmentName={`${pendingCancel.recruitment.type} positions, ${yyyyqToQyy(pendingCancel.recruitment.quarter)}`}
          onConfirm={(reason) =>
            cancelMutation.mutate({ id: pendingCancel.application.id, reason })
          }
          onClose={() => setPendingCancel(null)}
          testIdPrefix={id("cancel")}
        />
      )}
    </div>
  );
}
