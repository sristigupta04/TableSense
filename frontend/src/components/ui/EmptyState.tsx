import type { ReactNode } from "react";

import Button from "./Button";

type EmptyStateVariant =
  | "default"
  | "no-data"
  | "search"
  | "offline"
  | "error"
  | "tables"
  | "staff"
  | "notifications"
  | "analytics"
  | "ai";

interface EmptyStateProps {
  variant?: EmptyStateVariant;
  title?: string;
  description?: string;
  icon?: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  compact?: boolean;
  className?: string;
}

const emptyStates: Record<
  EmptyStateVariant,
  { title: string; description: string; color: string }
> = {
  default: {
    title: "Nothing here yet",
    description: "New information will appear here when available.",
    color: "bg-neutral-100 text-neutral-500",
  },

  "no-data": {
    title: "No data available",
    description: "There is no information to display right now.",
    color: "bg-neutral-100 text-neutral-500",
  },

  search: {
    title: "No results found",
    description: "Try a different search term or adjust your filters.",
    color: "bg-brand-50 text-brand-600",
  },

  offline: {
    title: "Connection unavailable",
    description: "Check your internet connection and try again.",
    color: "bg-amber-50 text-amber-600",
  },

  error: {
    title: "Something went wrong",
    description: "We couldn't load this information. Please try again.",
    color: "bg-red-50 text-red-600",
  },

  tables: {
    title: "No restaurant tables found",
    description: "Restaurant tables will appear here once available.",
    color: "bg-brand-50 text-brand-600",
  },

  staff: {
    title: "No staff members found",
    description: "Registered restaurant staff will appear here.",
    color: "bg-blue-50 text-blue-600",
  },

  notifications: {
    title: "No notifications",
    description: "You're all caught up. New notifications will appear here.",
    color: "bg-green-50 text-green-600",
  },

  analytics: {
    title: "Not enough data yet",
    description: "Analytics will appear once restaurant activity data is available.",
    color: "bg-blue-50 text-blue-600",
  },

  ai: {
    title: "No AI insights available",
    description: "Insights will appear when the system has processed enough data.",
    color: "bg-purple-50 text-purple-600",
  },
};

function EmptyState({
  variant = "default",
  title,
  description,
  icon,
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
  compact = false,
  className = "",
}: EmptyStateProps) {
  const state = emptyStates[variant];

  return (
    <div
      className={`
        flex w-full flex-col items-center
        justify-center px-4 text-center
        ${compact ? "py-8" : "min-h-[300px] py-12"}
        ${className}
      `}
    >
      {/* Empty state illustration */}
      <div
        aria-hidden="true"
        className={`
          flex shrink-0 items-center justify-center
          rounded-2xl
          ${compact ? "h-14 w-14" : "h-20 w-20"}
          ${state.color}
        `}
      >
        {icon ?? <EmptyStateIcon variant={variant} />}
      </div>

      {/* Message */}
      <div className="mt-5 max-w-[380px]">
        <h2
          className={`
            m-0 font-semibold tracking-tight text-heading
            ${compact ? "text-base" : "text-xl"}
          `}
        >
          {title ?? state.title}
        </h2>

        <p
          className="
            mb-0 mt-2 text-sm
            leading-relaxed text-muted
          "
        >
          {description ?? state.description}
        </p>
      </div>

      {/* Optional recovery actions */}
      {((actionLabel && onAction) ||
        (secondaryActionLabel && onSecondaryAction)) && (
        <div
          className="
            mt-6 flex flex-wrap items-center
            justify-center gap-3
          "
        >
          {actionLabel && onAction && (
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={onAction}
            >
              {actionLabel}
            </Button>
          )}

          {secondaryActionLabel && onSecondaryAction && (
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={onSecondaryAction}
            >
              {secondaryActionLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

function EmptyStateIcon({
  variant,
}: {
  variant: EmptyStateVariant;
}) {
  const icons: Record<EmptyStateVariant, ReactNode> = {
    default: (
      <>
        <rect x="3" y="5" width="18" height="15" rx="2" />
        <path d="M3 10h18M9 15h6" />
      </>
    ),

    "no-data": (
      <>
        <ellipse cx="12" cy="5" rx="8" ry="3" />
        <path d="M4 5v14c0 4 16 4 16 0V5" />
        <path d="M4 12c0 4 16 4 16 0" />
      </>
    ),

    search: (
      <>
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="m16 16 5 5" />
        <path d="M8 10.5h5" />
      </>
    ),

    offline: (
      <>
        <path d="m3 3 18 18" />
        <path d="M8.5 16.5a5 5 0 0 1 7 0" />
        <path d="M5 13a10 10 0 0 1 4-2.5" />
        <path d="M13 10a10 10 0 0 1 6 3" />
        <path d="M2 9a15 15 0 0 1 3-2" />
        <path d="M9 5a15 15 0 0 1 13 4" />
        <circle cx="12" cy="20" r=".5" />
      </>
    ),

    error: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v6M12 17h.01" />
      </>
    ),

    tables: (
      <>
        <rect x="5" y="7" width="14" height="8" rx="2" />
        <path d="M7 15v6M17 15v6" />
        <path d="M9 3v4M15 3v4" />
        <path d="M9 18h6" />
      </>
    ),

    staff: (
      <>
        <circle cx="9" cy="7" r="3" />
        <path d="M2 21v-2a7 7 0 0 1 14 0v2" />
        <path d="M16 4a3 3 0 0 1 0 6" />
        <path d="M18 14a6 6 0 0 1 4 5v2" />
      </>
    ),

    notifications: (
      <>
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
        <path d="M10 21h4" />
        <path d="m9 11 2 2 4-4" />
      </>
    ),

    analytics: (
      <>
        <path d="M3 3v18h18" />
        <rect x="7" y="13" width="3" height="4" rx=".5" />
        <rect x="12" y="9" width="3" height="8" rx=".5" />
        <rect x="17" y="5" width="3" height="12" rx=".5" />
      </>
    ),

    ai: (
      <>
        <rect x="5" y="6" width="14" height="14" rx="3" />
        <path d="M12 2v4M2 12h3M19 12h3" />
        <path d="M9 11h.01M15 11h.01" />
        <path d="M9 16h6" />
      </>
    ),
  };

  return (
    <svg
      className="h-1/2 w-1/2"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {icons[variant]}
    </svg>
  );
}

export default EmptyState;
export { EmptyState };

export type {
  EmptyStateProps,
  EmptyStateVariant,
};