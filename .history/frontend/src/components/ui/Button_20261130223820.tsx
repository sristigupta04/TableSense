import { forwardRef } from "react";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "danger";

type ButtonSize = "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  loadingText?: string;
  fullWidth?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      children,
      variant = "primary",
      size = "md",
      loading = false,
      loadingText,
      fullWidth = false,
      leftIcon,
      rightIcon,
      disabled = false,
      className = "",
      type = "button",
      ...props
    },
    ref
  ) {
    const buttonClass = [
      "ui-button",
      `ui-button--${variant}`,
      `ui-button--${size}`,
      fullWidth && "ui-button--full",
      loading && "ui-button--loading",
      className,
    ]
      .filter(Boolean)
      .join(" ");

    return (
      <button
        {...props}
        ref={ref}
        type={type}
        className={buttonClass}
        disabled={disabled || loading}
        aria-busy={loading}
      >
        {loading ? (
          <span
            className="ui-button__spinner"
            aria-hidden="true"
          />
        ) : (
          leftIcon && (
            <span className="ui-button__icon">
              {leftIcon}
            </span>
          )
        )}

        <span className="ui-button__label">
          {loading ? loadingText ?? children : children}
        </span>

        {!loading && rightIcon && (
          <span className="ui-button__icon">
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