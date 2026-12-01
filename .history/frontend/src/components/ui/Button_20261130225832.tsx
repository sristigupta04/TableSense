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
    "border-transparent bg-brand-500 text-white hover:bg-brand-600 shadow-brand",

  secondary:
    "border-transparent bg-neutral-100 text-heading hover:bg-neutral-200",

  outline:
    "border-neutral-200 bg-white text-heading hover:bg-surface hover:border-neutral-300",

  ghost:
    "border-transparent bg-transparent text-heading hover:bg-neutral-100",

  danger:
    "border-transparent bg-danger text-white hover:bg-red-700",
};

const sizes: Record<ButtonSize, string> = {
  sm: "min-h-9 px-3 text-xs",
  md: "min-h-11 px-4 text-sm",
  lg: "min-h-[52px] px-5 text-sm",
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
      ...props
    },
    ref
  ) {
    const isDisabled = disabled || loading;

    const buttonClasses = [
      "inline-flex items-center justify-center gap-2",
      "rounded-button border border-solid font-semibold",
      "select-none cursor-pointer",
      "transition-colors duration-200",
      "focus-visible:outline focus-visible:outline-2",
      "focus-visible:outline-offset-2 focus-visible:outline-brand-500",
      "disabled:cursor-not-allowed disabled:opacity-50",
      "disabled:pointer-events-none",
      "motion-reduce:transition-none",
      variants[variant],
      sizes[size],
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
        aria-busy={loading}
        className={buttonClasses}
      >
        {loading ? (
          <span
            className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-solid border-current border-r-transparent motion-reduce:animate-none"
            aria-hidden="true"
          />
        ) : (
          leftIcon && (
            <span className="inline-flex shrink-0 items-center">
              {leftIcon}
            </span>
          )
        )}

        <span className="leading-tight">
          {loading ? loadingText || children : children}
        </span>

        {!loading && rightIcon && (
          <span className="inline-flex shrink-0 items-center">
            {rightIcon}
          </span>
        )}
      </button>
    );
  }
);

export default Button;
export { Button };
export type { ButtonProps, ButtonVariant, ButtonSize };