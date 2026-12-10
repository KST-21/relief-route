"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Check, ChevronsUpDown, LogOut, Settings, Truck, Warehouse } from "lucide-react";
import { logoutAction, selectDepotAction } from "@/actions/auth.actions";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { useServerAction } from "@/hooks/use-server-action";
import { NAV_ITEMS, type NavRole } from "@/lib/constants/navigation";

const ROLE_LABEL: Record<NavRole, string> = {
  ADMIN: "Admin",
  DEPOT_OFFICER: "Depot Officer",
  SHELTER_CHIEF: "Shelter Chief",
};

export interface SidebarViewer {
  name: string;
  email: string;
  role: NavRole;
  /** The depot being viewed (officer: their own; admin: the selected one). */
  depot: { id: string; name: string } | null;
  /** Admin only: every depot, for the switcher. */
  depots: { id: string; name: string }[];
  /** Officer only: registrations waiting for review. */
  pendingRegistrations: number;
}

const ActiveNavMenu = ({ viewer }: { viewer: SidebarViewer | null }) => {
  return <NavMenu pathname={usePathname()} viewer={viewer} />;
};

/** Navigation items; `pathname` is null while the URL is not yet known. */
const NavMenu = ({ pathname, viewer }: { pathname: string | null; viewer: SidebarViewer | null }) => {
  const { setOpenMobile, isMobile } = useSidebar();
  const items = viewer ? NAV_ITEMS.filter((item) => item.roles.includes(viewer.role)) : [];
  return (
    <SidebarMenu>
      {items.map((item) => {
        const active =
          pathname !== null && (pathname === item.href || (!item.exact && pathname.startsWith(`${item.href}/`)));
        const badge = item.href === "/registrations" ? (viewer?.pendingRegistrations ?? 0) : 0;
        return (
          <SidebarMenuItem key={item.href}>
            <SidebarMenuButton asChild isActive={active} tooltip={item.title}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                onClick={() => isMobile && setOpenMobile(false)}
              >
                <item.icon aria-hidden />
                <span>{item.title}</span>
              </Link>
            </SidebarMenuButton>
            {badge > 0 ? (
              <SidebarMenuBadge aria-label={`${badge} pending`}>{badge}</SidebarMenuBadge>
            ) : null}
          </SidebarMenuItem>
        );
      })}
    </SidebarMenu>
  );
};

/** Admins pick the depot to view; officers see the depot they run. */
const DepotSwitcher = ({ viewer }: { viewer: SidebarViewer }) => {
  const router = useRouter();
  const { pending, run } = useServerAction();
  if (!viewer.depot) return null;

  const label = (
    <>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border bg-background">
        <Warehouse className="size-4" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="truncate font-medium">{viewer.depot.name}</span>
        <span className="truncate text-xs text-muted-foreground">
          {viewer.role === "ADMIN" ? "Viewing depot" : "Your depot"}
        </span>
      </span>
    </>
  );

  if (viewer.role !== "ADMIN") {
    return (
      <SidebarMenuItem>
        <SidebarMenuButton size="lg" tooltip={viewer.depot.name} className="cursor-default hover:bg-transparent">
          {label}
        </SidebarMenuButton>
      </SidebarMenuItem>
    );
  }

  return (
    <SidebarMenuItem>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <SidebarMenuButton
            size="lg"
            tooltip={`Depot: ${viewer.depot.name}`}
            disabled={pending}
            className="data-[state=open]:bg-sidebar-accent"
            aria-label={`Switch depot (viewing ${viewer.depot.name})`}
          >
            {label}
            <ChevronsUpDown className="ml-auto" aria-hidden />
          </SidebarMenuButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-(--radix-dropdown-menu-trigger-width) min-w-56">
          <DropdownMenuLabel className="text-xs text-muted-foreground">Depots</DropdownMenuLabel>
          {viewer.depots.map((depot) => (
            <DropdownMenuItem
              key={depot.id}
              onSelect={() => {
                if (depot.id === viewer.depot?.id) return;
                run(() => selectDepotAction(depot.id), { onSuccess: () => router.refresh() });
              }}
            >
              <Warehouse aria-hidden />
              <span className="truncate">{depot.name}</span>
              {depot.id === viewer.depot?.id ? <Check className="ml-auto" aria-label="Selected" /> : null}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link href="/depots">Manage depots</Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </SidebarMenuItem>
  );
};

const UserMenu = ({ viewer }: { viewer: SidebarViewer }) => {
  const initials = viewer.name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton size="lg" tooltip={viewer.name} className="data-[state=open]:bg-sidebar-accent">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-xs font-medium">
                {initials || "?"}
              </span>
              <span className="flex min-w-0 flex-col leading-tight">
                <span className="truncate font-medium">{viewer.name}</span>
                <span className="truncate text-xs text-muted-foreground">{ROLE_LABEL[viewer.role]}</span>
              </span>
              <ChevronsUpDown className="ml-auto" aria-hidden />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start" className="w-(--radix-dropdown-menu-trigger-width) min-w-56">
            <DropdownMenuLabel className="font-normal">
              <span className="block truncate font-medium">{viewer.name}</span>
              <span className="block truncate text-xs text-muted-foreground">{viewer.email}</span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/settings">
                <Settings aria-hidden /> Settings
              </Link>
            </DropdownMenuItem>
            <form action={logoutAction}>
              <DropdownMenuItem asChild>
                <button type="submit" className="w-full">
                  <LogOut aria-hidden /> Sign out
                </button>
              </DropdownMenuItem>
            </form>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
};

export const AppSidebar = ({ viewer }: { viewer: SidebarViewer | null }) => {
  const home = viewer?.role === "SHELTER_CHIEF" ? "/my-shelter" : "/dashboard";
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild tooltip="ReliefRoute">
              <Link href={home}>
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <Truck className="size-4" aria-hidden />
                </span>
                <span className="flex flex-col leading-tight">
                  <span className="font-semibold">ReliefRoute</span>
                  <span className="text-xs text-muted-foreground">Allocation Simulator</span>
                </span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
          {viewer ? <DepotSwitcher viewer={viewer} /> : null}
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <Suspense fallback={<NavMenu pathname={null} viewer={viewer} />}>
              <ActiveNavMenu viewer={viewer} />
            </Suspense>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      {viewer ? (
        <SidebarFooter>
          <UserMenu viewer={viewer} />
        </SidebarFooter>
      ) : null}

      <SidebarRail />
    </Sidebar>
  );
};
