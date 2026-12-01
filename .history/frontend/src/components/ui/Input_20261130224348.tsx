import { forwardRef, useId } from "react";
import type { InputHTMLAttributes, ReactNode } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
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
      className = "",
      type = "text",
      disabled = false,
      required = false,
      "aria-describedby": describedBy,
      "aria-invalid": ariaInvalid,
      ...props
    },
    ref
  ) {
    const generatedId = useId();
    const inputId = id || generatedId;

    const errorId = `${inputId}-error`;
    const helperId = `${inputId}-helper`;

    const descriptionIds = [
      describedBy,
      error ? errorId : helperText ? helperId : undefined,
    ]
      .filter(Boolean)
      .join(" ");

    const fieldClass = [
      "ui-field",
      fullWidth && "ui-field--full",
      error && "ui-field--error",
      disabled && "ui-field--disabled",
    ]
      .filter(Boolean)
      .join(" ");

    const inputClass = [
      "ui-input",
      leftIcon && "ui-input--left-icon",
      rightIcon && "ui-input--right-icon",
      className,
    ]
      .filter(Boolean)
      .join(" ");

    return (
      <div className={fieldClass}>
        {label && (
          <label className="ui-field__label" htmlFor={inputId}>
            {label}

            {required && (
              <span
                className="ui-field__required"
                aria-hidden="true"
              >
                *
              </span>
            )}
          </label>
        )}

        <div className="ui-input__wrapper">
          {leftIcon && (
            <span
              className="ui-input__icon ui-input__icon--left"
              aria-hidden="true"
            >
              {leftIcon}
            </span>
          )}

          <input
            {...props}
            ref={ref}
            id={inputId}
            type={type}
            className={inputClass}
            disabled={disabled}
            required={required}
            aria-invalid={error ? true : ariaInvalid}
            aria-describedby={descriptionIds || undefined}
          />

          {rightIcon && (
            <span className="ui-input__icon ui-input__icon--right">
              {rightIcon}
            </span>
          )}
        </div>

        {error ? (
          <span
            id={errorId}
            className="ui-field__error"
            role="alert"
          >
            {error}
          </span>
        ) : (
          helperText && (
            <span
              id={helperId}
              className="ui-field__helper"
            >
              {helperText}
            </span>
          )
        )}
      </div>
    );
  }
);

export default Input;
export { Input };
export type { InputProps };