import type { ApiError } from "../../types/problemDetail";
import { ErrorBanner } from "./ErrorBanner";
import { Modal } from "./Modal";
import "./ConfirmDialog.css";

export interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  warning?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  isSubmitting?: boolean;
  error?: ApiError | null;
}

export function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  warning,
  confirmLabel = "Supprimer",
  cancelLabel = "Annuler",
  isSubmitting = false,
  error = null,
}: ConfirmDialogProps) {
  const handleClose = () => {
    if (!isSubmitting) {
      onClose();
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={title}
      closeOnBackdropClick={!isSubmitting}
      footer={
        <>
          <button
            type="button"
            className="confirm-dialog__btn confirm-dialog__btn--cancel"
            onClick={handleClose}
            disabled={isSubmitting}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className="confirm-dialog__btn confirm-dialog__btn--danger"
            onClick={onConfirm}
            disabled={isSubmitting}
          >
            {isSubmitting ? "Suppression…" : confirmLabel}
          </button>
        </>
      }
    >
      <div className="confirm-dialog__content">
        {error !== null ? <ErrorBanner error={error} /> : null}
        <p className="confirm-dialog__message">{message}</p>
        {warning ? (
          <p className="confirm-dialog__warning" role="note">
            {warning}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
