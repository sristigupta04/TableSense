import type { ReactNode } from "react";

import AuthLogo from "../components/auth/AuthLogo";
import AuthFooter from "../components/auth/AuthFooter";
import FoodCollage from "../components/auth/FoodCollage";

export interface AuthLayoutProps {
  children: ReactNode;
  variant?: "login" | "register";
}

export function AuthLayout({
  children,
  variant = "login",
}: AuthLayoutProps) {
  return (
    <main className="min-h-screen min-h-[100dvh] w-full bg-white">
      <div className="grid min-h-screen min-h-[100dvh] grid-cols-1 lg:grid-cols-2">

        <section className="flex min-w-0 flex-col px-5 py-6 sm:px-10 lg:px-12">
          <header className="flex shrink-0 items-center">
            <AuthLogo />
          </header>

          <div className="flex flex-1 items-center justify-center py-8 sm:py-10">
            <div className="mx-auto w-full min-w-0 max-w-[420px]">
              {children}
            </div>
          </div>

          <footer className="shrink-0">
            <AuthFooter />
          </footer>
        </section>

        <aside className="relative hidden min-w-0 overflow-hidden bg-neutral-100 lg:block">
          <div className="sticky top-0 h-screen h-[100dvh] w-full overflow-hidden">
            <FoodCollage variant={variant} />
          </div>
        </aside>

      </div>
    </main>
  );
}

export default AuthLayout;