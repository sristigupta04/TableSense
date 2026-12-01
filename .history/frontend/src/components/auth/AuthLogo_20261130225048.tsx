import { env } from "../../config/env";

interface AuthLogoProps {
  className?: string;
  showName?: boolean;
}

export default function AuthLogo({
  className = "",
  showName = true,
}: AuthLogoProps) {
  return (
    <div
      className={`auth-brand ${className}`.trim()}
      role="img"
      aria-label={env.APP_NAME}
    >
      <div className="auth-brand__icon">
        <svg
          width="26"
          height="26"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="3" y="3" width="7" height="7" rx="2" />
          <rect x="14" y="3" width="7" height="7" rx="2" />
          <rect x="3" y="14" width="7" height="7" rx="2" />
          <rect x="14" y="14" width="7" height="7" rx="2" />
        </svg>
      </div>

      {showName && (
        <span className="auth-brand__name">
          {env.APP_NAME}
        </span>
      )}
    </div>
  );
}

export { AuthLogo };
export type { AuthLogoProps };