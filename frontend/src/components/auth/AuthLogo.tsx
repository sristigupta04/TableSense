import { env } from "../../config/env";

interface AuthLogoProps {
  className?: string;
  showName?: boolean;
}

function AuthLogo({
  className = "",
  showName = true,
}: AuthLogoProps) {
  return (
    <div
      className={`inline-flex items-center justify-center gap-3 ${className}`}
      role="img"
      aria-label={env.APP_NAME}
    >
      <div
        className="
          flex h-11 w-11 shrink-0 items-center
          justify-center rounded-xl bg-brand-500
          text-white shadow-brand
        "
      >
        <svg
          className="h-6 w-6"
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
        >
          <rect x="2" y="2" width="9" height="9" rx="2" />
          <rect x="13" y="2" width="9" height="9" rx="2" />
          <rect x="2" y="13" width="9" height="9" rx="2" />
          <rect x="13" y="13" width="9" height="9" rx="2" />
        </svg>
      </div>

      {showName && (
        <span className="font-sans text-2xl font-bold tracking-tight text-heading">
          {env.APP_NAME}
        </span>
      )}
    </div>
  );
}

export default AuthLogo;
export { AuthLogo };
export type { AuthLogoProps };