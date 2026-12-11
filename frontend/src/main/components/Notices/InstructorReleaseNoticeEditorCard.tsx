import { Card } from "react-bootstrap";
import { toast } from "react-toastify";
import { useBackend, useBackendMutation } from "main/utils/useBackend";
import {
  INSTRUCTOR_RELEASE_NOTICES_HELP_PATH,
  INSTRUCTOR_RELEASE_NOTICES_HISTORY_URL,
  INSTRUCTOR_RELEASE_NOTICES_SAVE_URL,
  instructorReleaseNoticesTitle,
  type InstructorReleaseNoticeVersion,
} from "main/utils/instructorReleaseNotices";
import MarkdownVersionEditor from "main/components/Notices/MarkdownVersionEditor";

type InstructorReleaseNoticeEditorCardProps = {
  type: "TA" | "ULA";
  testIdPrefix?: string;
};

/** The text is plain Markdown: none of the notices' ${field}s are filled in on the page. */
const asWritten = (text: string): string => text;

/**
 * The admin's editor for the "Notices for releasing TA/ULA Assignments to Instructors" text of
 * one recruitment type (issue #579): what the read-only assignments page shows at its top while
 * the hiring decisions are released to instructors but the students have not yet been told. Saving
 * never overwrites: every save appends a new version, and the history is listed under the editor.
 */
export default function InstructorReleaseNoticeEditorCard({
  type,
  testIdPrefix = "InstructorReleaseNoticeEditorCard",
}: InstructorReleaseNoticeEditorCardProps): React.JSX.Element {
  const title = instructorReleaseNoticesTitle(type);
  const historyKey = [INSTRUCTOR_RELEASE_NOTICES_HISTORY_URL, type];

  const { data: history } = useBackend<InstructorReleaseNoticeVersion[]>(
    historyKey,
    {
      // Stryker disable next-line StringLiteral : axios sends a GET whatever the method says
      method: "GET",
      url: INSTRUCTOR_RELEASE_NOTICES_HISTORY_URL,
      params: { type },
    },
    // Stryker disable next-line all : don't test default value of empty list
    [],
  );
  // Stryker disable next-line all : don't test default value of empty list
  const versions = Array.isArray(history) ? history : [];

  const saveMutation = useBackendMutation<
    string,
    InstructorReleaseNoticeVersion
  >(
    (content) => ({
      url: INSTRUCTOR_RELEASE_NOTICES_SAVE_URL,
      method: "POST",
      params: { type },
      data: { content },
    }),
    {
      onSuccess: (saved) => {
        toast(
          `Saved version ${saved.id} of the ${type} instructor release notices`,
        );
      },
    },
    // Invalidated by the first element only: the key's type part is a detail of this card.
    [INSTRUCTOR_RELEASE_NOTICES_HISTORY_URL],
  );

  const id = (suffix: string) => `${testIdPrefix}-${suffix}`;
  const studentsTold =
    type === "ULA"
      ? "until soft offers are released to them"
      : "who are told outside this app, so the notice stays for as long as the assignments are published";

  return (
    <Card className="mb-4" data-testid={testIdPrefix}>
      <Card.Header as="h2" className="h5 mb-0">
        {title}
      </Card.Header>
      <Card.Body>
        <p className="text-muted small" data-testid={id("explanation")}>
          Shown at the top of a {type} recruitment&apos;s read-only assignments
          page (View Assignments) once its hiring decisions have been released
          to instructors, while the students have not yet been told&mdash;
          {studentsTold}. Written in{" "}
          <a
            href="/help/admins#markdown"
            target="_blank"
            rel="noreferrer"
            data-testid={id("markdown-link")}
          >
            Markdown
          </a>
          ; the preview on the right is what instructors see. Each save is kept
          as a new version.
        </p>
        <MarkdownVersionEditor
          testIdPrefix={testIdPrefix}
          label={title}
          versions={versions}
          textOf={(version) => version.content}
          onSave={(text, onSaved) =>
            saveMutation.mutate(text, { onSuccess: onSaved })
          }
          fill={asWritten}
          // Stryker disable next-line ArrayDeclaration : with no fields, any name in the list is as unknown as none
          knownFields={[]}
          fieldsHelpPath={INSTRUCTOR_RELEASE_NOTICES_HELP_PATH}
          noVersionMessage="No version saved yet: the assignments page shows no notice."
        />
      </Card.Body>
    </Card>
  );
}
