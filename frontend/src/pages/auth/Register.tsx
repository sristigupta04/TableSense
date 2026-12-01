import { useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

import { api } from "../../api";
import AuthLayout from "../../layouts/AuthLayout";

const inputClass =
  "!m-0 !block !h-11 !w-full !rounded-xl !border !border-solid !border-neutral-200 !bg-white !px-4 !py-2 !text-sm !text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:!border-orange-500 focus:!ring-2 focus:!ring-orange-100 disabled:opacity-60";

interface RegisterResponse {
  ok: boolean;
}

function EyeIcon({ visible }: { visible: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-5 w-5"
    >
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />

      {!visible && <path d="m3 3 18 18" />}
    </svg>
  );
}

export function Register() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] =
    useState("");

  const [inviteCode, setInviteCode] = useState("");

  const [showPassword, setShowPassword] =
    useState(false);

  const [showConfirmPassword, setShowConfirmPassword] =
    useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const submitting = useRef(false);

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (submitting.current) return;

    setError("");

    const cleanEmail = email.trim();
    const cleanInviteCode = inviteCode.trim();

    if (
      !cleanEmail ||
      !password ||
      !confirmPassword ||
      !cleanInviteCode
    ) {
      setError("Please complete all required fields.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    submitting.current = true;
    setLoading(true);

    try {
      // Email is the proposed username for new accounts.
      const response = await api<RegisterResponse>(
        "/api/register",
        {
          method: "POST",
          body: {
            username: cleanEmail,
            password,
            invite_code: cleanInviteCode,
          },
        }
      );

      if (response?.ok !== true) {
        throw new Error(
          "Account creation was not confirmed by the server."
        );
      }

      navigate("/login", { replace: true });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to create your account. Please try again."
      );
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  return (
    <AuthLayout variant="register">
      <div className="flex w-full flex-col gap-4">

        {/* Welcome message */}

        <div className="text-center">
          <p className="!m-0 text-xs font-semibold tracking-wide text-orange-600">
            Get started with TableSense
          </p>

          <h1 className="!mb-0 !mt-2 text-3xl font-bold tracking-tight text-neutral-900">
            Create your account
          </h1>

          <p className="!mb-0 !mt-2 text-sm leading-relaxed text-neutral-500">
            Join your restaurant workspace.
          </p>
        </div>

        {/* Registration form */}

        <form
          onSubmit={handleSubmit}
          aria-busy={loading}
          className="!m-0 flex flex-col gap-3"
        >
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="email"
              className="!m-0 text-sm font-medium text-neutral-800"
            >
              Email address
            </label>

            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="Enter your email address"
              value={email}
              disabled={loading}
              required
              onChange={(event) => {
                setEmail(event.target.value);
                setError("");
              }}
              className={inputClass}
            />
          </div>

          {/* Password */}

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="password"
              className="!m-0 text-sm font-medium text-neutral-800"
            >
              Password
            </label>

            <div className="relative">
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Create a password"
                value={password}
                disabled={loading}
                minLength={8}
                required
                onChange={(event) => {
                  setPassword(event.target.value);
                  setError("");
                }}
                className={`${inputClass} !pr-12`}
              />

              <button
                type="button"
                aria-label={
                  showPassword
                    ? "Hide password"
                    : "Show password"
                }
                aria-pressed={showPassword}
                onClick={() =>
                  setShowPassword((previous) => !previous)
                }
                className="!absolute right-1 top-1/2 !m-0 flex !h-10 !w-10 -translate-y-1/2 items-center justify-center !border-0 !bg-transparent !p-0 text-neutral-500 !shadow-none"
              >
                <EyeIcon visible={showPassword} />
              </button>
            </div>

            <p className="!m-0 text-[11px] text-neutral-400">
              Use at least 8 characters.
            </p>
          </div>

          {/* Confirm password */}

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="confirm-password"
              className="!m-0 text-sm font-medium text-neutral-800"
            >
              Confirm password
            </label>

            <div className="relative">
              <input
                id="confirm-password"
                name="confirmPassword"
                type={
                  showConfirmPassword
                    ? "text"
                    : "password"
                }
                autoComplete="new-password"
                placeholder="Confirm your password"
                value={confirmPassword}
                disabled={loading}
                required
                onChange={(event) => {
                  setConfirmPassword(event.target.value);
                  setError("");
                }}
                className={`${inputClass} !pr-12`}
              />

              <button
                type="button"
                aria-label={
                  showConfirmPassword
                    ? "Hide confirmation password"
                    : "Show confirmation password"
                }
                aria-pressed={showConfirmPassword}
                onClick={() =>
                  setShowConfirmPassword(
                    (previous) => !previous
                  )
                }
                className="!absolute right-1 top-1/2 !m-0 flex !h-10 !w-10 -translate-y-1/2 items-center justify-center !border-0 !bg-transparent !p-0 text-neutral-500 !shadow-none"
              >
                <EyeIcon visible={showConfirmPassword} />
              </button>
            </div>

            {confirmPassword &&
              password !== confirmPassword && (
                <p className="!m-0 text-xs text-red-600">
                  Passwords do not match.
                </p>
              )}
          </div>

          {/* Authorized registration */}

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="invite-code"
              className="!m-0 text-sm font-medium text-neutral-800"
            >
              Invitation code
            </label>

            <input
              id="invite-code"
              name="inviteCode"
              type="password"
              autoComplete="off"
              placeholder="Enter your invitation code"
              value={inviteCode}
              disabled={loading}
              required
              onChange={(event) => {
                setInviteCode(event.target.value);
                setError("");
              }}
              className={inputClass}
            />

            <p className="!m-0 text-[11px] text-neutral-400">
              Provided by your restaurant administrator.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs leading-relaxed text-red-700"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="!m-0 flex !h-11 !w-full items-center justify-center gap-2 !rounded-xl !border-0 !bg-[#f36b36] !px-4 !py-2 text-sm font-semibold !text-white shadow-sm transition hover:!bg-[#e65a25] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? (
              <>
                <span
                  aria-hidden="true"
                  className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
                />

                Creating account...
              </>
            ) : (
              "Continue with email"
            )}
          </button>
        </form>

        {/* Alternative authentication */}

        <div className="flex items-center gap-3">
          <div className="h-px flex-1 bg-neutral-200" />

          <span className="text-xs text-neutral-400">
            or
          </span>

          <div className="h-px flex-1 bg-neutral-200" />
        </div>

        {/* Enable after Apple authentication is configured. */}

        <div className="space-y-1.5">
          <button
            type="button"
            disabled
            aria-describedby="apple-status"
            className="!m-0 flex !h-11 !w-full items-center justify-center gap-2 !rounded-xl !border !border-solid !border-neutral-200 !bg-white !p-0 text-sm font-semibold !text-neutral-500 !shadow-none disabled:cursor-not-allowed disabled:opacity-60"
          >
            <svg
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
              className="h-5 w-5"
            >
              <path d="M17.05 12.54c.03 3.04 2.67 4.05 2.7 4.06-.02.07-.42 1.45-1.39 2.87-.84 1.23-1.71 2.46-3.08 2.48-1.35.02-1.78-.8-3.33-.8-1.54 0-2.02.78-3.3.82-1.33.05-2.34-1.33-3.19-2.56-1.74-2.52-3.07-7.11-1.29-10.21.89-1.54 2.48-2.51 4.21-2.53 1.31-.03 2.55.88 3.35.88.8 0 2.31-1.09 3.9-.93.66.03 2.52.27 3.71 2.01-.1.06-2.21 1.29-2.29 3.91ZM14.6 4.92c.71-.86 1.19-2.05 1.06-3.23-1.02.04-2.25.68-2.98 1.54-.66.76-1.24 1.97-1.08 3.13 1.14.09 2.3-.58 3-1.44Z" />
            </svg>

            Continue with Apple
          </button>

          <p
            id="apple-status"
            className="!m-0 text-center text-[10px] text-neutral-400"
          >
            Apple sign-in is not configured yet.
          </p>
        </div>

        {/* Existing account */}

        <p className="!m-0 text-center text-sm text-neutral-500">
          Already have an account?{" "}

          <Link
            to="/login"
            className="font-semibold !text-orange-600 no-underline hover:underline"
          >
            Sign in
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}

export default Register;