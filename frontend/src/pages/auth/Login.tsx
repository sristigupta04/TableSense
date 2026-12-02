import {
  useRef,
  useState,
  type FormEvent,
} from "react";

import { Link } from "react-router-dom";

import { useAuth } from "../../auth";

import AuthLayout from "../../layouts/AuthLayout";
import ProviderLogin from "../../components/auth/ProviderLogin";

const inputClass = [
  "!m-0 !block !min-h-[44px] !w-full min-w-0",
  "!rounded-xl !border !border-solid",
  "!border-neutral-200 !bg-white",
  "!px-4 !py-2.5 text-base sm:!text-sm",
  "!text-neutral-900 outline-none",
  "placeholder:text-neutral-400",
  "focus:!border-orange-500 focus:!ring-2",
  "focus:!ring-orange-100",
  "disabled:cursor-not-allowed disabled:opacity-60",
  "transition-colors motion-reduce:transition-none",
].join(" ");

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
      setError(
        "Please enter your email or username and password."
      );

      return;
    }

    submitting.current = true;

    setLoading(true);
    setShowPassword(false);

    try {
      await login(cleanUsername, password);
    } catch (err) {
      setError(
        err instanceof Error && err.message.trim()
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
      <div className="flex w-full min-w-0 flex-col gap-5">
        <div className="text-center">
          <p className="!m-0 text-xs font-semibold tracking-wide text-orange-600">
            Restaurant management, simplified.
          </p>

          <h1 className="!mb-0 !mt-2 text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">
            Welcome back!
          </h1>

          <p className="!mb-0 !mt-2 text-sm leading-relaxed text-neutral-500">
            Sign in to your TableSense workspace.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          aria-busy={loading}
          className="!m-0 flex w-full min-w-0 flex-col gap-4"
        >
          <div className="flex min-w-0 flex-col gap-1.5">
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
              autoCapitalize="none"
              spellCheck={false}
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

          <div className="flex min-w-0 flex-col gap-1.5">
            <label
              htmlFor="password"
              className="!m-0 text-sm font-medium text-neutral-800"
            >
              Password
            </label>

            <div className="relative w-full min-w-0">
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
                disabled={loading}
                aria-label={
                  showPassword
                    ? "Hide password"
                    : "Show password"
                }
                aria-controls="password"
                aria-pressed={showPassword}
                onMouseDown={(event) => {
                  event.preventDefault();
                }}
                onClick={() =>
                  setShowPassword((visible) => !visible)
                }
                className="
                  !absolute right-1 top-1/2 !m-0
                  inline-flex !h-10 !w-10
                  -translate-y-1/2 items-center
                  justify-center !rounded-lg
                  !border-0 !bg-transparent !p-0
                  !text-neutral-500 !shadow-none
                  enabled:hover:!text-orange-600
                  focus-visible:outline
                  focus-visible:outline-2
                  focus-visible:outline-orange-500
                  disabled:cursor-not-allowed
                  disabled:opacity-50
                "
              >
                <EyeIcon visible={showPassword} />
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="min-w-0 break-words rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs leading-relaxed text-red-700"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="
              !m-0 inline-flex !min-h-[44px] !w-full
              items-center justify-center gap-2
              !rounded-xl !border-0
              !bg-[#f36b36] !px-4 !py-2.5
              text-sm font-semibold !text-white
              shadow-sm transition-colors
              enabled:hover:!bg-[#e65a25]
              focus-visible:outline
              focus-visible:outline-2
              focus-visible:outline-offset-2
              focus-visible:outline-orange-500
              disabled:cursor-not-allowed
              disabled:opacity-60
              motion-reduce:transition-none
            "
          >
            {loading && (
              <span
                aria-hidden="true"
                className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-white/40 border-t-white motion-reduce:animate-none"
              />
            )}

            {loading ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <ProviderLogin
          mode="login"
          disabled={loading}
        />

        <p className="!m-0 break-words text-center text-sm leading-relaxed text-neutral-500">
          Don't have an account?{" "}

          <Link
            to="/register"
            className="font-semibold !text-orange-600 no-underline hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-500"
          >
            Register now
          </Link>
        </p>

        <div className="flex min-w-0 items-center justify-center gap-1.5 text-center text-xs text-neutral-400">
          <LockIcon />

          <span>
            Authorized restaurant staff only
          </span>
        </div>
      </div>
    </AuthLayout>
  );
}

function EyeIcon({
  visible,
}: {
  visible: boolean;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-5 w-5 shrink-0"
    >
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />

      <circle cx="12" cy="12" r="3" />

      {!visible && (
        <path d="m3 3 18 18" />
      )}
    </svg>
  );
}

function LockIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-3.5 w-3.5 shrink-0"
    >
      <rect
        x="5"
        y="10"
        width="14"
        height="11"
        rx="2"
      />

      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

export default Login;