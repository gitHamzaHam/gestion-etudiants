import { useEffect, useId, useRef } from "react";
import type { ReactNode } from "react";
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
        dialog.close();
      }
      pointerDownOutside = false;
    };

    dialog.addEventListener("pointerdown", handlePointerDown);
    dialog.addEventListener("pointerup", handlePointerUp);

    return () => {
      dialog.removeEventListener("pointerdown", handlePointerDown);
      dialog.removeEventListener("pointerup", handlePointerUp);
    };
  }, [isOpen, closeOnBackdropClick]);

  const handleDialogClose = () => {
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
      aria-labelledby={titleId}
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
          onClick={onClose}
        >
          {closeLabel}
        </button>
      </div>
      <div className="modal__body">{children}</div>
      {footer ? <div className="modal__footer">{footer}</div> : null}
    </dialog>
  );
}
