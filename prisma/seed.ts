/**
 * Seeds the database with the fictional demonstration scenario.
 *
 *   npm run db:seed                 # load demo data, keep simulation history
 *   npm run db:seed -- --clear-history
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { loadDemoScenario } from "../src/lib/db/demo-data";

const main = async () => {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  const clearHistory = process.argv.includes("--clear-history");
  try {
    await prisma.$transaction((tx) => loadDemoScenario(tx, { clearHistory }), { timeout: 30_000 });
    const [shelters, resources, roads] = await Promise.all([
      prisma.shelter.count(),
      prisma.resource.count(),
      prisma.road.count(),
    ]);
    console.log(
      `Seeded demo scenario: ${shelters} shelters, ${resources} resources, ${roads} roads` +
        (clearHistory ? " (simulation history cleared)" : " (simulation history kept)"),
    );
  } finally {
    await prisma.$disconnect();
  }
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
