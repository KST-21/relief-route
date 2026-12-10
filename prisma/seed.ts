/**
 * Seeds the database with demo accounts and the fictional demo scenario.
 *
 *   npm run db:seed                    # load demo data, keep simulation history
 *   npm run db:seed -- --clear-history
 *
 * Creates (if missing) an admin, two depots each with an officer account,
 * and a verified shelter chief for shelter A-01 at the first depot. Existing
 * accounts and their passwords are never changed. Passwords come from
 * SEED_ADMIN_PASSWORD and SEED_DEMO_PASSWORD; the defaults are for local
 * demos only.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { hashPassword } from "../src/lib/auth/password";
import { createDepotRecord, loadDemoScenario } from "../src/lib/db/demo-data";
import { DEMO_DEPOT } from "../src/lib/constants/demo-scenario";

const ADMIN_EMAIL = (process.env.SEED_ADMIN_EMAIL ?? "admin@reliefroute.local").toLowerCase();
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? "admin-demo-123";
const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD ?? "demo-password-123";

const DEMO_DEPOTS = [
  { name: DEMO_DEPOT.name, officer: { name: "Central Depot Officer", email: "central@reliefroute.local" } },
  { name: "Northern Supply Depot", officer: { name: "Northern Depot Officer", email: "north@reliefroute.local" } },
] as const;
const DEMO_CHIEF = { name: "A-01 Shelter Chief", email: "chief@reliefroute.local", shelterCode: "A-01" } as const;

const main = async () => {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  const clearHistory = process.argv.includes("--clear-history");
  const created: string[] = [];
  try {
    if (!(await prisma.user.findUnique({ where: { email: ADMIN_EMAIL } }))) {
      await prisma.user.create({
        data: { email: ADMIN_EMAIL, name: "Depot Manager", role: "ADMIN", passwordHash: await hashPassword(ADMIN_PASSWORD) },
      });
      created.push(`admin ${ADMIN_EMAIL}`);
    }

    const depotIds: string[] = [];
    for (const demo of DEMO_DEPOTS) {
      const officer = await prisma.user.findUnique({ where: { email: demo.officer.email } });
      let depotId = officer?.depotId ?? null;
      if (!depotId) {
        // Adopt a depot nobody runs yet (e.g. one carried over by the
        // multi-depot migration) before creating a new one.
        const unassigned = await prisma.depot.findFirst({
          where: { officer: null },
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        });
        depotId = unassigned?.id ?? (await prisma.$transaction((tx) => createDepotRecord(tx, { name: demo.name }))).id;
        const passwordHash = await hashPassword(DEMO_PASSWORD);
        await prisma.user.upsert({
          where: { email: demo.officer.email },
          create: { email: demo.officer.email, name: demo.officer.name, role: "DEPOT_OFFICER", depotId, passwordHash },
          update: { depotId },
        });
        created.push(`officer ${demo.officer.email}`);
      }
      await prisma.$transaction((tx) => loadDemoScenario(tx, depotId, { clearHistory }), { timeout: 30_000 });
      depotIds.push(depotId);
    }

    // Demo data was just reloaded, so (re)link the chief to the new A-01.
    const shelter = await prisma.shelter.findUniqueOrThrow({
      where: { depotId_code: { depotId: depotIds[0], code: DEMO_CHIEF.shelterCode } },
    });
    const chief = await prisma.user.findUnique({ where: { email: DEMO_CHIEF.email } });
    if (chief) {
      await prisma.user.update({ where: { id: chief.id }, data: { shelterId: shelter.id } });
    } else {
      await prisma.user.create({
        data: {
          email: DEMO_CHIEF.email,
          name: DEMO_CHIEF.name,
          role: "SHELTER_CHIEF",
          shelterId: shelter.id,
          passwordHash: await hashPassword(DEMO_PASSWORD),
        },
      });
      created.push(`shelter chief ${DEMO_CHIEF.email}`);
    }

    const [depots, shelters, resources, roads] = await Promise.all([
      prisma.depot.count(),
      prisma.shelter.count(),
      prisma.resource.count(),
      prisma.road.count(),
    ]);
    console.log(
      `Seeded demo scenario into ${depotIds.length} depots (${depots} total): ${shelters} shelters, ${resources} resources, ${roads} roads` +
        (clearHistory ? " (simulation history cleared)" : " (simulation history kept)"),
    );
    if (created.length > 0) {
      console.log(`Created accounts: ${created.join(", ")}`);
      if (!process.env.SEED_ADMIN_PASSWORD || !process.env.SEED_DEMO_PASSWORD) {
        console.warn(
          "Warning: default demo passwords were used. Set SEED_ADMIN_PASSWORD and SEED_DEMO_PASSWORD before seeding a shared database.",
        );
      }
    }
  } finally {
    await prisma.$disconnect();
  }
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
