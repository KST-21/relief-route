import "server-only";
import { prisma } from "@/lib/db/client";
import { AppError, notFound } from "@/lib/errors";
import { analyseRoutes } from "@/lib/simulation/route-analysis";
import { commitAllocationSchema, type CommitAllocationInput } from "@/lib/validations/schemas";
import type { UrgencyLevel } from "@/types/domain";
import { captureScenarioSnapshot } from "@/services/scenario.service";

/**
 * Everything the Allocate page needs: live stock, shelters with their
 * outstanding requests, and whether each shelter can currently be reached
 * from the depot.
 */
export const getAllocationWorkspace = async (depotId: string) => {
  const snapshot = await captureScenarioSnapshot(depotId);
  const routes = snapshot.depot
    ? analyseRoutes({
        depotNodeId: snapshot.depot.nodeId,
        nodes: snapshot.nodes,
        roads: snapshot.roads,
        shelters: snapshot.shelters,
      }).routes
    : [];
  const reachable = Object.fromEntries(routes.map((route) => [route.shelterId, route.reachable]));

  return {
    hasDepot: snapshot.depot !== null,
    resources: snapshot.resources,
    shelters: snapshot.shelters.map((shelter) => ({
      ...shelter,
      // Unknown without a depot: treat as reachable rather than hide everyone.
      reachable: snapshot.depot ? (reachable[shelter.id] ?? false) : true,
    })),
  };
};
export type AllocationWorkspace = Awaited<ReturnType<typeof getAllocationWorkspace>>;

/**
 * Commits an allocation: stock leaves the depot and the shelters'
 * outstanding requests go down by what they received.
 *
 * Everything runs in one transaction against the values read inside it.
 * Stock and request updates are guarded by those values (optimistic
 * concurrency), so a concurrent change aborts the commit instead of
 * over-allocating.
 */
export const commitAllocation = async (depotId: string, input: CommitAllocationInput) => {
  const values = commitAllocationSchema.parse(input);

  return prisma.$transaction(
    async (tx) => {
      const resourceIds = [...new Set(values.items.map((item) => item.resourceId))];
      const shelterIds = [...new Set(values.items.map((item) => item.shelterId))];
      const [resources, shelters] = await Promise.all([
        // Scoped to the depot: another depot's stock or shelters read as missing.
        tx.resource.findMany({ where: { depotId, id: { in: resourceIds } } }),
        tx.shelter.findMany({ where: { depotId, id: { in: shelterIds } }, include: { requests: true } }),
      ]);
      const resourceById = new Map(resources.map((resource) => [resource.id, resource]));
      const shelterById = new Map(shelters.map((shelter) => [shelter.id, shelter]));

      const totalsByResource = new Map<string, number>();
      const items = values.items.map((item) => {
        const resource = resourceById.get(item.resourceId);
        if (!resource) throw new AppError("CONFLICT", "A resource in this allocation no longer exists. Reload and try again.");
        const shelter = shelterById.get(item.shelterId);
        if (!shelter) throw new AppError("CONFLICT", "A shelter in this allocation no longer exists. Reload and try again.");
        const request = shelter.requests.find((entry) => entry.resourceId === item.resourceId);
        const outstanding = request?.quantity ?? 0;
        if (!request || item.quantity > outstanding) {
          throw new AppError(
            "VALIDATION",
            `${shelter.code} only needs ${outstanding} ${resource.unit} of ${resource.name}, but ${item.quantity} were allocated.`,
          );
        }
        totalsByResource.set(resource.id, (totalsByResource.get(resource.id) ?? 0) + item.quantity);
        return { item, resource, shelter, request };
      });

      for (const [resourceId, total] of totalsByResource) {
        const resource = resourceById.get(resourceId)!;
        if (total > resource.availableQuantity) {
          throw new AppError(
            "VALIDATION",
            `Not enough ${resource.name}: ${total} ${resource.unit} allocated but only ${resource.availableQuantity} in stock.`,
          );
        }
      }

      const allocation = await tx.allocation.create({
        data: {
          depotId,
          strategy: values.strategy,
          note: values.note ?? null,
          totalQuantity: values.items.reduce((total, item) => total + item.quantity, 0),
          shelterCount: shelterIds.length,
          items: {
            createMany: {
              data: items.map(({ item, resource, shelter, request }) => ({
                shelterId: shelter.id,
                shelterCode: shelter.code,
                shelterName: shelter.name,
                urgency: shelter.urgency,
                resourceId: resource.id,
                resourceCode: resource.code,
                resourceName: resource.name,
                unit: resource.unit,
                requestedBefore: request.quantity,
                quantity: item.quantity,
              })),
            },
          },
        },
      });

      for (const [resourceId, total] of totalsByResource) {
        const before = resourceById.get(resourceId)!.availableQuantity;
        const updated = await tx.resource.updateMany({
          where: { id: resourceId, availableQuantity: before },
          data: { availableQuantity: before - total },
        });
        if (updated.count !== 1) throw new AppError("CONFLICT", "Stock changed while you were allocating. Reload and try again.");
        await tx.inventoryAdjustment.create({
          data: {
            resourceId,
            delta: -total,
            quantityBefore: before,
            quantityAfter: before - total,
            reason: `Allocation #${allocation.allocationNumber}`,
            allocationId: allocation.id,
          },
        });
      }

      for (const { item, request } of items) {
        const updated = await tx.shelterRequest.updateMany({
          where: { id: request.id, quantity: request.quantity },
          data: { quantity: request.quantity - item.quantity },
        });
        if (updated.count !== 1) {
          throw new AppError("CONFLICT", "Shelter requests changed while you were allocating. Reload and try again.");
        }
      }

      return allocation;
    },
    { maxWait: 10_000, timeout: 30_000 },
  );
};

