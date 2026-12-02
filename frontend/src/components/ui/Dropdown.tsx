import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";

interface DropdownOption {
  value: string;
  label: string;
  icon?: ReactNode;
  description?: string;
  disabled?: boolean;
}

interface DropdownProps {
  options: DropdownOption[];
  value?: string;
  onChange: (value: string) => void;
  label?: string;
  placeholder?: string;
  disabled?: boolean;
  error?: string;
  className?: string;
}

function Dropdown({
  options,
  value,
  onChange,
  label,
  placeholder = "Select an option",
  disabled = false,
  error,
  className = "",
}: DropdownProps) {
  const id = useId();

  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [activeValue, setActiveValue] = useState<string | null>(
    null
  );

  const [placement, setPlacement] = useState<"top" | "bottom">(
    "bottom"
  );

  const [menuHeight, setMenuHeight] = useState(256);

  const open = isOpen && !disabled;

  const selected = options.find(
    (option) => option.value === value
  );

  const availableOptions = options.filter(
    (option) => !option.disabled
  );

  const activeIndex = options.findIndex(
    (option) =>
      option.value === activeValue && !option.disabled
  );

  const activeOption =
    activeIndex >= 0 ? options[activeIndex] : undefined;

  function closeDropdown() {
    setIsOpen(false);
    setActiveValue(null);
  }

  useEffect(() => {
    if (disabled) {
      setIsOpen(false);
      setActiveValue(null);
    }
  }, [disabled]);

  useEffect(() => {
    if (!open) return;

    function handleOutsidePointer(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !containerRef.current?.contains(event.target)
      ) {
        setIsOpen(false);
        setActiveValue(null);
      }
    }

    document.addEventListener(
      "pointerdown",
      handleOutsidePointer
    );

    return () => {
      document.removeEventListener(
        "pointerdown",
        handleOutsidePointer
      );
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;

    function updatePlacement() {
      const trigger = buttonRef.current;

      if (!trigger) return;

      const bounds = trigger.getBoundingClientRect();

      const viewportHeight =
        window.visualViewport?.height ?? window.innerHeight;

      const viewportTop =
        window.visualViewport?.offsetTop ?? 0;

      const viewportBottom = viewportTop + viewportHeight;

      const spaceBelow = Math.max(
        0,
        viewportBottom - bounds.bottom - 16
      );

      const spaceAbove = Math.max(
        0,
        bounds.top - viewportTop - 16
      );

      const shouldOpenAbove =
        spaceBelow < 256 && spaceAbove > spaceBelow;

      const availableSpace = shouldOpenAbove
        ? spaceAbove
        : spaceBelow;

      setPlacement(
        shouldOpenAbove ? "top" : "bottom"
      );

      setMenuHeight(
        Math.max(0, Math.min(256, availableSpace))
      );
    }

    updatePlacement();

    window.addEventListener("resize", updatePlacement);
    window.addEventListener("scroll", updatePlacement, true);

    window.visualViewport?.addEventListener(
      "resize",
      updatePlacement
    );

    window.visualViewport?.addEventListener(
      "scroll",
      updatePlacement
    );

    return () => {
      window.removeEventListener("resize", updatePlacement);
      window.removeEventListener(
        "scroll",
        updatePlacement,
        true
      );

      window.visualViewport?.removeEventListener(
        "resize",
        updatePlacement
      );

      window.visualViewport?.removeEventListener(
        "scroll",
        updatePlacement
      );
    };
  }, [open]);

  useEffect(() => {
    if (!open || activeIndex < 0) return;

    const list = listRef.current;

    const option = document.getElementById(
      `${id}-option-${activeIndex}`
    );

    if (!list || !option) return;

    const listBounds = list.getBoundingClientRect();
    const optionBounds = option.getBoundingClientRect();

    if (optionBounds.top < listBounds.top) {
      list.scrollTop -=
        listBounds.top - optionBounds.top;
    } else if (optionBounds.bottom > listBounds.bottom) {
      list.scrollTop +=
        optionBounds.bottom - listBounds.bottom;
    }
  }, [open, activeIndex, id, menuHeight]);

  function openDropdown(fromEnd = false) {
    if (disabled) return;

    const current = availableOptions.find(
      (option) => option.value === value
    );

    const initial = fromEnd
      ? availableOptions[availableOptions.length - 1]
      : current ?? availableOptions[0];

    setActiveValue(initial?.value ?? null);
    setIsOpen(true);
  }

  function selectOption(option: DropdownOption) {
    if (disabled || option.disabled) return;

    closeDropdown();

    if (option.value !== value) {
      onChange(option.value);
    }

    buttonRef.current?.focus();
  }

  function moveSelection(direction: 1 | -1) {
    if (availableOptions.length === 0) return;

    const currentIndex = availableOptions.findIndex(
      (option) => option.value === activeValue
    );

    if (currentIndex < 0) {
      const next = direction === 1
        ? availableOptions[0]
        : availableOptions[availableOptions.length - 1];

      setActiveValue(next.value);

      return;
    }

    const nextIndex =
      (
        currentIndex +
        direction +
        availableOptions.length
      ) % availableOptions.length;

    setActiveValue(
      availableOptions[nextIndex].value
    );
  }

  function handleKeyDown(
    event: KeyboardEvent<HTMLButtonElement>
  ) {
    if (disabled) return;

    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();

        if (open) {
          moveSelection(1);
        } else {
          openDropdown();
        }

        break;

      case "ArrowUp":
        event.preventDefault();

        if (open) {
          moveSelection(-1);
        } else {
          openDropdown(true);
        }

        break;

      case "Enter":
      case " ":
        event.preventDefault();

        if (event.repeat) return;

        if (!open) {
          openDropdown();
        } else if (activeOption) {
          selectOption(activeOption);
        }

        break;

      case "Escape":
        if (open) {
          event.preventDefault();
          event.stopPropagation();

          closeDropdown();
        }

        break;

      case "Home":
        if (open) {
          event.preventDefault();

          setActiveValue(
            availableOptions[0]?.value ?? null
          );
        }

        break;

      case "End":
        if (open) {
          event.preventDefault();

          setActiveValue(
            availableOptions[availableOptions.length - 1]
              ?.value ?? null
          );
        }

        break;

      case "Tab":
        closeDropdown();
        break;
    }
  }

  const triggerClass = [
    "flex min-h-[44px] w-full min-w-0 cursor-pointer",
    "items-center justify-between gap-3",
    "rounded-input border border-solid bg-white",
    "px-3 py-2.5 text-left text-sm sm:px-4",
    "transition-colors duration-150",
    "focus-visible:outline focus-visible:outline-2",
    "focus-visible:outline-offset-2 focus-visible:outline-brand-500",
    "disabled:cursor-not-allowed disabled:bg-neutral-100",
    "disabled:opacity-60 motion-reduce:transition-none",

    error
      ? "border-red-500"
      : open
        ? "border-brand-500 ring-2 ring-brand-100"
        : "border-neutral-200 enabled:hover:border-neutral-300",
  ].join(" ");

  return (
    <div
      ref={containerRef}
      className={`relative w-full min-w-0 max-w-full ${className}`}
      onBlur={(event) => {
        const nextTarget = event.relatedTarget;

        if (
          !nextTarget ||
          !event.currentTarget.contains(nextTarget)
        ) {
          closeDropdown();
        }
      }}
    >
      {label && (
        <label
          id={`${id}-label`}
          htmlFor={`${id}-trigger`}
          className="mb-2 block break-words text-sm font-medium text-heading"
        >
          {label}
        </label>
      )}

      <button
        ref={buttonRef}
        id={`${id}-trigger`}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={
          open ? `${id}-listbox` : undefined
        }
        aria-labelledby={
          label ? `${id}-label` : undefined
        }
        aria-label={
          !label ? placeholder : undefined
        }
        aria-invalid={Boolean(error)}
        aria-describedby={
          error ? `${id}-error` : undefined
        }
        aria-activedescendant={
          open && activeIndex >= 0
            ? `${id}-option-${activeIndex}`
            : undefined
        }
        disabled={disabled}
        onKeyDown={handleKeyDown}
        onClick={() => {
          if (open) {
            closeDropdown();
          } else {
            openDropdown();
          }
        }}
        className={triggerClass}
      >
        <span className="flex min-w-0 flex-1 items-center gap-2">
          {selected?.icon != null && (
            <span
              aria-hidden="true"
              className="inline-flex shrink-0 items-center text-brand-600"
            >
              {selected.icon}
            </span>
          )}

          <span
            title={selected?.label ?? placeholder}
            className={`min-w-0 truncate ${
              selected
                ? "font-medium text-heading"
                : "text-muted"
            }`}
          >
            {selected?.label ?? placeholder}
          </span>
        </span>

        <ChevronIcon open={open} />
      </button>

      {open && (
        <div
          ref={listRef}
          id={`${id}-listbox`}
          role="listbox"
          aria-labelledby={
            label ? `${id}-label` : undefined
          }
          aria-label={
            !label ? placeholder : undefined
          }
          style={{
            maxHeight: menuHeight,
          }}
          className={`absolute inset-x-0 z-50 min-w-0 overflow-y-auto overscroll-contain rounded-card border border-solid border-neutral-200 bg-white p-1.5 shadow-panel ${
            placement === "top"
              ? "bottom-full mb-2"
              : "top-full mt-2"
          }`}
        >
          {options.length === 0 ? (
            <div
              role="option"
              aria-disabled="true"
              aria-selected="false"
              className="px-3 py-4 text-center text-sm text-muted"
            >
              No options available
            </div>
          ) : (
            options.map((option, index) => {
              const isSelected = option.value === value;

              const isActive =
                option.value === activeValue &&
                !option.disabled;

              const optionClass = [
                "flex min-h-[44px] min-w-0 items-center gap-3",
                "rounded-lg px-3 py-2.5 text-sm",
                "transition-colors motion-reduce:transition-none",

                option.disabled
                  ? "cursor-not-allowed opacity-50"
                  : "cursor-pointer",

                isSelected
                  ? "bg-brand-50 font-medium text-brand-700"
                  : isActive
                    ? "bg-neutral-100 text-heading"
                    : "text-heading",

                isActive
                  ? "ring-1 ring-inset ring-brand-300"
                  : "",
              ]
                .filter(Boolean)
                .join(" ");

              return (
                <div
                  key={option.value}
                  id={`${id}-option-${index}`}
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={Boolean(option.disabled)}
                  onMouseEnter={() => {
                    if (!option.disabled) {
                      setActiveValue(option.value);
                    }
                  }}
                  onMouseDown={(event) => {
                    event.preventDefault();
                  }}
                  onClick={() => selectOption(option)}
                  className={optionClass}
                >
                  {option.icon != null && (
                    <span
                      aria-hidden="true"
                      className="inline-flex shrink-0 items-center"
                    >
                      {option.icon}
                    </span>
                  )}

                  <div className="min-w-0 flex-1">
                    <span className="block break-words leading-snug">
                      {option.label}
                    </span>

                    {option.description && (
                      <span className="mt-1 block break-words text-xs font-normal leading-relaxed text-muted">
                        {option.description}
                      </span>
                    )}
                  </div>

                  {isSelected && <CheckIcon />}
                </div>
              );
            })
          )}
        </div>
      )}

      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className="mb-0 mt-1.5 break-words text-xs leading-relaxed text-red-600"
        >
          {error}
        </p>
      )}
    </div>
  );
}

function ChevronIcon({
  open,
}: {
  open: boolean;
}) {
  return (
    <svg
      className={`h-4 w-4 shrink-0 text-muted transition-transform duration-150 motion-reduce:transition-none ${
        open ? "rotate-180" : ""
      }`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      className="h-4 w-4 shrink-0 text-brand-600"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m5 12 4 4L19 6" />
    </svg>
  );
}

export default Dropdown;

export { Dropdown };

export type {
  DropdownProps,
  DropdownOption,
};