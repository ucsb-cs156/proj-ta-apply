import { createContext, useContext, useId } from "react";
import { Modal } from "react-bootstrap";
import type { ModalProps, ModalTitleProps } from "react-bootstrap";

const TitleIdContext = createContext<string | undefined>(undefined);

/**
 * A react-bootstrap Modal that is named by its NamedModal.Title. A bare Modal renders
 * role="dialog" with no name, so a screen reader announces "dialog" and nothing more (axe rule
 * aria-dialog-name). Use this in place of Modal, and NamedModal.Title in place of Modal.Title;
 * Modal.Header, Modal.Body and Modal.Footer are unchanged.
 */
export default function NamedModal({
  children,
  ...props
}: ModalProps): React.JSX.Element {
  const titleId = useId();
  return (
    <TitleIdContext.Provider value={titleId}>
      <Modal aria-labelledby={titleId} {...props}>
        {children}
      </Modal>
    </TitleIdContext.Provider>
  );
}

/** The title of the enclosing NamedModal, which is the name of its dialog. */
function NamedModalTitle(props: ModalTitleProps): React.JSX.Element {
  const titleId = useContext(TitleIdContext);
  return <Modal.Title id={titleId} {...props} />;
}

/** A title that looks like the plain text of a header, for dialogs that had no heading style. */
function NamedModalPlainTitle(props: ModalTitleProps): React.JSX.Element {
  return <NamedModalTitle as="div" className="fs-6 fw-normal" {...props} />;
}

NamedModal.Title = NamedModalTitle;
NamedModal.PlainTitle = NamedModalPlainTitle;
