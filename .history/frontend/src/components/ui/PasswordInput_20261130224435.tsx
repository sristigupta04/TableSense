import { forwardRef, useState } from "react";
import Input from "./Input";
import type { InputProps } from "./Input";

type PasswordInputProps = Omit<InputProps, "type" | "rightIcon">;

const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(
  function PasswordInput(
    {
      label = "Password",
      placeholder = "Enter your password",
      autoComplete = "current-password",
      disabled = false,
      ...props
    },
    ref
  ) {
    const [showPassword, setShowPassword] = useState(false);

    function togglePassword() {
      setShowPassword((visible) => !visible);
    }

    return (
      <Input
        {...props}
        ref={ref}
        label={label}
        placeholder={placeholder}
        autoComplete={autoComplete}
        disabled={disabled}
        type={showPassword ? "text" : "password"}
        rightIcon={
          <button
            type="button"
            className="ui-password-toggle"
            onClick={togglePassword}
            disabled={disabled}
            aria-label={
              showPassword ? "Hide password" : "Show password"
            }
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              {showPassword ? (
                <>
                  <path d="M3 3l18 18" />
                  <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
                  <path d="M9.9 5.2A10.9 10.9 0 0 1 12 5c6 0 10 7 10 7a16.8 16.8 0 0 1-2.3 3" />
                  <path d="M6.5 6.5C3.7 8.5 2 12 2 12s4 7 10 7a9.7 9.7 0 0 0 5.5-1.5" />
                </>
              ) : (
                <>
                  <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z" />
                  <circle cx="12" cy="12" r="3" />
                </>
              )}
            </svg>
          </button>
        }
      />
    );
  }
);

export default PasswordInput;
export { PasswordInput };
export type { PasswordInputProps };