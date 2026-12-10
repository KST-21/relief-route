-- Link stock changes made by an allocation to that allocation, so the stock
-- history can show its note and link to its report.

-- AlterTable
ALTER TABLE "InventoryAdjustment" ADD COLUMN "allocationId" TEXT;

-- Backfill: allocations recorded their changes with the reason "Allocation #N".
UPDATE "InventoryAdjustment" ia
SET "allocationId" = a."id"
FROM "Allocation" a, "Resource" r
WHERE ia."resourceId" = r."id"
  AND r."depotId" = a."depotId"
  AND ia."reason" = 'Allocation #' || a."allocationNumber";

-- CreateIndex
CREATE INDEX "InventoryAdjustment_allocationId_idx" ON "InventoryAdjustment"("allocationId");

-- AddForeignKey
ALTER TABLE "InventoryAdjustment" ADD CONSTRAINT "InventoryAdjustment_allocationId_fkey" FOREIGN KEY ("allocationId") REFERENCES "Allocation"("id") ON DELETE SET NULL ON UPDATE CASCADE;
