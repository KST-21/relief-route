import {
  BarChart3,
  Boxes,
  ClipboardCheck,
  FlaskConical,
  History,
  LayoutDashboard,
  PackageCheck,
  Route,
  Settings,
  Tent,
  Warehouse,
  type LucideIcon,
} from "lucide-react";

export type NavRole = "ADMIN" | "DEPOT_OFFICER" | "SHELTER_CHIEF";

export interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
  description: string;
  /** Roles that see this item. Server-side checks enforce the same rules. */
  roles: readonly NavRole[];
  /** Active only on this exact path, not on its sub-paths. */
  exact?: boolean;
}

const DEPOT_STAFF = ["ADMIN", "DEPOT_OFFICER"] as const;
const OFFICER = ["DEPOT_OFFICER"] as const;
const CHIEF = ["SHELTER_CHIEF"] as const;

export const NAV_ITEMS: readonly NavItem[] = [
  { title: "Dashboard", href: "/dashboard", icon: LayoutDashboard, description: "Operations overview", roles: DEPOT_STAFF },
  { title: "Depots", href: "/depots", icon: Warehouse, description: "Depots and their accounts", roles: ["ADMIN"] },
  { title: "Shelters", href: "/shelters", icon: Tent, description: "Register shelters and supply requests", roles: OFFICER },
  {
    title: "Registrations",
    href: "/registrations",
    icon: ClipboardCheck,
    description: "Verify shelter accounts",
    roles: OFFICER,
  },
  { title: "Inventory", href: "/inventory", icon: Boxes, description: "Depot stock by resource", roles: DEPOT_STAFF },
  { title: "Allocation Simulator", href: "/simulation", icon: FlaskConical, description: "Run allocation strategies", roles: OFFICER },
  { title: "Allocate", href: "/allocate", icon: PackageCheck, description: "Send stock to shelters", roles: OFFICER },
  { title: "Route Planner", href: "/routes", icon: Route, description: "Road network and shortest paths", roles: OFFICER },
  { title: "Reports", href: "/reports", icon: BarChart3, description: "What has actually been allocated", roles: DEPOT_STAFF },
  { title: "Simulation History", href: "/history", icon: History, description: "Past runs and comparisons", roles: OFFICER },
  { title: "My Shelter", href: "/my-shelter", icon: Tent, description: "Your shelter and its requests", roles: CHIEF, exact: true },
  {
    title: "Allocation History",
    href: "/my-shelter/allocations",
    icon: History,
    description: "Supplies your shelter received",
    roles: CHIEF,
  },
  {
    title: "Settings",
    href: "/settings",
    icon: Settings,
    description: "Depot, appearance and demo data",
    roles: ["ADMIN", "DEPOT_OFFICER", "SHELTER_CHIEF"],
  },
];

/** Labels for dynamic or nested segments in the breadcrumb. */
export const SEGMENT_LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  depots: "Depots",
  shelters: "Shelters",
  registrations: "Registrations",
  inventory: "Inventory",
  changes: "Stock History",
  simulation: "Allocation Simulator",
  allocate: "Allocate",
  routes: "Route Planner",
  reports: "Reports",
  history: "Simulation History",
  compare: "Compare Runs",
  settings: "Settings",
  "my-shelter": "My Shelter",
  allocations: "Allocation History",
};
