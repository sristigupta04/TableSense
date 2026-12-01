import { env } from "../../config/env";

interface AuthFooterProps {
  className?: string;
}

function AuthFooter({
  className = "",
}: AuthFooterProps) {
  const currentYear = new Date().getFullYear();

  return (
    <footer
      className={`
        flex w-full flex-col items-center gap-1.5
        px-4 py-5 text-center
        ${className}
      `}
    >
      <p className="m-0 text-xs font-medium text-muted">
        &copy; {currentYear} {env.APP_NAME}. All rights reserved.
      </p>

      <span className="text-xs leading-relaxed text-neutral-500">
        Powered by intelligent restaurant technology.
      </span>
    </footer>
  );
}

export default AuthFooter;
export { AuthFooter };
export type { AuthFooterProps };