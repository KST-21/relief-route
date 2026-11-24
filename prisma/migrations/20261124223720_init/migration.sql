-- CreateEnum
CREATE TYPE "UrgencyLevel" AS ENUM ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW');

-- CreateEnum
CREATE TYPE "NodeKind" AS ENUM ('DEPOT', 'SHELTER');

-- CreateEnum
CREATE TYPE "RunMode" AS ENUM ('REGISTRATION_ORDER', 'URGENCY_FIRST', 'COMPARISON');

-- CreateEnum
CREATE TYPE "Strategy" AS ENUM ('REGISTRATION_ORDER', 'URGENCY_FIRST');

-- CreateTable
CREATE TABLE "Scenario" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Scenario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Resource" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "availableQuantity" INTEGER NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Resource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InventoryAdjustment" (
    "id" TEXT NOT NULL,
    "resourceId" TEXT NOT NULL,
    "delta" INTEGER NOT NULL,
    "quantityBefore" INTEGER NOT NULL,
    "quantityAfter" INTEGER NOT NULL,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InventoryAdjustment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GraphNode" (
    "id" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "kind" "NodeKind" NOT NULL,
    "positionX" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "positionY" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GraphNode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Depot" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nodeId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Depot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Shelter" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "population" INTEGER NOT NULL,
    "urgency" "UrgencyLevel" NOT NULL,
    "registrationOrder" SERIAL NOT NULL,
    "registeredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "nodeId" TEXT NOT NULL,

    CONSTRAINT "Shelter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShelterRequest" (
    "id" TEXT NOT NULL,
    "shelterId" TEXT NOT NULL,
    "resourceId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShelterRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Road" (
    "id" TEXT NOT NULL,
    "fromNodeId" TEXT NOT NULL,
    "toNodeId" TEXT NOT NULL,
    "travelTime" INTEGER NOT NULL,
    "blocked" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Road_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SimulationRun" (
    "id" TEXT NOT NULL,
    "runNumber" SERIAL NOT NULL,
    "scenarioId" TEXT,
    "scenarioName" TEXT NOT NULL,
    "mode" "RunMode" NOT NULL,
    "executedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "scenarioSnapshot" JSONB NOT NULL,
    "strategyResults" JSONB NOT NULL,
    "routeMetrics" JSONB NOT NULL,
    "totalRequested" INTEGER NOT NULL,
    "totalInitialStock" INTEGER NOT NULL,
    "shelterCount" INTEGER NOT NULL,
    "durationMs" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "SimulationRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AllocationResult" (
    "id" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "strategy" "Strategy" NOT NULL,
    "processingPosition" INTEGER NOT NULL,
    "shelterId" TEXT NOT NULL,
    "shelterCode" TEXT NOT NULL,
    "shelterName" TEXT NOT NULL,
    "urgency" "UrgencyLevel" NOT NULL,
    "resourceId" TEXT NOT NULL,
    "resourceCode" TEXT NOT NULL,
    "resourceName" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "requested" INTEGER NOT NULL,
    "allocated" INTEGER NOT NULL,
    "unmet" INTEGER NOT NULL,
    "stockBefore" INTEGER NOT NULL,
    "stockAfter" INTEGER NOT NULL,

    CONSTRAINT "AllocationResult_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RouteResult" (
    "id" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "shelterId" TEXT NOT NULL,
    "shelterCode" TEXT NOT NULL,
    "shelterName" TEXT NOT NULL,
    "reachable" BOOLEAN NOT NULL,
    "totalTravelTime" INTEGER,
    "hops" INTEGER NOT NULL,
    "pathLabels" TEXT[],
    "pathNodeIds" TEXT[],

    CONSTRAINT "RouteResult_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Resource_code_key" ON "Resource"("code");

-- CreateIndex
CREATE INDEX "InventoryAdjustment_resourceId_createdAt_idx" ON "InventoryAdjustment"("resourceId", "createdAt");

-- CreateIndex
CREATE INDEX "GraphNode_kind_idx" ON "GraphNode"("kind");

-- CreateIndex
CREATE UNIQUE INDEX "Depot_nodeId_key" ON "Depot"("nodeId");

-- CreateIndex
CREATE UNIQUE INDEX "Shelter_code_key" ON "Shelter"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Shelter_registrationOrder_key" ON "Shelter"("registrationOrder");

-- CreateIndex
CREATE UNIQUE INDEX "Shelter_nodeId_key" ON "Shelter"("nodeId");

-- CreateIndex
CREATE INDEX "Shelter_urgency_idx" ON "Shelter"("urgency");

-- CreateIndex
CREATE INDEX "ShelterRequest_resourceId_idx" ON "ShelterRequest"("resourceId");

-- CreateIndex
CREATE UNIQUE INDEX "ShelterRequest_shelterId_resourceId_key" ON "ShelterRequest"("shelterId", "resourceId");

-- CreateIndex
CREATE INDEX "Road_toNodeId_idx" ON "Road"("toNodeId");

-- CreateIndex
CREATE UNIQUE INDEX "Road_fromNodeId_toNodeId_key" ON "Road"("fromNodeId", "toNodeId");

-- CreateIndex
CREATE UNIQUE INDEX "SimulationRun_runNumber_key" ON "SimulationRun"("runNumber");

-- CreateIndex
CREATE INDEX "SimulationRun_executedAt_idx" ON "SimulationRun"("executedAt");

-- CreateIndex
CREATE INDEX "SimulationRun_mode_idx" ON "SimulationRun"("mode");

-- CreateIndex
CREATE INDEX "SimulationRun_scenarioId_idx" ON "SimulationRun"("scenarioId");

-- CreateIndex
CREATE INDEX "AllocationResult_runId_strategy_idx" ON "AllocationResult"("runId", "strategy");

-- CreateIndex
CREATE INDEX "AllocationResult_shelterId_idx" ON "AllocationResult"("shelterId");

-- CreateIndex
CREATE INDEX "AllocationResult_resourceId_idx" ON "AllocationResult"("resourceId");

-- CreateIndex
CREATE INDEX "RouteResult_shelterId_idx" ON "RouteResult"("shelterId");

-- CreateIndex
CREATE UNIQUE INDEX "RouteResult_runId_shelterId_key" ON "RouteResult"("runId", "shelterId");

-- AddForeignKey
ALTER TABLE "InventoryAdjustment" ADD CONSTRAINT "InventoryAdjustment_resourceId_fkey" FOREIGN KEY ("resourceId") REFERENCES "Resource"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Depot" ADD CONSTRAINT "Depot_nodeId_fkey" FOREIGN KEY ("nodeId") REFERENCES "GraphNode"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Shelter" ADD CONSTRAINT "Shelter_nodeId_fkey" FOREIGN KEY ("nodeId") REFERENCES "GraphNode"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShelterRequest" ADD CONSTRAINT "ShelterRequest_shelterId_fkey" FOREIGN KEY ("shelterId") REFERENCES "Shelter"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShelterRequest" ADD CONSTRAINT "ShelterRequest_resourceId_fkey" FOREIGN KEY ("resourceId") REFERENCES "Resource"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Road" ADD CONSTRAINT "Road_fromNodeId_fkey" FOREIGN KEY ("fromNodeId") REFERENCES "GraphNode"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Road" ADD CONSTRAINT "Road_toNodeId_fkey" FOREIGN KEY ("toNodeId") REFERENCES "GraphNode"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SimulationRun" ADD CONSTRAINT "SimulationRun_scenarioId_fkey" FOREIGN KEY ("scenarioId") REFERENCES "Scenario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AllocationResult" ADD CONSTRAINT "AllocationResult_runId_fkey" FOREIGN KEY ("runId") REFERENCES "SimulationRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RouteResult" ADD CONSTRAINT "RouteResult_runId_fkey" FOREIGN KEY ("runId") REFERENCES "SimulationRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;
