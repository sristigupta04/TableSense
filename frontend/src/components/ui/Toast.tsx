import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

type ToastType = "success" | "error" | "warning" | "info";

interface ToastMessage {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
  duration?: number;
}

interface ToastProps {
  toast: ToastMessage;
  onDismiss: (id: string) => void;
}

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

type NewToast = Omit<ToastMessage, "id">;

const DEFAULT_DURATION = 5000;
const ERROR_DURATION = 7000;
const MAX_TOASTS = 5;

const toastStyles: Record<
  ToastType,
  { border: string; icon: string }
> = {
  success: {
    border: "border-l-green-500",
    icon: "bg-green-50 text-green-600",
  },

  error: {
    border: "border-l-red-500",
    icon: "bg-red-50 text-red-600",
  },

  warning: {
    border: "border-l-amber-500",
    icon: "bg-amber-50 text-amber-600",
  },

  info: {
    border: "border-l-blue-500",
    icon: "bg-blue-50 text-blue-600",
  },
};

let toastSequence = 0;

function createToastId(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }

  toastSequence++;

  return `toast-${Date.now()}-${toastSequence}`;
}

function normalizeDuration(duration?: number): number {
  if (
    typeof duration !== "number" ||
    !Number.isFinite(duration)
  ) {
    return DEFAULT_DURATION;
  }

  return Math.max(0, Math.min(duration, 2147483647));
}

function Toast({ toast, onDismiss }: ToastProps) {
  const {
    id,
    type,
    title,
    message,
  } = toast;

  const duration = normalizeDuration(toast.duration);

  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);

  const [pageHidden, setPageHidden] = useState(
    () =>
      typeof document !== "undefined" &&
      document.hidden
  );

  const remainingTime = useRef(duration);
  const dismissRef = useRef(onDismiss);

  const paused = hovered || focused || pageHidden;

  const styles = toastStyles[type] ?? toastStyles.info;

  useEffect(() => {
    dismissRef.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    remainingTime.current = duration;
  }, [id, duration]);

  useEffect(() => {
    function handleVisibilityChange() {
      setPageHidden(document.hidden);
    }

    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange
    );

    return () => {
      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange
      );
    };
  }, []);

  // Resume the remaining time instead of restarting the timer.
  useEffect(() => {
    if (duration <= 0 || paused) return;

    const startedAt = performance.now();

    const timer = window.setTimeout(() => {
      remainingTime.current = 0;
      dismissRef.current(id);
    }, remainingTime.current);

    return () => {
      window.clearTimeout(timer);

      const elapsed = performance.now() - startedAt;

      remainingTime.current = Math.max(
        0,
        remainingTime.current - elapsed
      );
    };
  }, [id, duration, paused]);

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (
          !event.relatedTarget ||
          !event.currentTarget.contains(event.relatedTarget)
        ) {
          setFocused(false);
        }
      }}
      className={`pointer-events-auto relative flex w-full min-w-0 items-start gap-2.5 rounded-xl border border-l-4 border-solid border-neutral-200 bg-white p-3 shadow-panel sm:gap-3 sm:p-4 ${styles.border}`}
    >
      <div
        aria-hidden="true"
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg sm:h-10 sm:w-10 ${styles.icon}`}
      >
        <ToastIcon type={type} />
      </div>

      <div
        role={type === "error" ? "alert" : "status"}
        aria-atomic="true"
        className="min-w-0 flex-1 py-0.5"
      >
        <p className="m-0 break-words text-sm font-semibold leading-snug text-heading">
          {title}
        </p>

        {message && (
          <p className="mb-0 mt-1.5 break-words text-xs leading-relaxed text-muted">
            {message}
          </p>
        )}
      </div>

      <button
        type="button"
        aria-label={`Dismiss notification: ${title}`}
        title="Dismiss notification"
        onClick={() => onDismiss(id)}
        className="
          inline-flex h-9 w-9 shrink-0 cursor-pointer
          items-center justify-center rounded-lg
          border-0 bg-transparent p-0 text-muted
          transition-colors duration-150
          hover:bg-neutral-100 hover:text-heading
          focus-visible:outline focus-visible:outline-2
          focus-visible:outline-offset-2
          focus-visible:outline-brand-500
          motion-reduce:transition-none
        "
      >
        <CloseIcon />
      </button>
    </div>
  );
}

function ToastContainer({
  toasts,
  onDismiss,
}: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      role="region"
      aria-label="Application notifications"
      className="
        pointer-events-none fixed inset-x-3
        bottom-[max(12px,env(safe-area-inset-bottom))]
        z-[100] flex min-w-0 max-h-[70vh]
        max-h-[70dvh] flex-col gap-2
        overflow-y-auto overscroll-contain p-1
        sm:bottom-6 sm:left-auto sm:right-6
        sm:w-[380px] sm:max-w-[calc(100vw-3rem)]
        sm:gap-3
      "
    >
      {toasts.map((toast) => (
        <Toast
          key={toast.id}
          toast={toast}
          onDismiss={onDismiss}
        />
      ))}
    </div>
  );
}

function useToast() {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((current) =>
      current.filter((toast) => toast.id !== id)
    );
  }, []);

  const showToast = useCallback((notification: NewToast) => {
    const id = createToastId();

    const toast: ToastMessage = {
      ...notification,
      id,
      duration: normalizeDuration(notification.duration),
    };

    setToasts((current) =>
      [...current, toast].slice(-MAX_TOASTS)
    );

    return id;
  }, []);

  const success = useCallback(
    (title: string, message?: string) =>
      showToast({
        type: "success",
        title,
        message,
      }),
    [showToast]
  );

  const error = useCallback(
    (title: string, message?: string) =>
      showToast({
        type: "error",
        title,
        message,
        duration: ERROR_DURATION,
      }),
    [showToast]
  );

  const warning = useCallback(
    (title: string, message?: string) =>
      showToast({
        type: "warning",
        title,
        message,
      }),
    [showToast]
  );

  const info = useCallback(
    (title: string, message?: string) =>
      showToast({
        type: "info",
        title,
        message,
      }),
    [showToast]
  );

  const clearToasts = useCallback(() => {
    setToasts([]);
  }, []);

  return {
    toasts,
    showToast,
    dismissToast,
    clearToasts,
    success,
    error,
    warning,
    info,
  };
}

function ToastIcon({ type }: { type: ToastType }) {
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
      {type === "success" ? (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="m8 12 3 3 5-6" />
        </>
      ) : type === "error" ? (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="m9 9 6 6M15 9l-6 6" />
        </>
      ) : type === "warning" ? (
        <>
          <path d="M10.3 4.2 2.8 17a2 2 0 0 0 1.7 3h15a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0Z" />
          <path d="M12 9v4M12 16h.01" />
        </>
      ) : (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v5M12 8h.01" />
        </>
      )}
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      className="h-4 w-4 shrink-0"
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

export default Toast;

export {
  Toast,
  ToastContainer,
  useToast,
};

export type {
  ToastType,
  ToastMessage,
  ToastProps,
  ToastContainerProps,
  NewToast,
};