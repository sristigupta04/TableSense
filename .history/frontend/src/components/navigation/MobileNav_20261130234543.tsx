import { useEffect, useRef } from "react";

import Sidebar from "./Sidebar";

interface MobileNavProps {
  open: boolean;
  onClose: () => void;
}

function MobileNav({ open, onClose }: MobileNavProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    }

    if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Prevent background scrolling while navigation is open.
  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  // Close mobile navigation when switching to desktop.
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");

    function handleResize() {
      if (desktop.matches && open) {
        onClose();
      }
    }

    handleResize();

    desktop.addEventListener("change", handleResize);

    return () => {
      desktop.removeEventListener("change", handleResize);
    };
  }, [open, onClose]);

  return (
    <dialog
      ref={dialogRef}
      aria-label="Mobile navigation"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
      className="
        fixed inset-0 m-0 h-full max-h-none
        w-full max-w-none overflow-hidden
        border-0 bg-transparent p-0
        backdrop:bg-black/50
        backdrop:backdrop-blur-sm
        lg:hidden
      "
    >
      {open && (
        <div
          className="
            relative flex h-full h-[100dvh]
            w-[280px] max-w-[85vw] flex-col
            overflow-hidden bg-white shadow-panel
            animate-[mobileDrawerIn_250ms_ease-out]
            motion-reduce:animate-none
          "
        >
          {/* Drawer close button */}
          <button
            type="button"
            autoFocus
            aria-label="Close navigation menu"
            title="Close navigation"
            onClick={onClose}
            className="
              absolute right-3 top-3 z-10
              flex h-8 w-8 cursor-pointer
              items-center justify-center
              rounded-lg border-0 bg-surface
              text-neutral-600 transition-colors
              hover:bg-brand-50 hover:text-brand-700
              motion-reduce:transition-none
            "
          >
            <CloseIcon />
          </button>

          {/* Reuse the existing role-based sidebar */}
          <Sidebar
            defaultCollapsed={false}
            onNavigate={onClose}
            className="
              !static !h-full !w-full
              !border-0 !transition-none
            "
          />
        </div>
      )}

      <style>{`
        @keyframes mobileDrawerIn {
          from {
            transform: translateX(-100%);
          }

          to {
            transform: translateX(0);
          }
        }
      `}</style>
    </dialog>
  );
}

function CloseIcon() {
  return (
    <svg
      className="h-5 w-5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="m6 6 12 12M18 6 6 18" />
    </svg>
  );
}

export default MobileNav;
export { MobileNav };
export type { MobileNavProps };