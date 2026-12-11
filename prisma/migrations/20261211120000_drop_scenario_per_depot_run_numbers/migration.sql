-- Drop the per-depot Scenario (one row per depot, so its name added nothing
-- the depot did not already say) and columns that were written but never read.
-- Simulation runs are now numbered per depot: 1, 2, 3…

-- Runs no longer reference a scenario.
ALTER TABLE "SimulationRun" DROP CONSTRAINT "SimulationRun_scenarioId_fkey";
DROP INDEX "SimulationRun_scenarioId_idx";
DROP INDEX "SimulationRun_mode_idx";
ALTER TABLE "SimulationRun"
  DROP COLUMN "scenarioId",
  DROP COLUMN "scenarioName",
  DROP COLUMN "totalInitialStock";

DROP TABLE "Scenario";

-- Unused columns.
ALTER TABLE "RouteResult" DROP COLUMN "pathNodeIds";
ALTER TABLE "ShelterImage" DROP COLUMN "size";

-- Per-depot run numbers. Existing runs are renumbered in execution order.
ALTER TABLE "Depot" ADD COLUMN "lastRunNumber" INTEGER NOT NULL DEFAULT 0;

DROP INDEX "SimulationRun_runNumber_key";
ALTER TABLE "SimulationRun" ALTER COLUMN "runNumber" DROP DEFAULT;
DROP SEQUENCE IF EXISTS "SimulationRun_runNumber_seq";

UPDATE "SimulationRun" sr
SET "runNumber" = numbered.n
FROM (
  SELECT "id", ROW_NUMBER() OVER (PARTITION BY "depotId" ORDER BY "executedAt", "runNumber") AS n
  FROM "SimulationRun"
) numbered
WHERE sr."id" = numbered."id";

UPDATE "Depot" d
SET "lastRunNumber" = counts.last
FROM (SELECT "depotId", MAX("runNumber") AS last FROM "SimulationRun" GROUP BY "depotId") counts
WHERE d."id" = counts."depotId";

CREATE UNIQUE INDEX "SimulationRun_depotId_runNumber_key" ON "SimulationRun"("depotId", "runNumber");
