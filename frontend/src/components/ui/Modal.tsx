import { useEffect, useId, useRef } from "react";
import type { ReactNode, SyntheticEvent } from "react";
import "./Modal.css";

export type ModalSize = "default" | "lg" | "xl";

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: ModalSize;
  className?: string;
  closeOnBackdropClick?: boolean;
  closeOnEscape?: boolean;
  closeLabel?: string;
}

function isOutsideDialog(
  dialog: HTMLDialogElement,
  event: PointerEvent,
): boolean {
  const rect = dialog.getBoundingClientRect();
  return (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  );
}

export function Modal({
  isOpen,
  onClose,
  title,
  children,
  footer,
  size = "default",
  className,
  closeOnBackdropClick = true,
  closeOnEscape = true,
  closeLabel = "Fermer",
}: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const isOpenRef = useRef(isOpen);
  const titleId = useId();

  useEffect(() => {
    isOpenRef.current = isOpen;
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }

    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !closeOnBackdropClick) {
      return;
    }
    if (
      typeof HTMLDialogElement === "undefined" ||
      "closedBy" in HTMLDialogElement.prototype
    ) {
      return;
    }

    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }

    let pointerDownOutside = false;

    const handlePointerDown = (event: PointerEvent) => {
      pointerDownOutside =
        event.target === dialog && isOutsideDialog(dialog, event);
    };

    const handlePointerUp = (event: PointerEvent) => {
      if (
        pointerDownOutside &&
        event.target === dialog &&
        isOutsideDialog(dialog, event)
      ) {
        onClose();
      }
      pointerDownOutside = false;
    };

    dialog.addEventListener("pointerdown", handlePointerDown);
    dialog.addEventListener("pointerup", handlePointerUp);

    return () => {
      dialog.removeEventListener("pointerdown", handlePointerDown);
      dialog.removeEventListener("pointerup", handlePointerUp);
    };
  }, [isOpen, closeOnBackdropClick, onClose]);

  const handleDialogCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    if (event.target !== dialogRef.current) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (closeOnEscape) {
      onClose();
    }
  };

  const handleDialogClose = (event: SyntheticEvent<HTMLDialogElement>) => {
    if (event.target !== dialogRef.current) {
      return;
    }
    event.stopPropagation();
    if (isOpenRef.current) {
      onClose();
    }
  };

  const modalClasses = [
    "modal",
    size !== "default" ? `modal--${size}` : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <dialog
      ref={dialogRef}
      className={modalClasses}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onCancel={handleDialogCancel}
      onClose={handleDialogClose}
      {...({
        closedby: closeOnBackdropClick ? "any" : "closerequest",
      } as Record<string, string>)}
    >
      <div className="modal__header">
        <h2 id={titleId} className="modal__title">
          {title}
        </h2>
        <button
          type="button"
          className="modal__close"
          aria-label={closeLabel}
          onClick={onClose}
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </svg>
        </button>
      </div>
      <div className="modal__body">{children}</div>
      {footer ? <div className="modal__footer">{footer}</div> : null}
    </dialog>
  );
}
