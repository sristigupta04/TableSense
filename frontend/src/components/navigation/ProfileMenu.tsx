import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { useAuth } from "../../hooks/useAuth";
import { getDefaultRoute } from "../../config/navigation";
import ConfirmDialog from "../common/ConfirmDialog";

interface ProfileMenuProps {
  open: boolean;
  onClose: () => void;
  className?: string;
}

function ProfileMenu({
  open,
  onClose,
  className = "",
}: ProfileMenuProps) {
  const { user, logout, authEnabled } = useAuth();
  const navigate = useNavigate();

  const menuRef = useRef<HTMLDivElement>(null);
  const [confirmLogout, setConfirmLogout] = useState(false);

  useEffect(() => {
    if (!open || confirmLogout) return;

    function handleOutsideClick(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !menuRef.current?.contains(event.target)
      ) {
        onClose();
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    document.addEventListener(
      "pointerdown",
      handleOutsideClick
    );

    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener(
        "pointerdown",
        handleOutsideClick
      );

      document.removeEventListener(
        "keydown",
        handleEscape
      );
    };
  }, [open, onClose, confirmLogout]);

  if (!user) return null;

  const isManager = user.role === "manager";

  async function handleLogout() {
    await logout();
    setConfirmLogout(false);
    onClose();

    navigate("/login", { replace: true });
  }

  const itemClassName = `
    flex min-h-[44px] w-full items-center gap-3
    rounded-lg border-0 bg-transparent px-3 py-2.5
    text-left text-sm font-medium text-neutral-600
    no-underline transition-colors
    hover:bg-surface hover:text-heading
    motion-reduce:transition-none
  `;

  return (
    <>
      {open && (
        <div
          ref={menuRef}
          aria-label="Account options"
          className={`
            absolute right-0 top-full z-50 mt-3
            w-[280px] max-w-[calc(100vw-32px)]
            overflow-hidden rounded-card
            border border-solid border-neutral-200
            bg-white shadow-panel animate-fade-in
            motion-reduce:animate-none
            ${className}
          `}
        >
          {/* Account information */}
          <div className="p-4">
            <div className="flex items-center gap-3">
              <div
                className="
                  flex h-12 w-12 shrink-0 items-center
                  justify-center rounded-full bg-brand-100
                  text-lg font-bold uppercase text-brand-700
                "
              >
                {user.username.charAt(0) || "U"}
              </div>

              <div className="min-w-0 flex-1">
                <p className="m-0 truncate text-sm font-semibold text-heading">
                  {user.username}
                </p>

                <p className="mb-0 mt-1 text-xs text-muted">
                  {isManager
                    ? "Restaurant administrator"
                    : "Restaurant staff"}
                </p>
              </div>
            </div>

            <span
              className="
                mt-4 inline-flex rounded-full
                bg-brand-50 px-3 py-1
                text-xs font-semibold capitalize
                text-brand-700
              "
            >
              {user.role}
            </span>
          </div>

          <div className="h-px bg-neutral-200" />

          {/* Account navigation */}
          <nav
            aria-label="Account navigation"
            className="flex flex-col gap-1 p-2"
          >
            <Link
              to={getDefaultRoute(user.role)}
              onClick={onClose}
              className={itemClassName}
            >
              <MenuIcon name="dashboard" />
              <span>{isManager ? "Dashboard" : "Waiter Dashboard"}</span>
            </Link>

            <Link to="/profile" onClick={onClose} className={itemClassName}>
              <MenuIcon name="profile" /><span>My Profile</span>
            </Link>
            <Link to="/account/activity" onClick={onClose} className={itemClassName}>
              <MenuIcon name="history" /><span>Account Activity</span>
            </Link>
            <Link to="/account/security" onClick={onClose} className={itemClassName}>
              <MenuIcon name="shield" /><span>Security</span>
            </Link>
            {isManager && (
              <Link
                to="/settings"
                onClick={onClose}
                className={itemClassName}
              >
                <MenuIcon name="settings" />
                <span>Restaurant settings</span>
              </Link>
            )}
          </nav>

          {authEnabled && (
            <>
              <div className="h-px bg-neutral-200" />

              <div className="p-2">
                <button
                  type="button"
                  onClick={() => setConfirmLogout(true)}
                  className="
                    flex min-h-[44px] w-full
                    cursor-pointer items-center gap-3
                    rounded-lg border-0 bg-transparent
                    px-3 py-2.5 text-left text-sm
                    font-semibold text-red-600
                    transition-colors hover:bg-red-50
                    motion-reduce:transition-none
                  "
                >
                  <MenuIcon name="logout" />
                  <span>Sign out</span>
                </button>
              </div>
            </>
          )}

          <div className="bg-surface px-4 py-3">
            <p className="m-0 text-center text-[11px] text-muted">
              TableSense Restaurant Intelligence
            </p>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmLogout}
        title="Sign out of TableSense?"
        message="Your current session will end. You can sign in again whenever you need to access your restaurant workspace."
        confirmText="Sign out"
        cancelText="Stay signed in"
        variant="danger"
        onConfirm={handleLogout}
        onCancel={() => setConfirmLogout(false)}
      />
    </>
  );
}

function MenuIcon({
  name,
}: {
  name: "dashboard" | "settings" | "logout" | "profile" | "history" | "shield";
}) {
  const icons = {
    profile: <><circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></>,
    history: <><path d="M3 12a9 9 0 1 1 3 7M3 4v8h8"/><path d="M12 7v5l3 2"/></>,
    shield: <><path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Z"/><path d="m8 12 3 3 5-6"/></>,
    dashboard: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </>
    ),

    settings: (
      <>
        <path d="M4 6h16M4 12h16M4 18h16" />
        <circle cx="8" cy="6" r="2" fill="currentColor" />
        <circle cx="16" cy="12" r="2" fill="currentColor" />
        <circle cx="10" cy="18" r="2" fill="currentColor" />
      </>
    ),

    logout: (
      <>
        <path d="M10 17l5-5-5-5" />
        <path d="M15 12H3" />
        <path d="M14 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5" />
      </>
    ),
  };

  return (
    <svg
      className="h-5 w-5 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {icons[name]}
    </svg>
  );
}

export default ProfileMenu;
export { ProfileMenu };
export type { ProfileMenuProps };