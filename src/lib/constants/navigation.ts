import {
  BarChart3,
  Boxes,
  FlaskConical,
  History,
  LayoutDashboard,
  PackageCheck,
  Route,
  Settings,
  Tent,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
  description: string;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { title: "Dashboard", href: "/dashboard", icon: LayoutDashboard, description: "Operations overview" },
  { title: "Shelters", href: "/shelters", icon: Tent, description: "Register shelters and supply requests" },
  { title: "Inventory", href: "/inventory", icon: Boxes, description: "Depot stock by resource" },
  { title: "Allocation Simulator", href: "/simulation", icon: FlaskConical, description: "Run allocation strategies" },
  { title: "Allocate", href: "/allocate", icon: PackageCheck, description: "Send stock to shelters" },
  { title: "Route Planner", href: "/routes", icon: Route, description: "Road network and shortest paths" },
  { title: "Reports", href: "/reports", icon: BarChart3, description: "What has actually been allocated" },
  { title: "Simulation History", href: "/history", icon: History, description: "Past runs and comparisons" },
  { title: "Settings", href: "/settings", icon: Settings, description: "Scenario, depot and demo data" },
];

/** Labels for dynamic or nested segments in the breadcrumb. */
export const SEGMENT_LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  shelters: "Shelters",
  inventory: "Inventory",
  simulation: "Allocation Simulator",
  allocate: "Allocate",
  routes: "Route Planner",
  reports: "Reports",
  history: "Simulation History",
  compare: "Compare Runs",
  settings: "Settings",
};
