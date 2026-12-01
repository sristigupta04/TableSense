import type { ReactNode } from "react";
import { Outlet } from "react-router-dom";

import AuthLogo from "../components/auth/AuthLogo";
import FoodCollage from "../components/auth/FoodCollage";

interface AuthLayoutProps {
  children?: ReactNode;
  variant?: "login" | "register";
}

export function AuthLayout({
  children,
  variant = "login",
}: AuthLayoutProps) {
  const isRegister = variant === "register";

  return (
    <main className="!m-0 grid min-h-[100dvh] w-full !max-w-none grid-cols-1 bg-white !p-0 lg:grid-cols-2">
      <section
        className={`flex min-w-0 items-center justify-center px-6 py-6 sm:px-10 lg:px-12 ${
          isRegister ? "lg:order-2" : "lg:order-1"
        }`}
      >
        <div className="flex w-full max-w-[400px] flex-col gap-5">
          <header className="flex justify-center">
            <AuthLogo />
          </header>

          <div className="w-full">
            {children ?? <Outlet />}
          </div>

          <footer className="text-center">
            <p className="!m-0 text-xs text-neutral-400">
              © {new Date().getFullYear()} TableSense.
              All rights reserved.
            </p>
          </footer>
        </div>
      </section>

      <aside
        className={`relative hidden min-w-0 lg:block ${
          isRegister ? "lg:order-1" : "lg:order-2"
        }`}
      >
        <div className="absolute inset-4">
          <FoodCollage variant={variant} />
        </div>
      </aside>
    </main>
  );
}

export default AuthLayout;
export type { AuthLayoutProps };