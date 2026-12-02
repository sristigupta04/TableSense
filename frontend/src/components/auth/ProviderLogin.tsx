import { useEffect, useRef, useState } from "react";

import { api } from "../../api";
import SocialLogin from "./SocialLogin";

export const OAUTH_STORAGE_KEY = "tablesense.oauth.verifier";

interface ProviderStatus {
  google: boolean;
  apple: boolean;
}

interface ConnectedAccounts {
  google?: {
    connected: boolean;
    connected_at: string;
  };
}

interface ProviderLoginProps {
  mode?: "login" | "link";
  disabled?: boolean;
}

interface GoogleAuthResponse {
  authorization_url: string;
}

export default function ProviderLogin({
  mode = "login",
  disabled = false,
}: ProviderLoginProps) {
  const [available, setAvailable] = useState(false);
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submitting = useRef(false);

  const isDisabled =
    disabled || loading || busy || connected || !available;

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadProviders() {
      setLoading(true);
      setAvailable(false);
      setConnected(false);
      setError("");

      try {
        const providers = await api<ProviderStatus>(
          "/api/oauth/providers",
          { signal: controller.signal }
        );

        if (!active) return;

        if (mode === "link") {
          const accounts = await api<ConnectedAccounts>(
            "/api/oauth/connections",
            { signal: controller.signal }
          );

          if (!active) return;

          setConnected(Boolean(accounts.google?.connected));
        }

        setAvailable(providers.google);
      } catch {
        if (!active || controller.signal.aborted) return;

        setError("Unable to load Google sign-in. Please try again.");
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadProviders();

    return () => {
      active = false;
      controller.abort();
    };
  }, [mode]);

  async function handleGoogleLogin() {
    if (submitting.current || isDisabled) return;

    submitting.current = true;
    setBusy(true);
    setError("");

    const controller = new AbortController();

    const timeout = window.setTimeout(
      () => controller.abort(),
      15000
    );

    try {
      const bytes = crypto.getRandomValues(new Uint8Array(32));

      const verifier = Array.from(bytes, (byte) =>
        byte.toString(16).padStart(2, "0")
      ).join("");

      sessionStorage.setItem(OAUTH_STORAGE_KEY, verifier);

      const response = await api<GoogleAuthResponse>(
        "/api/oauth/google/start",
        {
          method: "POST",
          body: { mode, verifier },
          signal: controller.signal,
        }
      );

      const authorizationUrl = new URL(
        response.authorization_url
      );

      // Only redirect to Google's official HTTPS endpoint.
      if (
        authorizationUrl.protocol !== "https:" ||
        authorizationUrl.hostname !== "accounts.google.com" ||
        authorizationUrl.username ||
        authorizationUrl.password ||
        authorizationUrl.port
      ) {
        throw new Error("Invalid authorization URL.");
      }

      window.location.assign(authorizationUrl.href);
    } catch {
      try {
        sessionStorage.removeItem(OAUTH_STORAGE_KEY);
      } catch {
        // Browser storage may be unavailable.
      }

      setError(
        controller.signal.aborted
          ? "The request timed out. Please try again."
          : "Unable to continue with Google. Please try again."
      );

      setBusy(false);
      submitting.current = false;
    } finally {
      window.clearTimeout(timeout);
    }
  }

  if (mode === "link") {
    const connectionStatus = loading
      ? "Checking connection..."
      : connected
        ? "Your Google account is connected."
        : available
          ? "Connect your Google account for easier sign-in."
          : "Google sign-in is currently unavailable.";

    return (
      <section className="w-full min-w-0 rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5 lg:p-6">
        <h2 className="!m-0 text-base font-semibold text-heading sm:text-lg">
          Connected Accounts
        </h2>

        <p className="!mb-0 !mt-2 text-sm leading-relaxed text-muted">
          Manage the accounts connected to your TableSense profile.
        </p>

        <div className="mt-5 flex flex-col gap-4 border-t border-neutral-200 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            <p className="!m-0 text-sm font-semibold text-heading">
              Google
            </p>

            <p
              aria-live="polite"
              className="!mb-0 !mt-1 text-xs leading-relaxed text-muted"
            >
              {connectionStatus}
            </p>
          </div>

          {connected ? (
            <span className="inline-flex self-start rounded-lg bg-green-50 px-3 py-2 text-xs font-medium text-green-700 sm:self-auto">
              Connected
            </span>
          ) : (
            <button
              type="button"
              disabled={isDisabled}
              onClick={() => void handleGoogleLogin()}
              className="!m-0 min-h-11 w-full shrink-0 !rounded-lg !border !border-solid !border-neutral-200 !bg-white !px-4 !py-2.5 text-sm font-medium !text-neutral-700 !shadow-none transition-colors hover:!bg-neutral-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none sm:w-auto"
            >
              {loading
                ? "Checking..."
                : busy
                  ? "Connecting..."
                  : available
                    ? "Connect Google"
                    : "Unavailable"}
            </button>
          )}
        </div>

        {error && (
          <p
            role="alert"
            className="!mb-0 !mt-4 break-words text-xs leading-relaxed text-red-600"
          >
            {error}
          </p>
        )}
      </section>
    );
  }

  return (
    <div className="flex w-full min-w-0 flex-col gap-3">
      <SocialLogin
        loading={loading || busy}
        disabled={disabled || !available}
        onGoogleLogin={
          available
            ? () => void handleGoogleLogin()
            : undefined
        }
      />

      {error && (
        <div
          role="alert"
          className="break-words rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-center text-xs leading-relaxed text-red-600"
        >
          {error}
        </div>
      )}
    </div>
  );
}