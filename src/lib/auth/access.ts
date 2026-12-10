import "server-only";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db/client";
import { forbidden, unauthorized } from "@/lib/errors";
import { getSelectedDepotCookie, getSessionUser, type SessionUser } from "@/lib/auth/session";

/**
 * Data access layer: every page, server action and route handler resolves
 * the signed-in user and the depot it may act on here, close to the data.
 * UI checks only hide controls; these checks are what protect data.
 *
 *   ADMIN          reads any depot (one at a time, chosen with a cookie)
 *   DEPOT_OFFICER  reads and writes its own depot only
 *   SHELTER_CHIEF  its own shelter only (see registration.service)
 */

export type Role = SessionUser["role"];
export type { SessionUser };

export const ROLE_LABEL: Readonly<Record<Role, string>> = {
  ADMIN: "Admin",
  DEPOT_OFFICER: "Depot Officer",
  SHELTER_CHIEF: "Shelter Chief",
};

/** Landing page per role; each role is always allowed on its own home. */
export const HOME_BY_ROLE: Readonly<Record<Role, string>> = {
  ADMIN: "/dashboard",
  DEPOT_OFFICER: "/dashboard",
  SHELTER_CHIEF: "/my-shelter",
};

export interface DepotContext {
  user: SessionUser;
  depot: { id: string; name: string };
  /** Only the depot's own officer changes depot data; admins view. */
  canEdit: boolean;
}

/** The depot a user works on: an officer's own, or the admin's selection. */
export const resolveDepot = async (user: SessionUser): Promise<DepotContext | null> => {
  if (user.role === "DEPOT_OFFICER") {
    if (!user.depotId) return null;
    const depot = await prisma.depot.findUnique({ where: { id: user.depotId }, select: { id: true, name: true } });
    return depot ? { user, depot, canEdit: true } : null;
  }
  if (user.role === "ADMIN") {
    const selected = await getSelectedDepotCookie();
    const depot =
      (selected && (await prisma.depot.findUnique({ where: { id: selected }, select: { id: true, name: true } }))) ||
      (await prisma.depot.findFirst({ orderBy: [{ createdAt: "asc" }, { id: "asc" }], select: { id: true, name: true } }));
    return depot ? { user, depot, canEdit: false } : null;
  }
  return null;
};

/* --------------------- Server actions and route handlers --------------------- */
// These throw AppErrors, which runAction / handleApi turn into safe responses.

export const requireUser = async (roles?: readonly Role[]): Promise<SessionUser> => {
  const user = await getSessionUser();
  if (!user) throw unauthorized();
  if (roles && !roles.includes(user.role)) throw forbidden();
  return user;
};

/** Officer of a depot, about to change that depot's data. */
export const requireDepotWrite = async (): Promise<DepotContext> => {
  const user = await requireUser(["DEPOT_OFFICER"]);
  const context = await resolveDepot(user);
  if (!context) throw forbidden("This account is not assigned to a depot.");
  return context;
};

/** Officer or admin reading one depot's data. */
export const requireDepotRead = async (): Promise<DepotContext> => {
  const user = await requireUser(["ADMIN", "DEPOT_OFFICER"]);
  const context = await resolveDepot(user);
  if (!context) throw forbidden("No depot is available to view.");
  return context;
};

/* ----------------------------------- Pages ----------------------------------- */
// These redirect instead: to sign-in, or to the user's own home page.

export const requirePageUser = async (roles?: readonly Role[]): Promise<SessionUser> => {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (roles && !roles.includes(user.role)) redirect(HOME_BY_ROLE[user.role]);
  return user;
};

/**
 * Depot for a depot page. `officerOnly` pages (anything that edits, plus
 * pages outside the admin's remit) send admins back to the dashboard.
 */
export const requirePageDepot = async (options: { officerOnly?: boolean } = {}): Promise<DepotContext> => {
  const user = await requirePageUser(options.officerOnly ? ["DEPOT_OFFICER"] : ["ADMIN", "DEPOT_OFFICER"]);
  const context = await resolveDepot(user);
  if (!context) {
    // An admin with no depots yet starts by creating one.
    if (user.role === "ADMIN") redirect("/depots");
    throw forbidden("This account is not assigned to a depot.");
  }
  return context;
};

/** Officer reading data outside the admin's remit (routes, shelters, simulations). */
export const requireOfficerDepot = requireDepotWrite;
