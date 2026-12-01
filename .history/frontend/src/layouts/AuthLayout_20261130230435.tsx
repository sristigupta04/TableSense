import type { ReactNode } from "react";
import { Outlet } from "react-router-dom";

import AuthLogo from "../components/auth/AuthLogo";
import AuthFooter from "../components/auth/AuthFooter";
import FoodCollage from "../components/auth/FoodCollage";

interface AuthLayoutProps {
  children?: ReactNode;
}

function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <main
      className="
        grid min-h-screen min-h-[100dvh]
        w-full grid-cols-1 bg-white
        lg:grid-cols-2
      "
    >
      <section
        className="
          flex min-h-screen min-h-[100dvh]
          min-w-0 flex-col
          px-6 py-4
          sm:px-10 sm:py-6
          lg:px-12
          xl:px-16
        "
      >
        <header className="flex justify-center py-5 sm:py-8">
          <AuthLogo />
        </header>

        <div
          className="
            flex flex-1 items-center
            justify-center py-8 sm:py-10
          "
        >
          <div
            className="
              w-full max-w-[440px]
              animate-slide-up
              motion-reduce:animate-none
            "
          >
            {children ?? <Outlet />}
          </div>
        </div>

        <AuthFooter />
      </section>

      <FoodCollage />
    </main>
  );
}

export default AuthLayout;
export { AuthLayout };
export type { AuthLayoutProps };