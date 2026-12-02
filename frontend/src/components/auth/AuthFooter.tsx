import { env } from "../../config/env";

interface AuthFooterProps {
  className?: string;
}

function AuthFooter({ className = "" }: AuthFooterProps) {
  const currentYear = new Date().getFullYear();

  return (
    <footer
      className={`w-full px-4 py-5 text-center ${className}`}
    >
      <p className="text-xs leading-relaxed text-muted">
        &copy; {currentYear} {env.APP_NAME}. All rights reserved.
      </p>
    </footer>
  );
}

export default AuthFooter;
export { AuthFooter };
export type { AuthFooterProps };