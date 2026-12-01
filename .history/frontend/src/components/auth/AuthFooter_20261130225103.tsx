import { env } from "../../config/env";

interface AuthFooterProps {
  className?: string;
}

export default function AuthFooter({
  className = "",
}: AuthFooterProps) {
  const currentYear = new Date().getFullYear();

  return (
    <footer className={`auth-layout__footer ${className}`.trim()}>
      <p>
        © {currentYear} {env.APP_NAME}. All rights reserved.
      </p>

      <span>
        Powered by intelligent restaurant technology.
      </span>
    </footer>
  );
}

export { AuthFooter };
export type { AuthFooterProps };