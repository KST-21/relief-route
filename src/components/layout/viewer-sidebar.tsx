import "server-only";
import { resolveDepot } from "@/lib/auth/access";
import { getSessionUser } from "@/lib/auth/session";
import { AppSidebar, type SidebarViewer } from "@/components/layout/app-sidebar";
import { listDepotOptions } from "@/services/account.service";
import { countPendingRegistrations } from "@/services/registration.service";

/** Reads the session (so it must render inside a Suspense boundary) and builds the sidebar for it. */
export const ViewerSidebar = async () => {
  const user = await getSessionUser();
  if (!user) return <AppSidebar viewer={null} />;

  const context = user.role === "SHELTER_CHIEF" ? null : await resolveDepot(user);
  const [depots, pendingRegistrations] = await Promise.all([
    user.role === "ADMIN" ? listDepotOptions() : Promise.resolve([]),
    user.role === "DEPOT_OFFICER" && context ? countPendingRegistrations(context.depot.id) : Promise.resolve(0),
  ]);
  const viewer: SidebarViewer = {
    name: user.name,
    email: user.email,
    role: user.role,
    depot: context?.depot ?? null,
    depots,
    pendingRegistrations,
  };
  return <AppSidebar viewer={viewer} />;
};
