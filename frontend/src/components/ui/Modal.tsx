import {
  useEffect,
  useId,
  useRef,
  type ReactNode,
  type MouseEvent,
} from "react";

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
  full: "max-w-none",
};

let scrollLockCount = 0;
let originalBodyOverflow = "";

function lockBodyScroll() {
  if (scrollLockCount === 0) {
    originalBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
  }

  scrollLockCount++;

  let released = false;

  return () => {
    if (released) return;

    released = true;
    scrollLockCount = Math.max(0, scrollLockCount - 1);

    if (scrollLockCount === 0) {
      document.body.style.overflow = originalBodyOverflow;
    }
  };
}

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
  const backdropPressed = useRef(false);

  const titleId = `${id}-title`;
  const descriptionId = `${id}-description`;

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog || !open) return;

    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    backdropPressed.current = false;

    if (!dialog.open) {
      dialog.showModal();
    }

    const unlockScroll = lockBodyScroll();

    const focusTarget = dialog.querySelector<HTMLElement>(
      "[data-autofocus]:not([disabled])"
    );

    (focusTarget ?? titleRef.current)?.focus({
      preventScroll: true,
    });

    return () => {
      backdropPressed.current = false;

      if (dialog.open) {
        dialog.close();
      }

      unlockScroll();

      if (previousFocus?.isConnected) {
        previousFocus.focus({
          preventScroll: true,
        });
      }
    };
  }, [open]);

  function requestClose() {
    if (!loading && open) {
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
      aria-labelledby={titleId}
      aria-describedby={
        description ? descriptionId : undefined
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
      onPointerCancel={() => {
        backdropPressed.current = false;
      }}
      onClick={handleBackdropClick}
      className={`fixed inset-0 m-auto
        max-h-[calc(100vh-1rem)]
        max-h-[calc(100dvh-1rem)]
        w-[calc(100%-1rem)]
        overflow-hidden border-0
        bg-transparent p-0 text-heading
        backdrop:bg-black/50
        sm:max-h-[calc(100dvh-2rem)]
        sm:w-[calc(100%-2rem)]
        ${sizeStyles[size] ?? sizeStyles.md}
      `}
    >
      <div
        className={`flex
          max-h-[calc(100vh-1rem)]
          max-h-[calc(100dvh-1rem)]
          w-full min-w-0 flex-col
          overflow-y-auto overscroll-contain
          rounded-xl bg-white shadow-panel
          sm:max-h-[calc(100dvh-2rem)]
          sm:rounded-panel
          ${className}
        `}
      >
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-neutral-200 px-4 py-4 sm:gap-4 sm:px-6 sm:py-5">
          <div className="flex min-w-0 flex-1 items-start gap-2.5 sm:gap-3">
            {icon != null && (
              <div
                aria-hidden="true"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 sm:h-11 sm:w-11"
              >
                {icon}
              </div>
            )}

            <div className="min-w-0 flex-1">
              <h2
                ref={titleRef}
                id={titleId}
                tabIndex={-1}
                className="m-0 break-words text-base font-semibold leading-snug text-heading focus:outline-none sm:text-lg"
              >
                {title}
              </h2>

              {description && (
                <p
                  id={descriptionId}
                  className="mb-0 mt-1.5 break-words text-xs leading-relaxed text-muted sm:text-sm"
                >
                  {description}
                </p>
              )}
            </div>
          </div>

          {showCloseButton && (
            <button
              type="button"
              aria-label="Close dialog"
              title="Close"
              disabled={loading}
              onClick={requestClose}
              className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent text-muted transition-colors enabled:hover:bg-neutral-100 enabled:hover:text-heading focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none"
            >
              <CloseIcon />
            </button>
          )}
        </header>

        <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-6">
          {children}
        </div>

        {footer != null && (
          <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2.5 border-t border-neutral-200 bg-neutral-50 px-4 py-3 sm:gap-3 sm:px-6 sm:py-4">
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
      className="h-5 w-5 shrink-0"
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