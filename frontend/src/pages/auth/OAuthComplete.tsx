import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { api, getToken, setToken } from "../../api";

import AuthLogo from "../../components/auth/AuthLogo";
import AuthFooter from "../../components/auth/AuthFooter";

import {
  OAUTH_STORAGE_KEY,
} from "../../components/auth/ProviderLogin";

import { getDefaultRoute } from "../../config/navigation";

interface OAuthResult {
  ok: boolean;
  mode: "login" | "link";
  token?: string;
  username?: string;
  role?: "manager" | "waiter";
}

const REQUEST_TIMEOUT = 15000;

function readCallback() {
  const params = new URLSearchParams(
    window.location.hash.slice(1)
  );

  return {
    ticket: params.get("ticket") || "",
    error: params.get("error") || "",
  };
}

function clearVerifier() {
  try {
    sessionStorage.removeItem(OAUTH_STORAGE_KEY);
  } catch {
    // Browser storage may be unavailable.
  }
}

function getVerifier(): string | null {
  try {
    return sessionStorage.getItem(OAUTH_STORAGE_KEY);
  } catch {
    return null;
  }
}

function isValidLoginResponse(result: OAuthResult) {
  return (
    result.mode === "login" &&
    typeof result.token === "string" &&
    result.token.trim().length > 0 &&
    typeof result.username === "string" &&
    result.username.trim().length > 0 &&
    (
      result.role === "manager" ||
      result.role === "waiter"
    )
  );
}

