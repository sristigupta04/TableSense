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
      ...props
    },
    ref
  ) {
    const generatedId = useId();
    const inputId = id || generatedId;

    const errorId = `${inputId}-error`;
    const helperId = `${inputId}-helper`;

    const describedBy = [
      props["aria-describedby"],
      error ? errorId : helperText ? helperId : "",
    ]
      .filter(Boolean)
      .join(" ");

    const inputClasses = [
      "block w-full min-h-[52px]",
      "rounded-input border border-solid",
      "bg-white px-4 py-3 text-sm text-heading",
      "placeholder:text-neutral-400",
      "transition-colors duration-200",
      "focus:outline-none focus:ring-2",
      "disabled:cursor-not-allowed",
      "disabled:bg-neutral-100 disabled:opacity-60",
      "motion-reduce:transition-none",

      error
        ? "border-danger focus:border-danger focus:ring-red-100"
        : "border-neutral-200 hover:border-neutral-300 focus:border-brand-500 focus:ring-brand-100",

      leftIcon ? "pl-11" : "",
      rightIcon ? "pr-11" : "",
      className,
    ]
      .filter(Boolean)
      .join(" ");

    return (
      <div
        className={`flex flex-col gap-2 ${
          fullWidth ? "w-full" : "w-fit"
        }`}
      >
        {label && (
          <label
            htmlFor={inputId}
            className="text-sm font-medium text-heading"
          >
            {label}

            {required && (
              <span
                className="ml-1 text-danger"
                aria-hidden="true"
              >
                *
              </span>
            )}
          </label>
        )}

        <div className="relative">
          {leftIcon && (
            <span
              className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-muted"
              aria-hidden="true"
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
            aria-invalid={
              error ? true : props["aria-invalid"]
            }
            aria-describedby={describedBy || undefined}
            className={inputClasses}
          />

          {rightIcon && (
            <span className="absolute inset-y-0 right-3 flex items-center text-muted">
              {rightIcon}
            </span>
          )}
        </div>

        {error ? (
          <p
            id={errorId}
            role="alert"
            className="m-0 text-xs leading-relaxed text-danger"
          >
            {error}
          </p>
        ) : (
          helperText && (
            <p
              id={helperId}
              className="m-0 text-xs leading-relaxed text-muted"
            >
              {helperText}
            </p>
          )
        )}
      </div>
    );
  }
);

export default Input;
export { Input };
export type { InputProps };