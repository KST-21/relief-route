import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { prisma } from "@/lib/db/client";

/**
 * Database sessions. The cookie carries a random 256-bit token; the
 * database stores only its SHA-256 hash, so stolen rows cannot be replayed.
 */

export const SESSION_COOKIE = "rr_session";
/** Admin only: which depot the admin is currently viewing. */
export const DEPOT_COOKIE = "rr_depot";

const SESSION_DAYS = 30;

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

const cookieOptions = (expires: Date) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  expires,
});

/** Creates a session for the user and sets the session cookie. */
export const startSession = async (userId: string) => {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await prisma.$transaction([
    // Housekeeping: drop this user's expired sessions.
    prisma.session.deleteMany({ where: { userId, expiresAt: { lte: new Date() } } }),
    prisma.session.create({ data: { id: hashToken(token), userId, expiresAt } }),
  ]);
  (await cookies()).set(SESSION_COOKIE, token, cookieOptions(expiresAt));
};

/** Deletes the current session (if any) and clears the auth cookies. */
export const endSession = async () => {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await prisma.session.deleteMany({ where: { id: hashToken(token) } });
  store.delete(SESSION_COOKIE);
  store.delete(DEPOT_COOKIE);
};

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: "ADMIN" | "DEPOT_OFFICER" | "SHELTER_CHIEF";
  depotId: string | null;
  shelterId: string | null;
}

/**
 * The signed-in user, or null. Memoised per request with React `cache`,
 * so pages, layouts and actions can all call it without extra queries.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await prisma.session.findUnique({
    where: { id: hashToken(token) },
    select: {
      expiresAt: true,
      user: { select: { id: true, email: true, name: true, role: true, depotId: true, shelterId: true } },
    },
  });
  if (!session || session.expiresAt.getTime() <= Date.now()) return null;
  return session.user;
});

/** Admin's selected depot id from its cookie (unvalidated). */
export const getSelectedDepotCookie = async () => (await cookies()).get(DEPOT_COOKIE)?.value ?? null;

export const setSelectedDepotCookie = async (depotId: string) => {
  (await cookies()).set(DEPOT_COOKIE, depotId, {
    ...cookieOptions(new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)),
  });
};
