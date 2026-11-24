import "server-only";
import { prisma } from "@/lib/db/client";
import { AppError, notFound } from "@/lib/errors";
import {
  resourceCreateSchema,
  resourceUpdateSchema,
  stockAdjustmentSchema,
  type ResourceCreateInput,
  type ResourceUpdateInput,
  type StockAdjustmentInput,
} from "@/lib/validations/schemas";

export interface ResourceWithDemand {
  id: string;
  code: string;
  name: string;
  unit: string;
  availableQuantity: number;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
  totalRequested: number;
  requestCount: number;
  shortfall: number;
  insufficient: boolean;
}

/** Lists resources with total requested demand and shortfall. */
export async function listResources(): Promise<ResourceWithDemand[]> {
  const [resources, demand] = await prisma.$transaction([
    prisma.resource.findMany({ orderBy: [{ createdAt: "asc" }, { code: "asc" }] }),
    prisma.shelterRequest.groupBy({
      by: ["resourceId"],
      orderBy: { resourceId: "asc" },
      _sum: { quantity: true },
      _count: { _all: true },
    }),
  ]);
  const demandByResource = new Map(
    demand.map((row) => [
      row.resourceId,
      {
        total: row._sum?.quantity ?? 0,
        count: typeof row._count === "object" ? (row._count._all ?? 0) : 0,
      },
    ]),
  );
  return resources.map((resource) => {
    const resourceDemand = demandByResource.get(resource.id) ?? { total: 0, count: 0 };
    const shortfall = Math.max(0, resourceDemand.total - resource.availableQuantity);
    return {
      ...resource,
      totalRequested: resourceDemand.total,
      requestCount: resourceDemand.count,
      shortfall,
      insufficient: shortfall > 0,
    };
  });
}

export async function getResource(id: string) {
  const resource = await prisma.resource.findUnique({
    where: { id },
    include: {
      adjustments: { orderBy: { createdAt: "desc" }, take: 50 },
      requests: { include: { shelter: true }, orderBy: { shelter: { registrationOrder: "asc" } } },
    },
  });
  if (!resource) throw notFound("Resource");
  return resource;
}

export async function createResource(input: ResourceCreateInput) {
  const values = resourceCreateSchema.parse(input);
  if (await prisma.resource.findUnique({ where: { code: values.code } })) {
    throw new AppError("CONFLICT", `Resource ID "${values.code}" already exists.`, {
      code: "This resource ID is already in use",
    });
  }
  return prisma.$transaction(async (tx) => {
    const resource = await tx.resource.create({
      data: {
        code: values.code,
        name: values.name,
        unit: values.unit,
        description: values.description ?? null,
        availableQuantity: values.availableQuantity,
      },
    });
    if (values.availableQuantity > 0) {
      await tx.inventoryAdjustment.create({
        data: {
          resourceId: resource.id,
          delta: values.availableQuantity,
          quantityBefore: 0,
          quantityAfter: values.availableQuantity,
          reason: "Initial stock",
        },
      });
    }
    return resource;
  });
}

/** Updates descriptive fields. Stock changes go through `adjustStock`. */
export async function updateResource(id: string, input: ResourceUpdateInput) {
  const values = resourceUpdateSchema.parse(input);
  if (!(await prisma.resource.findUnique({ where: { id } }))) throw notFound("Resource");
  return prisma.resource.update({
    where: { id },
    data: { name: values.name, unit: values.unit, description: values.description ?? null },
  });
}

/**
 * Adjusts available stock and records the change.
 *
 * The update is guarded by the stock value read inside the transaction
 * (optimistic concurrency), so two concurrent adjustments cannot push
 * inventory below zero.
 */
export async function adjustStock(id: string, input: StockAdjustmentInput) {
  const values = stockAdjustmentSchema.parse(input);
  return prisma.$transaction(async (tx) => {
    const resource = await tx.resource.findUnique({ where: { id } });
    if (!resource) throw notFound("Resource");

    const before = resource.availableQuantity;
    const after =
      values.mode === "ADD" ? before + values.amount : values.mode === "REMOVE" ? before - values.amount : values.amount;

    if (after < 0) {
      throw new AppError(
        "VALIDATION",
        `Cannot remove ${values.amount} ${resource.unit}: only ${before} available.`,
        { amount: `At most ${before} can be removed` },
      );
    }
    if (after === before) {
      throw new AppError("VALIDATION", "The adjustment does not change the stock level.", {
        amount: "Enter an amount that changes the stock",
      });
    }

    const updated = await tx.resource.updateMany({
      where: { id, availableQuantity: before },
      data: { availableQuantity: after },
    });
    if (updated.count !== 1) {
      throw new AppError("CONFLICT", "Stock changed while you were editing. Please try again.");
    }
    await tx.inventoryAdjustment.create({
      data: { resourceId: id, delta: after - before, quantityBefore: before, quantityAfter: after, reason: values.reason ?? null },
    });
    return { ...resource, availableQuantity: after };
  });
}

/** Deletes a resource and its shelter requests. History is unaffected. */
export async function deleteResource(id: string) {
  const resource = await prisma.resource.findUnique({ where: { id } });
  if (!resource) throw notFound("Resource");
  await prisma.resource.delete({ where: { id } });
  return resource;
}

/** Allocation lines for this resource across simulation runs. */
export async function getResourceAllocationHistory(resourceId: string, take = 50) {
  return prisma.allocationResult.findMany({
    where: { resourceId },
    orderBy: [{ run: { executedAt: "desc" } }, { strategy: "asc" }, { processingPosition: "asc" }],
    take,
    include: { run: { select: { id: true, runNumber: true, executedAt: true, mode: true } } },
  });
}
