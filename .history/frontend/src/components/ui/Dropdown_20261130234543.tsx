import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";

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

  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const selected = options.find((option) => option.value === value);

  const availableIndexes = options.reduce<number[]>(
    (indexes, option, index) => {
      if (!option.disabled) indexes.push(index);
      return indexes;
    },
    []
  );

  useEffect(() => {
    if (!isOpen) return;

    function handleOutsideClick(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !containerRef.current?.contains(event.target)
      ) {
        setIsOpen(false);
      }
    }

    document.addEventListener("pointerdown", handleOutsideClick);

    return () => {
      document.removeEventListener("pointerdown", handleOutsideClick);
    };
  }, [isOpen]);

  useEffect(() => {
    if (disabled) setIsOpen(false);
  }, [disabled]);

  useEffect(() => {
    if (!isOpen || activeIndex < 0) return;

    document
      .getElementById(`${id}-option-${activeIndex}`)
      ?.scrollIntoView({ block: "nearest" });
  }, [isOpen, activeIndex, id]);

  function openDropdown() {
    if (disabled) return;

    const selectedIndex = options.findIndex(
      (option) => option.value === value && !option.disabled
    );

    setActiveIndex(
      selectedIndex >= 0
        ? selectedIndex
        : availableIndexes[0] ?? -1
    );

    setIsOpen(true);
  }

  function selectOption(option: DropdownOption) {
    if (disabled || option.disabled) return;

    onChange(option.value);
    setIsOpen(false);
    buttonRef.current?.focus();
  }

  function moveSelection(direction: number) {
    if (!availableIndexes.length) return;

    const current = availableIndexes.indexOf(activeIndex);

    if (current === -1) {
      setActiveIndex(
        direction > 0
          ? availableIndexes[0]
          : availableIndexes[availableIndexes.length - 1]
      );

      return;
    }

    const next =
      (current + direction + availableIndexes.length) %
      availableIndexes.length;

    setActiveIndex(availableIndexes[next]);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (disabled) return;

    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();

        if (isOpen) moveSelection(1);
        else openDropdown();

        break;

      case "ArrowUp":
        event.preventDefault();

        if (isOpen) {
          moveSelection(-1);
        } else {
          setIsOpen(true);
          setActiveIndex(
            availableIndexes[availableIndexes.length - 1] ?? -1
          );
        }

        break;

      case "Enter":
      case " ":
        event.preventDefault();

        if (!isOpen) {
          openDropdown();
        } else if (options[activeIndex]) {
          selectOption(options[activeIndex]);
        }

        break;

      case "Escape":
        if (isOpen) {
          event.preventDefault();
          event.stopPropagation();
          setIsOpen(false);
        }

        break;

      case "Home":
        if (isOpen) {
          event.preventDefault();
          setActiveIndex(availableIndexes[0] ?? -1);
        }

        break;

      case "End":
        if (isOpen) {
          event.preventDefault();
          setActiveIndex(
            availableIndexes[availableIndexes.length - 1] ?? -1
          );
        }

        break;

      case "Tab":
        setIsOpen(false);
        break;
    }
  }

  return (
    <div
      ref={containerRef}
      className={`relative w-full ${className}`}
    >
      {label && (
        <label
          id={`${id}-label`}
          htmlFor={`${id}-trigger`}
          className="mb-2 block text-sm font-medium text-heading"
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
        aria-expanded={isOpen}
        aria-controls={isOpen ? `${id}-listbox` : undefined}
        aria-labelledby={label ? `${id}-label` : undefined}
        aria-label={!label ? placeholder : undefined}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        aria-activedescendant={
          isOpen && options[activeIndex] && !options[activeIndex].disabled
            ? `${id}-option-${activeIndex}`
            : undefined
        }
        disabled={disabled}
        onKeyDown={handleKeyDown}
        onClick={() => {
          if (isOpen) setIsOpen(false);
          else openDropdown();
        }}
        className={`
          flex min-h-[48px] w-full cursor-pointer
          items-center justify-between gap-3
          rounded-input border border-solid
          bg-white px-4 py-3 text-left text-sm
          transition-colors motion-reduce:transition-none
          disabled:cursor-not-allowed
          disabled:bg-neutral-100 disabled:opacity-60
          ${
            error
              ? "border-red-500"
              : isOpen
                ? "border-brand-500 ring-2 ring-brand-100"
                : "border-neutral-200 hover:border-neutral-300"
          }
        `}
      >
        <span className="flex min-w-0 items-center gap-2">
          {selected?.icon && (
            <span aria-hidden="true" className="shrink-0 text-brand-600">
              {selected.icon}
            </span>
          )}

          <span
            className={`truncate ${
              selected ? "font-medium text-heading" : "text-muted"
            }`}
          >
            {selected?.label ?? placeholder}
          </span>
        </span>

        <ChevronIcon open={isOpen} />
      </button>

      {isOpen && !disabled && (
        <div
          id={`${id}-listbox`}
          role="listbox"
          aria-labelledby={label ? `${id}-label` : undefined}
          aria-label={!label ? placeholder : undefined}
          className="
            absolute left-0 right-0 top-full z-50
            mt-2 max-h-64 overflow-y-auto
            rounded-card border border-solid
            border-neutral-200 bg-white p-1.5
            shadow-panel animate-fade-in
            motion-reduce:animate-none
          "
        >
          {options.length === 0 ? (
            <p className="m-0 px-3 py-4 text-center text-sm text-muted">
              No options available
            </p>
          ) : (
            options.map((option, index) => {
              const isSelected = option.value === value;
              const isActive = index === activeIndex;

              return (
                <div
                  key={option.value}
                  id={`${id}-option-${index}`}
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={Boolean(option.disabled)}
                  onMouseEnter={() => {
                    if (!option.disabled) setActiveIndex(index);
                  }}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => selectOption(option)}
                  className={`
                    flex min-h-[44px] items-center gap-3
                    rounded-lg px-3 py-2.5 text-sm
                    transition-colors motion-reduce:transition-none
                    ${
                      option.disabled
                        ? "cursor-not-allowed opacity-40"
                        : "cursor-pointer"
                    }
                    ${
                      isSelected
                        ? "bg-brand-50 font-semibold text-brand-700"
                        : isActive && !option.disabled
                          ? "bg-neutral-100 text-heading"
                          : "text-neutral-600"
                    }
                    ${
                      isActive && !option.disabled
                        ? "ring-1 ring-inset ring-brand-300"
                        : ""
                    }
                  `}
                >
                  {option.icon && (
                    <span aria-hidden="true" className="shrink-0">
                      {option.icon}
                    </span>
                  )}

                  <div className="min-w-0 flex-1">
                    <span className="block truncate">
                      {option.label}
                    </span>

                    {option.description && (
                      <span className="mt-1 block text-xs font-normal text-muted">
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
          className="mb-0 mt-1.5 text-xs text-red-600"
        >
          {error}
        </p>
      )}
    </div>
  );
}

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      className={`
        h-4 w-4 shrink-0 text-muted
        transition-transform duration-200
        motion-reduce:transition-none
        ${open ? "rotate-180" : ""}
      `}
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
export type { DropdownProps, DropdownOption };