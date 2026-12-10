-- Authentication, roles and multi-depot support.
--
-- Every depot now owns its scenario: scenario, resources, graph nodes,
-- shelters, simulation runs and allocations carry a "depotId". Existing data
-- is assigned to the existing depot (one is created if data exists without a
-- depot), so an upgraded database keeps working with no manual steps.

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('ADMIN', 'DEPOT_OFFICER', 'SHELTER_CHIEF');

-- CreateEnum
CREATE TYPE "RegistrationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- Codes become unique per depot instead of globally.
DROP INDEX "Resource_code_key";
DROP INDEX "Shelter_code_key";

-- Replaced by depot-scoped indexes below.
DROP INDEX "Allocation_allocatedAt_idx";
DROP INDEX "GraphNode_kind_idx";
DROP INDEX "Shelter_urgency_idx";
DROP INDEX "SimulationRun_executedAt_idx";

-- Added as nullable, backfilled, then made required.
ALTER TABLE "Allocation" ADD COLUMN "depotId" TEXT;
ALTER TABLE "GraphNode" ADD COLUMN "depotId" TEXT;
ALTER TABLE "Resource" ADD COLUMN "depotId" TEXT;
ALTER TABLE "Scenario" ADD COLUMN "depotId" TEXT;
ALTER TABLE "Shelter" ADD COLUMN "depotId" TEXT;
ALTER TABLE "SimulationRun" ADD COLUMN "depotId" TEXT;

DO $$
DECLARE
  main_depot TEXT;
  keep_scenario TEXT;
BEGIN
  SELECT "id" INTO main_depot FROM "Depot" ORDER BY "createdAt" ASC, "id" ASC LIMIT 1;

  IF main_depot IS NULL AND (
    EXISTS (SELECT 1 FROM "Resource") OR EXISTS (SELECT 1 FROM "GraphNode") OR
    EXISTS (SELECT 1 FROM "SimulationRun") OR EXISTS (SELECT 1 FROM "Allocation") OR
    EXISTS (SELECT 1 FROM "Scenario")
  ) THEN
    INSERT INTO "GraphNode" ("id", "label", "kind", "positionX", "positionY", "createdAt", "updatedAt")
    VALUES ('migrated_depot_node', 'Depot', 'DEPOT', 0, 0, NOW(), NOW());
    INSERT INTO "Depot" ("id", "name", "nodeId", "createdAt", "updatedAt")
    VALUES ('migrated_depot', 'Central Supply Depot', 'migrated_depot_node', NOW(), NOW());
    main_depot := 'migrated_depot';
  END IF;

  IF main_depot IS NOT NULL THEN
    -- Each depot owns its own node; everything else goes to the main depot.
    UPDATE "GraphNode" g SET "depotId" = d."id" FROM "Depot" d WHERE d."nodeId" = g."id";
    UPDATE "GraphNode" SET "depotId" = main_depot WHERE "depotId" IS NULL;
    UPDATE "Resource" SET "depotId" = main_depot;
    UPDATE "Shelter" SET "depotId" = main_depot;
    UPDATE "SimulationRun" SET "depotId" = main_depot;
    UPDATE "Allocation" SET "depotId" = main_depot;

    -- One scenario per depot: keep the oldest (runs of others lose only the link).
    SELECT "id" INTO keep_scenario FROM "Scenario" ORDER BY "createdAt" ASC, "id" ASC LIMIT 1;
    DELETE FROM "Scenario" WHERE keep_scenario IS NOT NULL AND "id" <> keep_scenario;
    UPDATE "Scenario" SET "depotId" = main_depot;
  END IF;
END $$;

