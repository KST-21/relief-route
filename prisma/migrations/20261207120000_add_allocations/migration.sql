-- CreateTable
CREATE TABLE "Allocation" (
    "id" TEXT NOT NULL,
    "allocationNumber" SERIAL NOT NULL,
    "strategy" "Strategy",
    "note" TEXT,
    "allocatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "totalQuantity" INTEGER NOT NULL,
    "shelterCount" INTEGER NOT NULL,

    CONSTRAINT "Allocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AllocationItem" (
    "id" TEXT NOT NULL,
    "allocationId" TEXT NOT NULL,
    "shelterId" TEXT NOT NULL,
    "shelterCode" TEXT NOT NULL,
    "shelterName" TEXT NOT NULL,
    "urgency" "UrgencyLevel" NOT NULL,
    "resourceId" TEXT NOT NULL,
    "resourceCode" TEXT NOT NULL,
    "resourceName" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "requestedBefore" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,

    CONSTRAINT "AllocationItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Allocation_allocationNumber_key" ON "Allocation"("allocationNumber");

-- CreateIndex
CREATE INDEX "Allocation_allocatedAt_idx" ON "Allocation"("allocatedAt");

-- CreateIndex
CREATE INDEX "AllocationItem_allocationId_idx" ON "AllocationItem"("allocationId");

-- CreateIndex
CREATE INDEX "AllocationItem_shelterId_idx" ON "AllocationItem"("shelterId");

-- CreateIndex
CREATE INDEX "AllocationItem_resourceId_idx" ON "AllocationItem"("resourceId");

-- AddForeignKey
ALTER TABLE "AllocationItem" ADD CONSTRAINT "AllocationItem_allocationId_fkey" FOREIGN KEY ("allocationId") REFERENCES "Allocation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