export default function OAuthComplete() {
  const [callback] = useState(readCallback);

  const [loading, setLoading] = useState(false);

  const [error, setError] = useState(
    callback.error
      ? "Google authentication could not be completed. Please try again."
      : ""
  );

  const submitting = useRef(false);
  const mountedRef = useRef(false);

  const requestController =
    useRef<AbortController | null>(null);

  const isAuthenticated = Boolean(getToken());

  const returnPath = isAuthenticated
    ? "/account/security"
    : "/login";

  const hasError = Boolean(
    error || !callback.ticket
  );

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;

      requestController.current?.abort();
      requestController.current = null;
    };
  }, []);

  // Keep the temporary authorization ticket out of the URL.
  useEffect(() => {
    const url =
      window.location.pathname +
      window.location.search;

    window.history.replaceState(
      window.history.state,
      "",
      url
    );

    if (callback.error || !callback.ticket) {
      clearVerifier();
    }
  }, [callback.error, callback.ticket]);

  async function completeAuthentication() {
    if (
      submitting.current ||
      loading ||
      hasError ||
      !callback.ticket ||
      !mountedRef.current
    ) {
      return;
    }

    submitting.current = true;

    setLoading(true);
    setError("");

    const controller = new AbortController();

    requestController.current = controller;

    let timedOut = false;
    let redirecting = false;

    const timeout = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, REQUEST_TIMEOUT);

    try {
      const verifier = getVerifier();

      if (!verifier) {
        throw new Error(
          "Your authentication session has expired. Please sign in again."
        );
      }

      const result = await api<OAuthResult>(
        "/api/oauth/finish",
        {
          method: "POST",
          body: {
            ticket: callback.ticket,
            verifier,
          },
          signal: controller.signal,
        }
      );

      if (
        !mountedRef.current ||
        requestController.current !== controller
      ) {
        return;
      }

      if (controller.signal.aborted) {
        throw new Error(
          "Authentication timed out. Please sign in again."
        );
      }

      if (result?.ok !== true) {
        throw new Error(
          "Google authentication could not be completed."
        );
      }

      if (result.mode === "link") {
        if (!getToken()) {
          throw new Error(
            "Your session has expired. Please sign in again."
          );
        }

        clearVerifier();

        redirecting = true;

        window.location.replace(
          "/account/security"
        );

        return;
      }

      if (!isValidLoginResponse(result)) {
        throw new Error(
          "Unable to verify your account."
        );
      }

      const { token, role } = result;

      if (
        !token ||
        (role !== "manager" && role !== "waiter")
      ) {
        throw new Error(
          "Unable to verify your account."
        );
      }

      setToken(token);

      if (getToken() !== token) {
        throw new Error(
          "Unable to save your authentication session."
        );
      }

      clearVerifier();

      // Reload the AuthProvider with the confirmed session.
      redirecting = true;

      window.location.replace(
        getDefaultRoute(role)
      );
    } catch (err) {
      if (!mountedRef.current) return;

      clearVerifier();

      redirecting = false;

      setError(
        timedOut
          ? "Authentication timed out. Please sign in again."
          : err instanceof Error &&
              err.message.trim()
            ? err.message
            : "Unable to complete Google authentication."
      );
    } finally {
      window.clearTimeout(timeout);

      if (
        requestController.current === controller
      ) {
        requestController.current = null;
      }

      submitting.current = false;

      if (
        mountedRef.current &&
        !redirecting
      ) {
        setLoading(false);
      }
    }
  }

  function handleReturn() {
    if (loading) return;

    clearVerifier();
  }

  return (
    <main
      className="
        !m-0 flex min-h-screen min-h-[100dvh]
        w-full min-w-0 !max-w-none
        items-center justify-center
        bg-[#f8f9fb] !px-4 !py-6
        sm:!px-6 sm:!py-10
      "
    >
      <section
        aria-busy={loading}
        className="
          w-full min-w-0 max-w-md
          rounded-2xl border border-neutral-200
          bg-white p-5 shadow-card
          sm:rounded-3xl sm:p-8
        "
      >
        <header className="flex min-w-0 flex-col items-center text-center">
          <AuthLogo />

          <div className="mt-6 flex h-12 w-12 items-center justify-center rounded-xl border border-neutral-200 bg-white">
            <GoogleIcon />
          </div>

          <h1 className="!mb-0 !mt-4 break-words text-xl font-semibold tracking-tight text-heading sm:text-2xl">
            {hasError
              ? "Authentication unsuccessful"
              : "Continue with Google"}
          </h1>

          <p className="!mb-0 !mt-2 text-sm leading-relaxed text-muted">
            {hasError
              ? "Please return and try again."
              : "Complete authentication to continue to TableSense."}
          </p>
        </header>

        <div className="mt-6 min-w-0">
          {hasError ? (
            <div
              role="alert"
              className="flex min-w-0 items-start gap-3 rounded-xl border border-red-100 bg-red-50 p-4"
            >
              <span className="shrink-0 text-red-600">
                <AlertIcon />
              </span>

              <p className="!m-0 min-w-0 break-words text-sm leading-relaxed text-red-700">
                {error ||
                  "The authorization request is missing or expired."}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <button
                type="button"
                disabled={loading}
                onClick={() =>
                  void completeAuthentication()
                }
                className="
                  !m-0 inline-flex !min-h-[48px]
                  !w-full min-w-0 items-center
                  justify-center gap-2
                  !rounded-button !border-0
                  !bg-brand-500 !px-4 !py-3
                  text-sm font-medium !text-white
                  !shadow-none transition-colors
                  enabled:hover:!bg-brand-600
                  focus-visible:outline
                  focus-visible:outline-2
                  focus-visible:outline-offset-2
                  focus-visible:outline-brand-500
                  disabled:cursor-not-allowed
                  disabled:opacity-60
                  motion-reduce:transition-none
                "
              >
                {loading && (
                  <span
                    aria-hidden="true"
                    className="
                      h-4 w-4 shrink-0 animate-spin
                      rounded-full border-2
                      border-solid border-white/40
                      border-t-white
                      motion-reduce:animate-none
                    "
                  />
                )}

                <span className="min-w-0 break-words text-center">
                  {loading
                    ? "Verifying your account..."
                    : "Continue to TableSense"}
                </span>
              </button>

              {loading && (
                <p
                  role="status"
                  className="!m-0 text-center text-xs leading-relaxed text-muted"
                >
                  Please keep this page open while your
                  account is being verified.
                </p>
              )}
            </div>
          )}
        </div>

        {!loading && (
          <div className="mt-5 text-center">
            <Link
              to={returnPath}
              onClick={handleReturn}
              className="
                inline-flex items-center gap-2
                text-sm font-medium
                !text-brand-600 !no-underline
                hover:underline
                focus-visible:outline
                focus-visible:outline-2
                focus-visible:outline-offset-2
                focus-visible:outline-brand-500
              "
            >
              <ArrowLeftIcon />

              {isAuthenticated
                ? "Return to Account Security"
                : "Back to sign in"}
            </Link>
          </div>
        )}

        <div className="mt-6 border-t border-neutral-100 pt-5">
          <AuthFooter />
        </div>
      </section>
    </main>
  );
}

function GoogleIcon() {
  return (
    <svg
      viewBox="0 0 48 48"
      className="h-6 w-6 shrink-0"
      aria-hidden="true"
    >
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"
      />

      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.24 5.48-4.75 7.18l7.73 6C44.43 38.03 46.98 31.88 46.98 24.55Z"
      />

      <path
        fill="#FBBC05"
        d="M10.53 28.59A14.41 14.41 0 0 1 9.75 24c0-1.59.28-3.13.77-4.59l-7.98-6.19A23.87 23.87 0 0 0 0 24c0 3.87.93 7.53 2.56 10.78l7.97-6.19Z"
      />

      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.15 1.45-4.92 2.3-8.18 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z"
      />
    </svg>
  );
}

function AlertIcon() {
  return (
    <svg
      className="h-5 w-5 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v6M12 17h.01" />
    </svg>
  );
}

function ArrowLeftIcon() {
  return (
    <svg
      className="h-4 w-4 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m12 19-7-7 7-7M5 12h14" />
    </svg>
  );
}