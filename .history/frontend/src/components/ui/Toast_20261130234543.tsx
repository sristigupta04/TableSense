import { useCallback, useEffect, useState } from "react";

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

function Toast({ toast, onDismiss }: ToastProps) {
  const {
    id,
    type,
    title,
    message,
    duration = 5000,
  } = toast;

  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);

  const styles = toastStyles[type];
  const paused = hovered || focused;

  // Keep the notification visible while the user interacts with it.
  useEffect(() => {
    if (duration <= 0 || paused) return;

    const timer = window.setTimeout(() => {
      onDismiss(id);
    }, duration);

    return () => window.clearTimeout(timer);
  }, [id, duration, paused, onDismiss]);

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setFocused(false);
        }
      }}
      className={`
        pointer-events-auto relative flex w-full
        items-start gap-3 rounded-xl
        border border-l-4 border-solid
        border-neutral-200 bg-white p-4
        shadow-panel animate-slide-up
        motion-reduce:animate-none
        ${styles.border}
      `}
    >
      {/* Notification icon */}
      <div
        className={`
          flex h-10 w-10 shrink-0 items-center
          justify-center rounded-xl
          ${styles.icon}
        `}
      >
        <ToastIcon type={type} />
      </div>

      {/* Notification content */}
      <div
        role={type === "error" ? "alert" : "status"}
        aria-atomic="true"
        className="min-w-0 flex-1 pt-0.5"
      >
        <p
          className="
            m-0 break-words text-sm
            font-semibold text-heading
          "
        >
          {title}
        </p>

        {message && (
          <p
            className="
              mb-0 mt-1 break-words
              text-xs leading-relaxed text-muted
            "
          >
            {message}
          </p>
        )}
      </div>

      {/* Manual dismiss */}
      <button
        type="button"
        aria-label="Dismiss notification"
        title="Dismiss notification"
        onClick={() => onDismiss(id)}
        className="
          flex h-7 w-7 shrink-0 cursor-pointer
          items-center justify-center rounded-lg
          border-0 bg-transparent text-neutral-400
          transition-colors hover:bg-neutral-100
          hover:text-heading
          motion-reduce:transition-none
        "
      >
        <svg
          className="h-4 w-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="m6 6 12 12M18 6 6 18" />
        </svg>
      </button>
    </div>
  );
}

function ToastContainer({
  toasts,
  onDismiss,
}: ToastContainerProps) {
  if (!toasts.length) return null;

  return (
    <div
      aria-label="Application notifications"
      className="
        pointer-events-none fixed
        bottom-4 left-4 right-4 z-[100]
        flex max-h-[80dvh] flex-col gap-3
        overflow-y-auto
        sm:bottom-6 sm:left-auto
        sm:right-6 sm:w-[380px]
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

// Reusable notification state and actions.
function useToast() {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((current) =>
      current.filter((toast) => toast.id !== id)
    );
  }, []);

  const showToast = useCallback((notification: NewToast) => {
    const id = crypto.randomUUID();

    setToasts((current) => [
      ...current,
      {
        ...notification,
        id,
        duration: notification.duration ?? 5000,
      },
    ].slice(-5));

    return id;
  }, []);

  const success = useCallback(
    (title: string, message?: string) =>
      showToast({ type: "success", title, message }),
    [showToast]
  );

  const error = useCallback(
    (title: string, message?: string) =>
      showToast({
        type: "error",
        title,
        message,
        duration: 7000,
      }),
    [showToast]
  );

  const warning = useCallback(
    (title: string, message?: string) =>
      showToast({ type: "warning", title, message }),
    [showToast]
  );

  const info = useCallback(
    (title: string, message?: string) =>
      showToast({ type: "info", title, message }),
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
  const icons = {
    success: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="m8 12 3 3 5-6" />
      </>
    ),

    error: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="m9 9 6 6M15 9l-6 6" />
      </>
    ),

    warning: (
      <>
        <path d="M10.3 4.2 2.8 17a2 2 0 0 0 1.7 3h15a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0Z" />
        <path d="M12 9v4M12 16h.01" />
      </>
    ),

    info: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5M12 8h.01" />
      </>
    ),
  };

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
      {icons[type]}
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