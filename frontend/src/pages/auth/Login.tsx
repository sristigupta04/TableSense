import { useState, type FormEvent } from "react";

import { useAuth } from "../../auth";
import AuthLayout from "../../layouts/AuthLayout";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import PasswordInput from "../../components/ui/PasswordInput";

function Login() {
  const { login } = useAuth();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (loading) return;

    setError("");

    const cleanUsername = username.trim();

    if (!cleanUsername || !password) {
      setError("Please enter your username and password.");
      return;
    }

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
      setLoading(false);
    }
  }

  return (
    <AuthLayout>
      <div className="flex w-full flex-col gap-7">
        <div className="text-center">
          <p className="mb-3 text-xs font-semibold tracking-wide text-brand-700">
            Restaurant management, simplified.
          </p>

          <h1 className="m-0 text-3xl font-bold tracking-tight text-heading sm:text-4xl">
            Welcome back!
          </h1>

          <p className="mx-auto mb-0 mt-3 max-w-sm text-sm leading-relaxed text-muted">
            Sign in to manage your restaurant and stay
            connected with your team.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          aria-busy={loading}
          className="flex flex-col gap-5"
        >
          <Input
            label="Username"
            name="username"
            type="text"
            placeholder="Enter your username"
            autoComplete="username"
            value={username}
            onChange={(event) => {
              setUsername(event.target.value);
              setError("");
            }}
            disabled={loading}
            autoFocus
            required
          />

          <PasswordInput
            name="password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              setError("");
            }}
            autoComplete="current-password"
            disabled={loading}
            required
          />

          {error && (
            <div
              role="alert"
              className="
                rounded-input border border-solid
                border-red-200 bg-red-50
                px-4 py-3 text-sm leading-relaxed
                text-red-700
              "
            >
              {error}
            </div>
          )}

          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            loading={loading}
            loadingText="Signing in..."
          >
            Sign in
          </Button>
        </form>

        <p className="m-0 text-center text-sm leading-relaxed text-muted">
          Having trouble signing in?
          <span className="mt-1 block font-medium text-brand-700">
            Contact your restaurant administrator.
          </span>
        </p>

        <div className="flex items-center justify-center gap-2 text-xs text-muted">
          <svg
            className="h-4 w-4 shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="5" y="10" width="14" height="11" rx="2" />
            <path d="M8 10V7a4 4 0 0 1 8 0v3" />
            <path d="M12 14v3" />
          </svg>

          <span>Authorized restaurant staff only</span>
        </div>
      </div>
    </AuthLayout>
  );
}

export default Login;
export { Login };