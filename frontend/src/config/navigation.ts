import type { UserRole } from "../types";

export type NavigationIcon =
  | "dashboard"
  | "floor"
  | "waiter"
  | "analytics"
  | "settings";

export interface NavigationItem {
  id: string;
  label: string;
  path: string;
  icon: NavigationIcon;
  roles: UserRole[];
  exact?: boolean;
}

export interface NavigationGroup {
  id: string;
  title: string;
  items: NavigationItem[];
}

export const navigationGroups: NavigationGroup[] = [
  {
    id: "workspace",
    title: "Workspace",
    items: [
      {
        id: "dashboard",
        label: "Overview",
        path: "/",
        icon: "dashboard",
        roles: ["manager"],
        exact: true,
      },
      {
        id: "live-floor",
        label: "Live Floor",
        path: "/floor",
        icon: "floor",
        roles: ["manager"],
      },
      {
        id: "spatial",
        label: "Spatial Intelligence",
        path: "/spatial",
        icon: "floor",
        roles: ["manager"],
      },
      {
        id: "waiter",
        label: "Waiter Dashboard",
        path: "/waiter",
        icon: "waiter",
        roles: ["manager", "waiter"],
      },
    ],
  },
  {
    id: "insights",
    title: "Insights",
    items: [
      {
        id: "analytics",
        label: "Analytics",
        path: "/analytics",
        icon: "analytics",
        roles: ["manager"],
      },
    ],
  },
  {
    id: "preferences",
    title: "Preferences",
    items: [
      {
        id: "settings",
        label: "Settings",
        path: "/settings",
        icon: "settings",
        roles: ["manager"],
      },
    ],
  },
];

export const NAVIGATION_GROUPS = navigationGroups;

// Return navigation groups allowed for the current role.
export function getNavigationGroups(
  role?: UserRole | null
): NavigationGroup[] {
  if (!role) return [];

  return navigationGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) =>
        item.roles.includes(role)
      ),
    }))
    .filter((group) => group.items.length > 0);
}

// Return all accessible navigation items.
export function getNavigationItems(
  role?: UserRole | null
): NavigationItem[] {
  return getNavigationGroups(role).flatMap(
    (group) => group.items
  );
}

// Redirect users to their role-specific dashboard.
export function getDefaultRoute(
  role?: UserRole | null
): string {
  switch (role) {
    case "manager":
      return "/";

    case "waiter":
      return "/waiter";

    default:
      return "/login";
  }
}

// Find the current navigation item for breadcrumbs.
export function getNavigationItem(
  pathname: string,
  role?: UserRole | null
): NavigationItem | undefined {
  const currentPath =
    pathname.replace(/\/+$/, "") || "/";

  return getNavigationItems(role).find((item) => {
    if (item.exact || item.path === "/") {
      return currentPath === item.path;
    }

    return (
      currentPath === item.path ||
      currentPath.startsWith(`${item.path}/`)
    );
  });
}

export default navigationGroups;