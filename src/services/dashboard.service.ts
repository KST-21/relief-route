import "server-only";
import { prisma } from "@/lib/db/client";
import type { StoredStrategyResult } from "@/lib/simulation/types";
import { URGENCY_LEVELS, type UrgencyLevel } from "@/types/domain";
import { getAllocationTotals, listAllocations } from "@/services/allocation.service";
import { listResources } from "@/services/inventory.service";
import { countRuns, getRunReport, listRuns } from "@/services/simulation.service";

/** All dashboard figures, computed from persisted data. */
export const getDashboardData = async (depotId: string) => {
  const [resources, shelterCounts, pendingRequests, runCount, recent, allocationTotals, recentAllocations] = await Promise.all([
    listResources(depotId),
    prisma.shelter.groupBy({ by: ["urgency"], where: { depotId }, orderBy: { urgency: "asc" }, _count: { _all: true } }),
    prisma.shelterRequest.count({ where: { quantity: { gt: 0 }, shelter: { depotId } } }),
    countRuns(depotId),
    listRuns(depotId, { page: 1, pageSize: 1 }),
    getAllocationTotals(depotId),
    listAllocations(depotId, { page: 1, pageSize: 5 }),
  ]);

  const urgencyDistribution = URGENCY_LEVELS.map((urgency) => {
    const row = shelterCounts.find((entry) => entry.urgency === urgency);
    const count = row && typeof row._count === "object" ? (row._count._all ?? 0) : 0;
    return { urgency: urgency as UrgencyLevel, count };
  });

  const latestRun = recent.runs[0] ? await getRunReport(depotId, recent.runs[0].id) : null;
  const latestStrategies: StoredStrategyResult[] = latestRun?.strategies ?? [];

  return {
    totals: {
      available: resources.reduce((total, resource) => total + resource.availableQuantity, 0),
      requested: resources.reduce((total, resource) => total + resource.totalRequested, 0),
      shelters: urgencyDistribution.reduce((total, entry) => total + entry.count, 0),
      pendingRequests,
      completedRuns: runCount,
      allocated: allocationTotals.totalQuantity,
      allocations: allocationTotals.count,
    },
    resources,
    urgencyDistribution,
    recentAllocations: recentAllocations.allocations,
    latestRun: latestRun
      ? {
          id: latestRun.id,
          runNumber: latestRun.runNumber,
          mode: latestRun.mode,
          executedAt: latestRun.executedAt,
          strategies: latestStrategies.map((strategy) => ({
            strategy: strategy.strategy,
            summary: strategy.summary,
            resources: strategy.resources,
          })),
        }
      : null,
  };
};
export type DashboardData = Awaited<ReturnType<typeof getDashboardData>>;