ALTER TABLE "Allocation" ALTER COLUMN "depotId" SET NOT NULL;
ALTER TABLE "GraphNode" ALTER COLUMN "depotId" SET NOT NULL;
ALTER TABLE "Resource" ALTER COLUMN "depotId" SET NOT NULL;
ALTER TABLE "Scenario" ALTER COLUMN "depotId" SET NOT NULL;
ALTER TABLE "Shelter" ALTER COLUMN "depotId" SET NOT NULL;
ALTER TABLE "SimulationRun" ALTER COLUMN "depotId" SET NOT NULL;

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "UserRole" NOT NULL,
    "depotId" TEXT,
    "shelterId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShelterRegistration" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "depotId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "population" INTEGER NOT NULL,
    "urgency" "UrgencyLevel" NOT NULL,
    "status" "RegistrationStatus" NOT NULL DEFAULT 'PENDING',
    "reviewNote" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewedById" TEXT,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShelterRegistration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShelterImage" (
    "id" TEXT NOT NULL,
    "registrationId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "contentType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ShelterImage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE UNIQUE INDEX "User_depotId_key" ON "User"("depotId");
CREATE UNIQUE INDEX "User_shelterId_key" ON "User"("shelterId");
CREATE INDEX "Session_userId_idx" ON "Session"("userId");
CREATE UNIQUE INDEX "ShelterRegistration_userId_key" ON "ShelterRegistration"("userId");
CREATE INDEX "ShelterRegistration_depotId_status_idx" ON "ShelterRegistration"("depotId", "status");
CREATE INDEX "ShelterImage_registrationId_position_idx" ON "ShelterImage"("registrationId", "position");
CREATE INDEX "Allocation_depotId_allocatedAt_idx" ON "Allocation"("depotId", "allocatedAt");
CREATE INDEX "GraphNode_depotId_kind_idx" ON "GraphNode"("depotId", "kind");
CREATE UNIQUE INDEX "Resource_depotId_code_key" ON "Resource"("depotId", "code");
CREATE UNIQUE INDEX "Scenario_depotId_key" ON "Scenario"("depotId");
CREATE INDEX "Shelter_depotId_urgency_idx" ON "Shelter"("depotId", "urgency");
CREATE UNIQUE INDEX "Shelter_depotId_code_key" ON "Shelter"("depotId", "code");
CREATE INDEX "SimulationRun_depotId_executedAt_idx" ON "SimulationRun"("depotId", "executedAt");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_depotId_fkey" FOREIGN KEY ("depotId") REFERENCES "Depot"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "User" ADD CONSTRAINT "User_shelterId_fkey" FOREIGN KEY ("shelterId") REFERENCES "Shelter"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ShelterRegistration" ADD CONSTRAINT "ShelterRegistration_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ShelterRegistration" ADD CONSTRAINT "ShelterRegistration_depotId_fkey" FOREIGN KEY ("depotId") REFERENCES "Depot"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ShelterRegistration" ADD CONSTRAINT "ShelterRegistration_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ShelterImage" ADD CONSTRAINT "ShelterImage_registrationId_fkey" FOREIGN KEY ("registrationId") REFERENCES "ShelterRegistration"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Scenario" ADD CONSTRAINT "Scenario_depotId_fkey" FOREIGN KEY ("depotId") REFERENCES "Depot"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Resource" ADD CONSTRAINT "Resource_depotId_fkey" FOREIGN KEY ("depotId") REFERENCES "Depot"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- Deferred to commit: a depot and its own node reference each other, so a new
-- depot's node is inserted (inside a transaction) before the depot row exists.
-- Prisma does not model deferrability; this clause is invisible to its diffs.
ALTER TABLE "GraphNode" ADD CONSTRAINT "GraphNode_depotId_fkey" FOREIGN KEY ("depotId") REFERENCES "Depot"("id") ON DELETE CASCADE ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE "Shelter" ADD CONSTRAINT "Shelter_depotId_fkey" FOREIGN KEY ("depotId") REFERENCES "Depot"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SimulationRun" ADD CONSTRAINT "SimulationRun_depotId_fkey" FOREIGN KEY ("depotId") REFERENCES "Depot"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Allocation" ADD CONSTRAINT "Allocation_depotId_fkey" FOREIGN KEY ("depotId") REFERENCES "Depot"("id") ON DELETE CASCADE ON UPDATE CASCADE;
