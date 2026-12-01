import {
  useEffect,
  useRef,
} from "react";

import { useLocation } from "react-router-dom";

import Sidebar from "./Sidebar";


interface MobileNavProps {
  open: boolean;
  onClose: () => void;
}


// Responsive mobile navigation drawer.

export function MobileNav({
  open,
  onClose,
}: MobileNavProps) {
  const dialogRef =
    useRef<HTMLDialogElement>(null);

  const location = useLocation();

  const previousLocation = useRef(
    location.key
  );

  const onCloseRef = useRef(onClose);


  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);


  // Synchronize the native dialog with React state.

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) {
      return;
    }

    if (open && !dialog.open) {
      dialog.showModal();
    }

    if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);


  // Automatically close after route navigation.

  useEffect(() => {
    if (previousLocation.current !== location.key) {
      previousLocation.current = location.key;

      onCloseRef.current();
    }
  }, [location.key]);


  // Prevent background scrolling.

  useEffect(() => {
    if (!open) {
      return;
    }

    const previousOverflow =
      document.body.style.overflow;

    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow =
        previousOverflow;
    };
  }, [open]);


  // Close the mobile drawer when switching
  // to a desktop-sized screen.

  useEffect(() => {
    if (!open) {
      return;
    }

    const mediaQuery = window.matchMedia(
      "(min-width: 1024px)"
    );

    function handleResize() {
      if (mediaQuery.matches) {
        onCloseRef.current();
      }
    }

    handleResize();

    mediaQuery.addEventListener(
      "change",
      handleResize
    );

    return () => {
      mediaQuery.removeEventListener(
        "change",
        handleResize
      );
    };
  }, [open]);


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
        fixed inset-y-0 left-0 right-auto
        m-0 h-[100dvh] max-h-none
        w-[min(320px,88vw)] max-w-none
        overflow-hidden border-0
        bg-white p-0 shadow-2xl

        backdrop:bg-neutral-950/50
        backdrop:backdrop-blur-sm

        lg:hidden
      "
    >

      <div
        className="
          relative flex h-full
          min-h-0 flex-col bg-white
        "
      >

        {/* Mobile drawer header */}

        <div
          className="
            flex shrink-0 items-center
            justify-between gap-3
            border-0 border-b border-solid
            border-neutral-200 px-4 py-3
          "
        >
          <span
            className="
              text-xs font-semibold uppercase
              tracking-wider text-neutral-500
            "
          >
            Navigation
          </span>

          <button
            type="button"

            autoFocus

            onClick={onClose}

            aria-label="Close navigation"

            className="
              flex h-9 w-9 cursor-pointer
              items-center justify-center
              rounded-lg border-0
              bg-neutral-100 text-neutral-600
              transition-colors
              hover:bg-orange-50
              hover:text-orange-600
              focus-visible:outline
              focus-visible:outline-2
              focus-visible:outline-orange-500
            "
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"

              viewBox="0 0 24 24"

              fill="none"

              stroke="currentColor"

              strokeWidth={1.8}

              strokeLinecap="round"

              aria-hidden="true"

              className="h-5 w-5"
            >
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>


        {/* Reuse the existing Sidebar.
            All navigation permissions, icons,
            profile information and logout
            behavior remain centralized. */}

        <div
          className="
            min-h-0 flex-1 overflow-hidden
          "
        >
          <Sidebar
            mobile
            collapsed={false}
            onNavigate={onClose}
            className="h-full !w-full !border-r-0"
          />
        </div>

      </div>
    </dialog>
  );
}


export default MobileNav;