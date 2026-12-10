import "server-only";
import { prisma } from "@/lib/db/client";
import { createDepotRecord } from "@/lib/db/demo-data";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { AppError } from "@/lib/errors";
import { depotAccountSchema, loginSchema, type DepotAccountInput, type LoginInput } from "@/lib/validations/schemas";

// Compared against when the email is unknown, so a failed sign-in takes the
// same time whether or not the account exists.
let dummyHash: Promise<string> | null = null;

/** Checks credentials. The error never says which of the two was wrong. */
export const authenticate = async (input: LoginInput) => {
  const { email, password } = loginSchema.parse(input);
  const user = await prisma.user.findUnique({ where: { email } });
  dummyHash ??= hashPassword("not-a-real-password");
  const valid = await verifyPassword(password, user?.passwordHash ?? (await dummyHash));
  if (!user || !valid) throw new AppError("VALIDATION", "Incorrect email or password.");
  return user;
};

export const isEmailTaken = async (email: string) => {
  return (await prisma.user.count({ where: { email: email.trim().toLowerCase() } })) > 0;
};

export const emailTakenError = () =>
  new AppError("CONFLICT", "An account with this email already exists.", { email: "This email is already registered" });

/* ------------------------------ Depots (admin) ------------------------------ */

/** Depot names for selection lists (public: the registration form needs them). */
export const listDepotOptions = async () => {
  return prisma.depot.findMany({ orderBy: [{ createdAt: "asc" }, { id: "asc" }], select: { id: true, name: true } });
};

/** Every depot with its officer account and headline counts. */
export const listDepotsOverview = async () => {
  const depots = await prisma.depot.findMany({
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: {
      id: true,
      name: true,
      createdAt: true,
      officer: { select: { name: true, email: true } },
      _count: { select: { shelters: true, resources: true, allocations: true } },
    },
  });
  const pending = await prisma.shelterRegistration.groupBy({
    by: ["depotId"],
    where: { status: "PENDING" },
    orderBy: { depotId: "asc" },
    _count: { _all: true },
  });
  const pendingByDepot = new Map(
    pending.map((row) => [row.depotId, typeof row._count === "object" ? (row._count._all ?? 0) : 0]),
  );
  return depots.map(({ _count, ...depot }) => ({
    ...depot,
    shelterCount: _count.shelters,
    resourceCount: _count.resources,
    allocationCount: _count.allocations,
    pendingRegistrations: pendingByDepot.get(depot.id) ?? 0,
  }));
};
export type DepotOverview = Awaited<ReturnType<typeof listDepotsOverview>>[number];

/**
 * Creates a depot (with its routing node and empty scenario) and the
 * officer account that runs it, in one transaction.
 */
export const createDepotAccount = async (input: DepotAccountInput) => {
  const values = depotAccountSchema.parse(input);
  if (await isEmailTaken(values.email)) throw emailTakenError();
  const passwordHash = await hashPassword(values.password);
  return prisma.$transaction(async (tx) => {
    const depot = await createDepotRecord(tx, { name: values.depotName });
    await tx.user.create({
      data: { email: values.email, name: values.officerName, passwordHash, role: "DEPOT_OFFICER", depotId: depot.id },
    });
    return depot;
  });
};
