import { useState } from "react";
import type { FormEvent } from "react";

import { useAuth } from "../../auth";
import AuthLayout from "../../layouts/AuthLayout";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import PasswordInput from "../../components/ui/PasswordInput";

export default function Login() {
  const { login } = useAuth();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (loading) return;

    setError("");

    if (!username.trim() || !password) {
      setError("Please enter your username and password.");
      return;
    }

    setLoading(true);

    try {
      await login(username.trim(), password);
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
      <div className="auth-page">
        <div className="auth-page__heading">
          <span className="auth-page__eyebrow">
            Restaurant management, simplified.
          </span>

          <h1>Welcome back!</h1>

          <p>
            Sign in to manage your restaurant and stay
            connected with your team.
          </p>
        </div>

        <form
          className="auth-form"
          onSubmit={handleSubmit}
          aria-busy={loading}
        >
          <Input
            label="Username or email"
            name="username"
            placeholder="Enter your username or email"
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
            disabled={loading}
            required
          />

          {error && (
            <div className="auth-form__error" role="alert">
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

        <div className="auth-page__support">
          <p>
            Don't have an account? Contact your restaurant
            administrator.
          </p>
        </div>

        <div className="auth-page__security">
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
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