/* ------------------------------------------------------------------ */
/* Reading allocation reports                                          */
/* ------------------------------------------------------------------ */

export const listAllocations = async (depotId: string, options: { page?: number; pageSize?: number } = {}) => {
  const pageSize = Math.min(Math.max(options.pageSize ?? 20, 1), 100);
  const page = Math.max(options.page ?? 1, 1);
  // A count and a page need no transaction (it would pin a pooled connection).
  const [total, allocations] = await Promise.all([
    prisma.allocation.count({ where: { depotId } }),
    prisma.allocation.findMany({
      where: { depotId },
      orderBy: { allocatedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { _count: { select: { items: true } } },
    }),
  ]);
  return {
    total,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
    allocations: allocations.map(({ _count, ...allocation }) => ({ ...allocation, itemCount: _count.items })),
  };
};
export type AllocationListItem = Awaited<ReturnType<typeof listAllocations>>["allocations"][number];

export interface AllocationShelterGroup {
  shelterId: string;
  shelterCode: string;
  shelterName: string;
  urgency: UrgencyLevel;
  totalQuantity: number;
  items: { resourceCode: string; resourceName: string; unit: string; requestedBefore: number; quantity: number }[];
}

export interface AllocationResourceTotal {
  resourceId: string;
  resourceCode: string;
  resourceName: string;
  unit: string;
  quantity: number;
  shelters: number;
  /** Stock before and after, from the inventory log written at commit time. */
  stockBefore: number | null;
  stockAfter: number | null;
}

/** One committed allocation, grouped by shelter and by resource. */
export const getAllocation = async (depotId: string, id: string) => {
  const allocation = await prisma.allocation.findFirst({
    where: { id, depotId },
    include: { items: { orderBy: [{ shelterCode: "asc" }, { resourceCode: "asc" }] } },
  });
  if (!allocation) throw notFound("Allocation");

  const adjustments = await prisma.inventoryAdjustment.findMany({
    where: { allocationId: allocation.id },
    select: { resourceId: true, quantityBefore: true, quantityAfter: true },
  });

  const shelters = new Map<string, AllocationShelterGroup>();
  const resources = new Map<string, AllocationResourceTotal>();
  for (const item of allocation.items) {
    const shelter = shelters.get(item.shelterId) ?? {
      shelterId: item.shelterId,
      shelterCode: item.shelterCode,
      shelterName: item.shelterName,
      urgency: item.urgency,
      totalQuantity: 0,
      items: [],
    };
    shelter.totalQuantity += item.quantity;
    shelter.items.push({
      resourceCode: item.resourceCode,
      resourceName: item.resourceName,
      unit: item.unit,
      requestedBefore: item.requestedBefore,
      quantity: item.quantity,
    });
    shelters.set(item.shelterId, shelter);

    const adjustment = adjustments.find((entry) => entry.resourceId === item.resourceId);
    const resource = resources.get(item.resourceId) ?? {
      resourceId: item.resourceId,
      resourceCode: item.resourceCode,
      resourceName: item.resourceName,
      unit: item.unit,
      quantity: 0,
      shelters: 0,
      stockBefore: adjustment?.quantityBefore ?? null,
      stockAfter: adjustment?.quantityAfter ?? null,
    };
    resource.quantity += item.quantity;
    resource.shelters += 1;
    resources.set(item.resourceId, resource);
  }

  return {
    ...allocation,
    shelters: [...shelters.values()],
    resources: [...resources.values()].sort((a, b) => a.resourceCode.localeCompare(b.resourceCode)),
  };
};
export type AllocationReport = Awaited<ReturnType<typeof getAllocation>>;

export const getAllocationTotals = async (depotId: string) => {
  const result = await prisma.allocation.aggregate({
    where: { depotId },
    _sum: { totalQuantity: true },
    _count: { _all: true },
  });
  return { totalQuantity: result._sum.totalQuantity ?? 0, count: result._count._all };
};

/**
 * Committed allocations received by one shelter, newest first. Used by the
 * shelter chief, who sees only their own shelter's lines.
 */
export const listShelterAllocationItems = async (depotId: string, shelterId: string, take = 200) => {
  return prisma.allocationItem.findMany({
    where: { shelterId, allocation: { depotId } },
    orderBy: [{ allocation: { allocatedAt: "desc" } }, { resourceCode: "asc" }],
    take,
    select: {
      id: true,
      resourceCode: true,
      resourceName: true,
      unit: true,
      requestedBefore: true,
      quantity: true,
      allocation: { select: { id: true, allocationNumber: true, allocatedAt: true } },
    },
  });
};
