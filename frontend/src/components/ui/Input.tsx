import {
  forwardRef,
  useId,
  type InputHTMLAttributes,
  type ReactNode,
} from "react";

interface InputProps
  extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  fullWidth?: boolean;
}

const Input = forwardRef<HTMLInputElement, InputProps>(
  function Input(
    {
      id,
      label,
      error,
      helperText,
      leftIcon,
      rightIcon,
      fullWidth = true,
      disabled = false,
      required = false,
      className = "",
      "aria-describedby": ariaDescribedBy,
      "aria-invalid": ariaInvalid,
      ...props
    },
    ref
  ) {
    const generatedId = useId();
    const inputId = id || generatedId;

    const errorId = `${inputId}-error`;
    const helperId = `${inputId}-helper`;

    const hasError = Boolean(error);
    const hasHelper = Boolean(helperText) && !hasError;

    const hasLeftIcon = leftIcon != null;
    const hasRightIcon = rightIcon != null;

    const describedBy = [
      ariaDescribedBy,
      hasError ? errorId : undefined,
      hasHelper ? helperId : undefined,
    ]
      .filter(Boolean)
      .join(" ");

    const inputClasses = [
      "block box-border min-h-[48px] w-full min-w-0",
      "rounded-input border border-solid bg-white",
      "px-3.5 py-3 text-base leading-normal text-heading sm:text-sm",
      "placeholder:text-neutral-400",
      "transition-colors duration-150",
      "focus:outline-none focus:ring-2",
      "disabled:cursor-not-allowed disabled:bg-neutral-100",
      "disabled:opacity-60",
      "motion-reduce:transition-none",

      hasError
        ? "border-danger focus:border-danger focus:ring-red-100"
        : "border-neutral-200 enabled:hover:border-neutral-300 focus:border-brand-500 focus:ring-brand-100",

      hasLeftIcon ? "pl-11" : "",
      hasRightIcon ? "pr-12" : "",

      className,
    ]
      .filter(Boolean)
      .join(" ");

    return (
      <div
        className={`flex min-w-0 max-w-full flex-col gap-2 ${
          fullWidth ? "w-full" : "w-fit"
        }`}
      >
        {label && (
          <label
            htmlFor={inputId}
            className={`break-words text-sm font-medium leading-snug ${
              disabled ? "text-muted" : "text-heading"
            }`}
          >
            {label}

            {required && (
              <span
                aria-hidden="true"
                className="ml-1 text-danger"
              >
                *
              </span>
            )}
          </label>
        )}

        <div className="relative w-full min-w-0">
          {hasLeftIcon && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-3.5 flex shrink-0 items-center justify-center text-muted"
            >
              {leftIcon}
            </span>
          )}

          <input
            {...props}
            ref={ref}
            id={inputId}
            required={required}
            disabled={disabled}
            aria-invalid={hasError ? true : ariaInvalid}
            aria-describedby={describedBy || undefined}
            className={inputClasses}
          />

          {hasRightIcon && (
            <span
              className={`absolute inset-y-0 right-2.5 flex shrink-0 items-center justify-center text-muted ${
                disabled
                  ? "pointer-events-none opacity-50"
                  : ""
              }`}
            >
              {rightIcon}
            </span>
          )}
        </div>

        {hasError ? (
          <p
            id={errorId}
            role="alert"
            className="m-0 break-words text-xs leading-relaxed text-danger"
          >
            {error}
          </p>
        ) : hasHelper ? (
          <p
            id={helperId}
            className="m-0 break-words text-xs leading-relaxed text-muted"
          >
            {helperText}
          </p>
        ) : null}
      </div>
    );
  }
);

Input.displayName = "Input";

export default Input;

export { Input };

export type { InputProps };