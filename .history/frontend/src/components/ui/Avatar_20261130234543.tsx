import { useState } from "react";
import type { HTMLAttributes } from "react";

type AvatarSize = "xs" | "sm" | "md" | "lg" | "xl" | "2xl";

type AvatarStatus =
  | "online"
  | "offline"
  | "busy"
  | "away";

type AvatarVariant =
  | "brand"
  | "neutral"
  | "blue"
  | "green"
  | "purple";

interface AvatarProps extends HTMLAttributes<HTMLDivElement> {
  name?: string;
  src?: string | null;
  alt?: string;
  size?: AvatarSize;
  status?: AvatarStatus;
  variant?: AvatarVariant;
  rounded?: "full" | "square";
}

const sizeStyles: Record<AvatarSize, string> = {
  xs: "h-6 w-6 text-[10px]",
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-12 w-12 text-base",
  xl: "h-16 w-16 text-xl",
  "2xl": "h-24 w-24 text-3xl",
};

const variantStyles: Record<AvatarVariant, string> = {
  brand: "bg-brand-100 text-brand-700",
  neutral: "bg-neutral-200 text-neutral-600",
  blue: "bg-blue-100 text-blue-700",
  green: "bg-green-100 text-green-700",
  purple: "bg-purple-100 text-purple-700",
};

const statusStyles: Record<AvatarStatus, string> = {
  online: "bg-green-500",
  offline: "bg-neutral-400",
  busy: "bg-red-500",
  away: "bg-amber-500",
};

const statusSizes: Record<AvatarSize, string> = {
  xs: "h-2 w-2",
  sm: "h-2.5 w-2.5",
  md: "h-3 w-3",
  lg: "h-3.5 w-3.5",
  xl: "h-4 w-4",
  "2xl": "h-5 w-5",
};

function getInitials(name?: string): string {
  const words = name?.trim().split(/\s+/).filter(Boolean);

  if (!words?.length) return "";

  const firstInitial = Array.from(words[0])[0] ?? "";

  const lastInitial =
    words.length > 1
      ? Array.from(words[words.length - 1])[0] ?? ""
      : "";

  return `${firstInitial}${lastInitial}`.toUpperCase();
}

function Avatar({
  name,
  src,
  alt,
  size = "md",
  status,
  variant = "brand",
  rounded = "full",
  className = "",
  ...props
}: AvatarProps) {
  const [failedImage, setFailedImage] = useState<string | null>(
    null
  );

  const initials = getInitials(name);
  const showImage = Boolean(src && failedImage !== src);

  const avatarLabel =
    alt ?? (name?.trim() || "User avatar");

  const accessibleLabel = status
    ? `${avatarLabel}, ${status}`
    : avatarLabel;

  return (
    <div
      role="img"
      aria-label={accessibleLabel}
      className={`
        relative inline-flex shrink-0
        ${sizeStyles[size]}
        ${className}
      `}
      {...props}
    >
      {/* Profile image or fallback */}
      <div
        className={`
          flex h-full w-full items-center
          justify-center overflow-hidden
          select-none font-semibold
          ${variantStyles[variant]}
          ${rounded === "full" ? "rounded-full" : "rounded-xl"}
        `}
      >
        {showImage && src ? (
          <img
            key={src}
            src={src}
            alt=""
            draggable={false}
            loading="lazy"
            onError={() => setFailedImage(src)}
            className="h-full w-full object-cover"
          />
        ) : initials ? (
          <span aria-hidden="true">
            {initials}
          </span>
        ) : (
          <UserIcon />
        )}
      </div>

      {/* Optional availability indicator */}
      {status && (
        <span
          aria-hidden="true"
          title={status}
          className={`
            absolute bottom-0 right-0
            rounded-full border-2
            border-solid border-white
            ${statusStyles[status]}
            ${statusSizes[size]}
          `}
        />
      )}
    </div>
  );
}

function UserIcon() {
  return (
    <svg
      className="h-1/2 w-1/2"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2" />
    </svg>
  );
}

export default Avatar;
export { Avatar };

export type {
  AvatarProps,
  AvatarSize,
  AvatarStatus,
  AvatarVariant,
};