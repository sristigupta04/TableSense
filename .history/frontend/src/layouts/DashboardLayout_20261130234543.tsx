import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Outlet, useLocation } from "react-router-dom";

import Sidebar from "../components/navigation/Sidebar";
import Navbar from "../components/navigation/Navbar";
import MobileNav from "../components/navigation/MobileNav";
import Breadcrumb from "../components/navigation/Breadcrumb";
import ProfileMenu from "../components/navigation/ProfileMenu";

interface DashboardLayoutProps {
  children?: ReactNode;
  notificationCount?: number;
  onNotificationsClick?: () => void;
}

function DashboardLayout({
  children,
  notificationCount = 0,
  onNotificationsClick,
}: DashboardLayoutProps) {
  const { pathname } = useLocation();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  // Close navigation overlays whenever the page changes.
  useEffect(() => {
    setMobileNavOpen(false);
    setProfileOpen(false);
  }, [pathname]);

  function openMobileNavigation() {
    setProfileOpen(false);
    setMobileNavOpen(true);
  }

  function toggleProfileMenu() {
    setMobileNavOpen(false);
    setProfileOpen((current) => !current);
  }

  function handleNotifications() {
    setProfileOpen(false);
    onNotificationsClick?.();
  }

  return (
    <div
      className="
        flex min-h-screen w-full
        bg-surface font-sans text-heading
      "
    >
      {/* Desktop sidebar */}
      <div className="sticky top-0 hidden h-screen shrink-0 lg:block">
        <Sidebar />
      </div>

      {/* Mobile navigation drawer */}
      <MobileNav
        open={mobileNavOpen}
        onClose={() => setMobileNavOpen(false)}
      />

      {/* Main workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="sticky top-0 z-30">
          <Navbar
            notificationCount={notificationCount}
            onMenuClick={openMobileNavigation}
            onNotificationsClick={
              onNotificationsClick
                ? handleNotifications
                : undefined
            }
            onProfileClick={toggleProfileMenu}
          />

          <div className="relative mx-4 sm:mx-6 lg:mx-8">
            <ProfileMenu
              open={profileOpen}
              onClose={() => setProfileOpen(false)}
              className="!mt-2"
            />
          </div>
        </div>

        {/* Page content */}
        <main
          id="main-content"
          className="
            flex min-w-0 flex-1 flex-col
            px-4 py-5 sm:px-6 sm:py-6
            lg:px-8 lg:py-7
          "
        >
          <div
            className="
              mx-auto flex w-full max-w-[1600px]
              flex-1 flex-col
            "
          >
            <Breadcrumb className="mb-6" />

            <div
              className="
                min-w-0 flex-1 animate-fade-in
                motion-reduce:animate-none
              "
            >
              {children ?? <Outlet />}
            </div>
          </div>
        </main>

        {/* Workspace footer */}
        <footer
          className="
            border-0 border-t border-solid
            border-neutral-200 px-4 py-4
            sm:px-6 lg:px-8
          "
        >
          <div
            className="
              mx-auto flex w-full max-w-[1600px]
              flex-col items-center justify-between
              gap-2 sm:flex-row
            "
          >
            <p className="m-0 text-xs text-muted">
              © {new Date().getFullYear()} TableSense.
              All rights reserved.
            </p>

            <p className="m-0 text-xs text-muted">
              AI-Powered Restaurant Intelligence
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}

export default DashboardLayout;
export { DashboardLayout };
export type { DashboardLayoutProps };