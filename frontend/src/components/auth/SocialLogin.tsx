import Button from "../ui/Button";

interface SocialLoginProps {
  onGoogleLogin?: () => void;
  onAppleLogin?: () => void;
  loading?: boolean;
  disabled?: boolean;
}

function SocialLogin({
  onGoogleLogin,
  onAppleLogin,
  loading = false,
  disabled = false,
}: SocialLoginProps) {
  const isDisabled = loading || disabled;
  const hasGoogle = Boolean(onGoogleLogin);
  const hasApple = Boolean(onAppleLogin);

  if (!hasGoogle && !hasApple) return null;

  const hasMultipleProviders = hasGoogle && hasApple;

  return (
    <div className="mt-5 flex w-full min-w-0 flex-col gap-4 sm:mt-6">
      <div className="flex items-center gap-3">
        <span
          className="h-px flex-1 bg-neutral-200"
          aria-hidden="true"
        />

        <span className="shrink-0 text-xs text-muted">
          Or continue with
        </span>

        <span
          className="h-px flex-1 bg-neutral-200"
          aria-hidden="true"
        />
      </div>

      <div
        className={`grid w-full grid-cols-1 gap-3 ${
          hasMultipleProviders ? "sm:grid-cols-2" : ""
        }`}
        aria-busy={loading}
      >
        {hasGoogle && (
          <Button
            type="button"
            variant="outline"
            size="lg"
            fullWidth
            disabled={isDisabled}
            onClick={onGoogleLogin}
            leftIcon={<GoogleIcon />}
          >
            {hasMultipleProviders ? "Google" : "Continue with Google"}
          </Button>
        )}

        {hasApple && (
          <Button
            type="button"
            variant="outline"
            size="lg"
            fullWidth
            disabled={isDisabled}
            onClick={onAppleLogin}
            leftIcon={<AppleIcon />}
          >
            {hasMultipleProviders ? "Apple" : "Continue with Apple"}
          </Button>
        )}
      </div>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg
      className="h-5 w-5 shrink-0"
      viewBox="0 0 48 48"
      aria-hidden="true"
    >
      <path
        fill="#4285F4"
        d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15z"
      />

      <path
        fill="#34A853"
        d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4.1 1.9-6.9 1.9-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44z"
      />

      <path
        fill="#FBBC05"
        d="M12.6 27.5a12 12 0 0 1 0-7V15.2H5.8a20 20 0 0 0 0 17.6l6.8-5.3z"
      />

      <path
        fill="#EA4335"
        d="M24 12.1c3 0 5.7 1 7.8 3.1l5.8-5.8A19.2 19.2 0 0 0 24 4 20 20 0 0 0 5.8 15.2l6.8 5.3c1.6-4.8 6.1-8.4 11.4-8.4z"
      />
    </svg>
  );
}

function AppleIcon() {
  return (
    <svg
      className="h-5 w-5 shrink-0"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M17.1 12.3c0-2.1 1.7-3.1 1.8-3.2-1-1.5-2.6-1.7-3.2-1.7-1.4-.2-2.7.8-3.4.8-.7 0-1.8-.8-3-.8-1.5 0-2.9.9-3.7 2.2-1.6 2.8-.4 6.9 1.1 9.1.8 1.1 1.7 2.3 2.9 2.2 1.2 0 1.6-.7 3-.7s1.8.7 3.1.7c1.3 0 2.1-1.1 2.8-2.2.9-1.3 1.3-2.7 1.3-2.7-.1 0-2.7-1-2.7-3.7zM14.8 5.9c.6-.8 1-1.8.9-2.9-.9 0-2 .6-2.7 1.4-.6.7-1.1 1.7-1 2.8 1.1.1 2.1-.5 2.8-1.3z" />
    </svg>
  );
}

export default SocialLogin;
export { SocialLogin };
export type { SocialLoginProps };