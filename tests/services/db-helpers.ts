import { describe } from "vitest";

/** `describe` that is skipped (with a reason) when no test database is configured. */
export const hasTestDatabase = Boolean(process.env.TEST_DATABASE_URL);

export const describeWithDb: typeof describe = hasTestDatabase
  ? describe
  : (describe.skip as typeof describe);

if (!hasTestDatabase) {
  console.warn("[tests] TEST_DATABASE_URL is not set — database service tests are skipped.");
}

/** The demo depot created by the latest `resetToDemo` call. */
export const demo = { depotId: "" };

/** Empties the test database, then creates one depot loaded with the demo scenario. */
export const resetToDemo = async (): Promise<string> => {
  const { prisma } = await import("@/lib/db/client");
  const { createDepotRecord, loadDemoScenario } = await import("@/lib/db/demo-data");
  await prisma.$executeRawUnsafe(
    'TRUNCATE "User", "Session", "ShelterRegistration", "ShelterImage", "Depot", "GraphNode", "Scenario", "Resource", "SimulationRun", "Allocation" CASCADE',
  );
  demo.depotId = await prisma.$transaction(
    async (tx) => {
      const depot = await createDepotRecord(tx, { name: "Central Supply Depot" });
      await loadDemoScenario(tx, depot.id, { clearHistory: true });
      return depot.id;
    },
    { timeout: 30_000 },
  );
  return demo.depotId;
};
