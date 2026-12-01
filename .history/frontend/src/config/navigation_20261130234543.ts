import type { UserRole } from "../types/auth.types";

type NavigationIcon =
  | "dashboard"
  | "floor"
  | "waiter"
  | "analytics"
  | "settings";

interface NavigationItem {
  id: string;
  label: string;
  path: string;
  icon: NavigationIcon;
  roles: UserRole[];
  exact?: boolean;
}

interface NavigationGroup {
  id: string;
  title: string;
  items: NavigationItem[];
}

const navigationGroups: NavigationGroup[] = [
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

// Return only the navigation items available to the user.
function getNavigationGroups(
  role: UserRole
): NavigationGroup[] {
  return navigationGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) =>
        item.roles.includes(role)
      ),
    }))
    .filter((group) => group.items.length > 0);
}

function getDefaultRoute(role: UserRole): string {
  return role === "manager" ? "/" : "/waiter";
}

export {
  navigationGroups,
  getNavigationGroups,
  getDefaultRoute,
};

export type {
  NavigationIcon,
  NavigationItem,
  NavigationGroup,
};