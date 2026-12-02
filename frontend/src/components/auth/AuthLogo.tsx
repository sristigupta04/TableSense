import { env } from "../../config/env";

interface AuthLogoProps {
  className?: string;
  showName?: boolean;
}

function AuthLogo({ className = "", showName = true }: AuthLogoProps) {
  return (
    <div
      className={`inline-flex items-center justify-center gap-3 ${className}`}
      role="img"
      aria-label={env.APP_NAME}
    >
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-500 text-white">
        <svg
          className="h-6 w-6"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M3 2v7a4 4 0 0 0 8 0V2" />
          <path d="M7 2v20" />
          <path d="M21 2v20" />
          <path d="M21 2c-4 0-6 4-6 8v3h6" />
        </svg>
      </div>

      {showName && (
        <span className="text-2xl font-bold tracking-tight text-heading">
          {env.APP_NAME}
        </span>
      )}
    </div>
  );
}

export default AuthLogo;
export { AuthLogo };
export type { AuthLogoProps };