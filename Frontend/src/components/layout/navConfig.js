import {
  LayoutDashboard,
  GraduationCap,
  Users,
  BookOpen,
  ClipboardCheck,
  ClipboardList,
  LibraryBig,
  FileText,
  ChartColumn,
  UserCog,
  ScrollText,
  Sparkles,
} from "lucide-react";

// Single source of truth for ERP navigation — used by the sidebar
// (ERPLayout) and the Ctrl+K command palette.
export const NAV_SECTIONS = [
  {
    label: "Overview",
    items: [
      { name: "Dashboard", icon: LayoutDashboard },
    ],
  },
  {
    label: "Academics",
    items: [
      { name: "Students", icon: GraduationCap, roles: ["admin", "faculty"] },
      { name: "Faculty", icon: Users, roles: ["admin", "faculty"] },
      { name: "Academics", icon: BookOpen, roles: ["admin", "faculty"] },
      { name: "Attendance", icon: ClipboardCheck, roles: ["admin", "faculty"] },
      { name: "My Attendance", icon: ClipboardCheck, path: "/my-attendance", roles: ["student"] },
      { name: "My Results", icon: ClipboardList, path: "/my-results", roles: ["student"] },
      { name: "Courses", icon: LibraryBig },
      { name: "Examinations", icon: FileText, roles: ["admin", "faculty"] },
    ],
  },
  {
    label: "Insights",
    items: [
      { name: "Reports", icon: ChartColumn, roles: ["admin", "faculty"] },
    ],
  },
  {
    label: "Campus",
    items: [
      { name: "User Accounts", icon: UserCog, path: "/users", roles: ["admin"] },
      { name: "Audit Log", icon: ScrollText, path: "/audit-log", roles: ["admin"] },
      { name: "Knowledge Hub", icon: BookOpen, path: "/knowledge-hub" },
      { name: "Campus AI", icon: Sparkles, path: "/ai-assistant" },
    ],
  },
];

const ROUTES = {
  Dashboard: "/dashboard",
  Students: "/students",
  Faculty: "/faculty",
  Academics: "/academics",
  Attendance: "/attendance",
  Courses: "/courses",
  Examinations: "/examinations",
  Reports: "/reports",
  "User Accounts": "/users",
  "Audit Log": "/audit-log",
};

export const navItemPath = (item) => item.path || ROUTES[item.name];

export const filterNavByRole = (role) =>
  NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => !item.roles || item.roles.includes(role)),
  })).filter((section) => section.items.length > 0);
