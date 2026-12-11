import BasicLayout from "main/layouts/BasicLayout/BasicLayout";
import NameListCard from "main/components/AppSettings/NameListCard";
import NoticeEditorCard from "main/components/Notices/NoticeEditorCard";
import SoftOfferNoticeEditorCard from "main/components/Notices/SoftOfferNoticeEditorCard";
import InstructorReleaseNoticeEditorCard from "main/components/Notices/InstructorReleaseNoticeEditorCard";
import LegacyApplicationsUploadCard from "main/components/Applications/LegacyApplicationsUploadCard";

/** The admin-maintained lists behind the ULA application form: /admin/settings/ula */
export default function UlaAppSettingsPage(): React.JSX.Element {
  return (
    <BasicLayout>
      <div className="pt-2">
        <h1>ULA App Settings</h1>
        <p>
          The lists a ULA applicant chooses from. Changes take effect
          immediately; they do not alter applications already submitted.
        </p>
        <NameListCard
          title="Majors List for ULAs"
          itemLabel="major"
          listKey="ula-majors"
          testIdPrefix="UlaAppSettingsPage-majors"
        />
        <NameListCard
          title="Topics List for ULAs"
          itemLabel="topic"
          listKey="ula-topics"
          testIdPrefix="UlaAppSettingsPage-topics"
        />
        <NameListCard
          title="Interests List for ULAs"
          itemLabel="interest"
          listKey="ula-interests"
          testIdPrefix="UlaAppSettingsPage-interests"
        />
        <NoticeEditorCard
          type="ULA"
          testIdPrefix="UlaAppSettingsPage-notices"
        />
        {/* Issue #484: the text of a soft offer, ULA only. */}
        <SoftOfferNoticeEditorCard testIdPrefix="UlaAppSettingsPage-softOfferNotices" />
        {/* Issue #579: the notice instructors read on the assignments page after release. */}
        <InstructorReleaseNoticeEditorCard
          type="ULA"
          testIdPrefix="UlaAppSettingsPage-instructorReleaseNotices"
        />
        <LegacyApplicationsUploadCard
          type="ULA"
          testIdPrefix="UlaAppSettingsPage-legacy"
        />
      </div>
    </BasicLayout>
  );
}
