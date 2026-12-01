import { useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";

import { useAuth } from "../../auth";
import AuthLayout from "../../layouts/AuthLayout";

const inputClass =
  "!m-0 !block !h-11 !w-full !rounded-xl !border !border-solid !border-neutral-200 !bg-white !px-4 !py-2 !text-sm !text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:!border-orange-500 focus:!ring-2 focus:!ring-orange-100 disabled:opacity-60";

export function Login() {
  const { login } = useAuth();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const submitting = useRef(false);

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (submitting.current) return;

    const cleanUsername = username.trim();

    setError("");

    if (!cleanUsername || !password) {
      setError("Please enter your username and password.");
      return;
    }

    submitting.current = true;
    setLoading(true);

    try {
      await login(cleanUsername, password);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to sign in. Please try again."
      );
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  return (
    <AuthLayout variant="login">

      <div className="flex w-full flex-col gap-5">

        {/* Welcome message */}

        <div className="text-center">

          <p className="!m-0 text-xs font-semibold tracking-wide text-orange-600">
            Restaurant management, simplified.
          </p>

          <h1 className="!mb-0 !mt-2 text-3xl font-bold tracking-tight text-neutral-900">
            Welcome back!
          </h1>

          <p className="!mb-0 !mt-2 text-sm leading-relaxed text-neutral-500">
            Sign in to your TableSense workspace.
          </p>

        </div>

        {/* Login form */}

        <form
          onSubmit={handleSubmit}
          aria-busy={loading}
          className="!m-0 flex flex-col gap-4"
        >

          <div className="flex flex-col gap-1.5">

            <label
              htmlFor="username"
              className="!m-0 text-sm font-medium text-neutral-800"
            >
              Email or username
            </label>

            <input
              id="username"
              name="username"
              type="text"
              autoComplete="username"
              placeholder="Email or username"
              value={username}
              disabled={loading}
              required
              onChange={(event) => {
                setUsername(event.target.value);
                setError("");
              }}
              className={inputClass}
            />

          </div>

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
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                disabled={loading}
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
                className="!absolute right-1 top-1/2 !m-0 flex !h-10 !w-10 -translate-y-1/2 items-center justify-center !border-0 !bg-transparent !p-0 text-neutral-500 !shadow-none hover:text-orange-600"
              >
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

                  {!showPassword && (
                    <path d="m3 3 18 18" />
                  )}
                </svg>
              </button>

            </div>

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
            {loading && (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
            )}

            {loading ? "Signing in..." : "Sign in"}
          </button>

        </form>

        {/* Registration */}

        <p className="!m-0 text-center text-sm text-neutral-500">
          Don't have an account?{" "}

          <Link
            to="/register"
            className="font-semibold !text-orange-600 no-underline hover:underline"
          >
            Register now
          </Link>
        </p>

        {/* Security notice */}

        <div className="flex items-center justify-center gap-1.5 text-xs text-neutral-400">

          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.7}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="h-3.5 w-3.5"
          >
            <rect x="5" y="10" width="14" height="11" rx="2" />
            <path d="M8 10V7a4 4 0 0 1 8 0v3" />
          </svg>

          <span>Authorized restaurant staff only</span>

        </div>

      </div>

    </AuthLayout>
  );
}

export default Login;