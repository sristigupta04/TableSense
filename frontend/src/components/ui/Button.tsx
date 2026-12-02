import {
  forwardRef,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";

type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "danger";

type ButtonSize = "sm" | "md" | "lg";

interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  loadingText?: string;
  fullWidth?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

const variants: Record<ButtonVariant, string> = {
  primary:
    "border-transparent bg-brand-500 text-white enabled:hover:bg-brand-600 shadow-brand",

  secondary:
    "border-transparent bg-neutral-100 text-heading enabled:hover:bg-neutral-200",

  outline:
    "border-neutral-200 bg-white text-heading enabled:hover:border-neutral-300 enabled:hover:bg-neutral-50",

  ghost:
    "border-transparent bg-transparent text-heading enabled:hover:bg-neutral-100",

  danger:
    "border-transparent bg-danger text-white enabled:hover:bg-red-700",
};

const sizes: Record<ButtonSize, string> = {
  sm: "min-h-[36px] px-3 py-2 text-xs",
  md: "min-h-[44px] px-4 py-2.5 text-sm",
  lg: "min-h-[52px] px-5 py-3 text-sm",
};

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      children,
      variant = "primary",
      size = "md",
      type = "button",
      loading = false,
      loadingText,
      fullWidth = false,
      leftIcon,
      rightIcon,
      disabled = false,
      className = "",
      "aria-busy": ariaBusy,
      ...props
    },
    ref
  ) {
    const isDisabled = disabled || loading;

    const content = loading
      ? loadingText || children
      : children;

    const buttonClasses = [
      "inline-flex min-w-0 max-w-full items-center justify-center gap-2",
      "rounded-button border border-solid font-medium",
      "cursor-pointer select-none align-middle",
      "transition-colors duration-200",
      "focus-visible:outline focus-visible:outline-2",
      "focus-visible:outline-offset-2 focus-visible:outline-brand-500",
      "disabled:cursor-not-allowed disabled:opacity-50",
      "motion-reduce:transition-none",
      variants[variant] ?? variants.primary,
      sizes[size] ?? sizes.md,
      fullWidth ? "w-full" : "",
      className,
    ]
      .filter(Boolean)
      .join(" ");

    return (
      <button
        {...props}
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={loading ? true : ariaBusy}
        className={buttonClasses}
      >
        {loading ? (
          <ButtonSpinner />
        ) : leftIcon != null ? (
          <span
            aria-hidden="true"
            className="inline-flex shrink-0 items-center justify-center"
          >
            {leftIcon}
          </span>
        ) : null}

        {content != null && (
          <span className="inline-flex min-w-0 flex-wrap items-center justify-center gap-2 break-words text-center leading-snug">
            {content}
          </span>
        )}

        {!loading && rightIcon != null && (
          <span
            aria-hidden="true"
            className="inline-flex shrink-0 items-center justify-center"
          >
            {rightIcon}
          </span>
        )}
      </button>
    );
  }
);

function ButtonSpinner() {
  return (
    <span
      aria-hidden="true"
      className="inline-block h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-solid border-current border-r-transparent motion-reduce:animate-none"
    />
  );
}

Button.displayName = "Button";

export default Button;

export { Button };

export type {
  ButtonProps,
  ButtonVariant,
  ButtonSize,
};