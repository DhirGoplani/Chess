import { useEffect, useRef } from "react";

export default function Modal({
  isOpen,
  onClose,
  titleId,
  ariaLabel,
  lightDismiss = true,
  maxWidthClass = "max-w-md",
  children,
}) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = "";
      onClose?.();
    };

    const handleCancel = (e) => {
      if (!lightDismiss) {
        e.preventDefault();
        return;
      }
    };

    dialog.addEventListener("close", handleClose);
    dialog.addEventListener("cancel", handleCancel);

    // Fallback for browsers without native closedby="any" support (e.g. Safari)
    let cleanupFallback = null;
    if (lightDismiss && !("closedBy" in HTMLDialogElement.prototype)) {
      let pressedOutside = false;
      const isOutside = (e) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      const onPointerDown = (e) => {
        pressedOutside = isOutside(e);
      };
      const onPointerUp = (e) => {
        if (pressedOutside && isOutside(e)) {
          dialog.close();
        }
        pressedOutside = false;
      };
      dialog.addEventListener("pointerdown", onPointerDown);
      dialog.addEventListener("pointerup", onPointerUp);
      cleanupFallback = () => {
        dialog.removeEventListener("pointerdown", onPointerDown);
        dialog.removeEventListener("pointerup", onPointerUp);
      };
    }

    return () => {
      dialog.removeEventListener("close", handleClose);
      dialog.removeEventListener("cancel", handleCancel);
      cleanupFallback?.();
    };
  }, [lightDismiss, onClose]);

  if (!isOpen) return null;

  return (
    <dialog
      ref={dialogRef}
      closedby={lightDismiss ? "any" : "closerequest"}
      aria-labelledby={titleId}
      aria-label={!titleId ? ariaLabel : undefined}
      className={`w-[calc(100vw-1.5rem)] ${maxWidthClass} rounded-2xl cm-glass-modal text-[#F3EBDD] overflow-hidden`}
    >
      {children}
    </dialog>
  );
}
