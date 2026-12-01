import { useEffect, useId, useRef } from "react";
import type { ReactNode, MouseEvent } from "react";

type ModalSize = "sm" | "md" | "lg" | "xl" | "2xl" | "full";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  icon?: ReactNode;
  size?: ModalSize;
  closeOnBackdrop?: boolean;
  closeOnEscape?: boolean;
  showCloseButton?: boolean;
  loading?: boolean;
  className?: string;
}

const sizeStyles: Record<ModalSize, string> = {
  sm: "max-w-sm",
  md: "max-w-lg",
  lg: "max-w-2xl",
  xl: "max-w-4xl",
  "2xl": "max-w-6xl",
  full: "max-w-[calc(100%-2rem)]",
};

function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  icon,
  size = "md",
  closeOnBackdrop = true,
  closeOnEscape = true,
  showCloseButton = true,
  loading = false,
  className = "",
}: ModalProps) {
  const id = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const backdropPressed = useRef(false);

  // Open the native dialog and restore focus when it closes.
  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog || !open) return;

    previousFocus.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    if (!dialog.open) {
      dialog.showModal();
    }

    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";

    const focusTarget = dialog.querySelector<HTMLElement>(
      "[data-autofocus]:not([disabled])"
    );

    (focusTarget ?? titleRef.current)?.focus({
      preventScroll: true,
    });

    return () => {
      if (dialog.open) {
        dialog.close();
      }

      document.body.style.overflow = previousOverflow;

      if (previousFocus.current?.isConnected) {
        previousFocus.current.focus({
          preventScroll: true,
        });
      }
    };
  }, [open]);

  function requestClose() {
    if (!loading) {
      onClose();
    }
  }

  function handleBackdropClick(
    event: MouseEvent<HTMLDialogElement>
  ) {
    const clickedBackdrop =
      event.target === event.currentTarget &&
      backdropPressed.current;

    backdropPressed.current = false;

    if (closeOnBackdrop && clickedBackdrop) {
      requestClose();
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-modal="true"
      aria-labelledby={`${id}-title`}
      aria-describedby={
        description ? `${id}-description` : undefined
      }
      aria-busy={loading}
      onCancel={(event) => {
        event.preventDefault();

        if (closeOnEscape) {
          requestClose();
        }
      }}
      onPointerDown={(event) => {
        backdropPressed.current =
          event.target === event.currentTarget;
      }}
      onClick={handleBackdropClick}
      className={`
        fixed inset-0 m-auto
        max-h-[calc(100dvh-2rem)]
        w-[calc(100%-2rem)]
        overflow-visible border-0
        bg-transparent p-0 text-heading
        backdrop:bg-black/50
        backdrop:backdrop-blur-sm
        ${sizeStyles[size]}
      `}
    >
      <div
        className={`
          flex max-h-[calc(100dvh-2rem)]
          min-w-0 flex-col overflow-hidden
          rounded-panel bg-white shadow-panel
          animate-slide-up
          motion-reduce:animate-none
          ${className}
        `}
      >
        {/* Modal header */}
        <header
          className="
            flex shrink-0 items-start
            justify-between gap-4
            border-0 border-b border-solid
            border-neutral-200
            px-5 py-5 sm:px-6
          "
        >
          <div className="flex min-w-0 flex-1 items-start gap-3">
            {icon && (
              <div
                aria-hidden="true"
                className="
                  flex h-11 w-11 shrink-0
                  items-center justify-center
                  rounded-xl bg-brand-50
                  text-brand-600
                "
              >
                {icon}
              </div>
            )}

            <div className="min-w-0 flex-1">
              <h2
                ref={titleRef}
                id={`${id}-title`}
                tabIndex={-1}
                className="
                  m-0 break-words text-lg
                  font-semibold tracking-tight
                  text-heading focus:outline-none
                "
              >
                {title}
              </h2>

              {description && (
                <p
                  id={`${id}-description`}
                  className="
                    mb-0 mt-1.5 break-words
                    text-sm leading-relaxed text-muted
                  "
                >
                  {description}
                </p>
              )}
            </div>
          </div>

          {showCloseButton && (
            <button
              type="button"
              aria-label="Close modal"
              title="Close modal"
              disabled={loading}
              onClick={requestClose}
              className="
                flex h-9 w-9 shrink-0
                cursor-pointer items-center
                justify-center rounded-lg
                border-0 bg-transparent
                text-neutral-500
                transition-colors
                hover:bg-neutral-100
                hover:text-heading
                disabled:cursor-not-allowed
                disabled:opacity-40
                motion-reduce:transition-none
              "
            >
              <CloseIcon />
            </button>
          )}
        </header>

        {/* Scrollable modal content */}
        <div
          className="
            min-h-0 flex-1 overflow-y-auto
            overscroll-contain px-5 py-6 sm:px-6
          "
        >
          {children}
        </div>

        {/* Optional footer actions */}
        {footer && (
          <footer
            className="
              flex shrink-0 flex-wrap
              items-center justify-end gap-3
              border-0 border-t border-solid
              border-neutral-200 bg-neutral-50
              px-5 py-4 sm:px-6
            "
          >
            {footer}
          </footer>
        )}
      </div>
    </dialog>
  );
}

function CloseIcon() {
  return (
    <svg
      className="h-5 w-5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m6 6 12 12M18 6 6 18" />
    </svg>
  );
}

export default Modal;
export { Modal };

export type {
  ModalProps,
  ModalSize,
};