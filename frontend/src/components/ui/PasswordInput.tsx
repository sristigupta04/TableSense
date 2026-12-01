import { forwardRef, useState } from "react";
import Input, { type InputProps } from "./Input";

type PasswordInputProps = Omit<
  InputProps,
  "type" | "rightIcon"
>;

const PasswordInput = forwardRef<
  HTMLInputElement,
  PasswordInputProps
>(function PasswordInput(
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
          onClick={togglePassword}
          disabled={disabled}
          aria-label={
            showPassword ? "Hide password" : "Show password"
          }
          className="
            inline-flex h-8 w-8 items-center justify-center
            rounded-md border-0 bg-transparent
            cursor-pointer text-muted
            transition-colors duration-200
            hover:bg-neutral-100 hover:text-heading
            focus-visible:outline focus-visible:outline-2
            focus-visible:outline-brand-500
            disabled:cursor-not-allowed disabled:opacity-50
            motion-reduce:transition-none
          "
        >
          <EyeIcon visible={showPassword} />
        </button>
      }
    />
  );
});

function EyeIcon({ visible }: { visible: boolean }) {
  return (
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
      {visible ? (
        <>
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
          <circle cx="12" cy="12" r="3" />
        </>
      ) : (
        <>
          <path d="m3 3 18 18" />
          <path d="M10.6 5.1A11 11 0 0 1 12 5c6.5 0 10 7 10 7a16 16 0 0 1-3 3.8" />
          <path d="M6.2 6.2C3.5 8.2 2 12 2 12s3.5 7 10 7a10 10 0 0 0 5.8-1.8" />
          <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
        </>
      )}
    </svg>
  );
}

export default PasswordInput;
export { PasswordInput };
export type { PasswordInputProps };