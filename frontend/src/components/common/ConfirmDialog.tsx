import { useEffect, useRef, useState } from "react";

import Button from "../ui/Button";

interface ConfirmDialogProps {
  open: boolean;
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: "default" | "danger";
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

function ConfirmDialog({
  open,
  title = "Confirm action",
  message,
  confirmText = "Confirm",
  cancelText = "Cancel",
  variant = "default",
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const submittingRef = useRef(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const isDanger = variant === "danger";

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) return;

    if (open && !dialog.open) {
      setError("");
      dialog.showModal();
    }

    if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  function handleCancel() {
    if (!submittingRef.current) {
      onCancel();
    }
  }

  async function handleConfirm() {
    if (submittingRef.current) return;

    submittingRef.current = true;
    setLoading(true);
    setError("");

    try {
      await onConfirm();
    } catch {
      setError(
        "Unable to complete this action. Please try again."
      );
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-label={title}
      aria-busy={loading}
      onCancel={(event) => {
        event.preventDefault();
        handleCancel();
      }}
      className="
        fixed inset-0 m-auto w-[calc(100%-32px)]
        max-w-md rounded-panel border-0
        bg-white p-0 text-heading shadow-panel
        backdrop:bg-black/50
        backdrop:backdrop-blur-sm
      "
    >
      <div className="p-6 sm:p-8">
        <div
          className={`
            mb-5 flex h-14 w-14 items-center
            justify-center rounded-2xl
            ${
              isDanger
                ? "bg-red-50 text-red-600"
                : "bg-brand-50 text-brand-500"
            }
          `}
        >
          <WarningIcon />
        </div>

        <h2 className="m-0 text-xl font-bold text-heading">
          {title}
        </h2>

        <p className="mb-0 mt-3 text-sm leading-relaxed text-muted">
          {message}
        </p>

        {error && (
          <div
            role="alert"
            className="
              mt-4 rounded-input bg-red-50
              p-3 text-sm text-red-700
            "
          >
            {error}
          </div>
        )}

        <div className="mt-7 grid grid-cols-2 gap-3">
          <Button
            type="button"
            variant="outline"
            fullWidth
            autoFocus
            disabled={loading}
            onClick={handleCancel}
          >
            {cancelText}
          </Button>

          <Button
            type="button"
            variant={isDanger ? "danger" : "primary"}
            fullWidth
            loading={loading}
            loadingText="Processing..."
            disabled={loading}
            onClick={handleConfirm}
          >
            {confirmText}
          </Button>
        </div>
      </div>
    </dialog>
  );
}

function WarningIcon() {
  return (
    <svg
      className="h-7 w-7"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v4" />
      <path d="M12 16h.01" />
    </svg>
  );
}

export default ConfirmDialog;
export { ConfirmDialog };
export type { ConfirmDialogProps };