import "server-only";
import { prisma } from "@/lib/db/client";
import { AppError, notFound } from "@/lib/errors";
import {
  resourceCreateSchema,
  resourceImportSchema,
  resourceUpdateSchema,
  stockAdjustmentSchema,
  type ResourceCreateInput,
  type ResourceImportInput,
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

/** Lists a depot's resources with total requested demand and shortfall. */
export const listResources = async (depotId: string): Promise<ResourceWithDemand[]> => {
  // Independent reads: no transaction, so they don't pin a pooled connection.
  const [resources, demand] = await Promise.all([
    prisma.resource.findMany({ where: { depotId }, orderBy: [{ createdAt: "asc" }, { code: "asc" }] }),
    prisma.shelterRequest.groupBy({
      by: ["resourceId"],
      where: { resource: { depotId } },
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
};

/**
 * A depot's resources without stock levels, for shelter chiefs choosing
 * what to request (they may not see depot inventory).
 */
export const listResourceOptions = async (depotId: string) => {
  return prisma.resource.findMany({
    where: { depotId },
    orderBy: [{ createdAt: "asc" }, { code: "asc" }],
    select: { id: true, code: true, name: true, unit: true },
  });
};

export const getResource = async (depotId: string, id: string) => {
  const resource = await prisma.resource.findFirst({
    where: { id, depotId },
    include: {
      adjustments: {
        orderBy: { createdAt: "desc" },
        take: 50,
        include: { allocation: { select: { id: true, allocationNumber: true, note: true } } },
      },
      requests: { include: { shelter: true }, orderBy: { shelter: { registrationOrder: "asc" } } },
    },
  });
  if (!resource) throw notFound("Resource");
  return resource;
};

export const createResource = async (depotId: string, input: ResourceCreateInput) => {
  const values = resourceCreateSchema.parse(input);
  if (await prisma.resource.findUnique({ where: { depotId_code: { depotId, code: values.code } } })) {
    throw new AppError("CONFLICT", `Resource ID "${values.code}" already exists.`, {
      code: "This resource ID is already in use",
    });
  }
  return prisma.$transaction(async (tx) => {
    const resource = await tx.resource.create({
      data: {
        depotId,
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
};

/** Updates descriptive fields. Stock changes go through `adjustStock`. */
export const updateResource = async (depotId: string, id: string, input: ResourceUpdateInput) => {
  const values = resourceUpdateSchema.parse(input);
  if (!(await prisma.resource.findFirst({ where: { id, depotId } }))) throw notFound("Resource");
  return prisma.resource.update({
    where: { id },
    data: { name: values.name, unit: values.unit, description: values.description ?? null },
  });
};

/**
 * Adjusts available stock and records the change.
 *
 * The update is guarded by the stock value read inside the transaction
 * (optimistic concurrency), so two concurrent adjustments cannot push
 * inventory below zero.
 */
export const adjustStock = async (depotId: string, id: string, input: StockAdjustmentInput) => {
  const values = stockAdjustmentSchema.parse(input);
  return prisma.$transaction(async (tx) => {
    const resource = await tx.resource.findFirst({ where: { id, depotId } });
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
};

/**
 * Applies a CSV import in one transaction: new codes create resources,
 * existing codes update them. Blank fields keep current values. In "SET"
 * mode the quantity replaces stock; in "ADD" mode it is added to it.
 * Every stock change is logged as an inventory adjustment.
 */
export const importResources = async (depotId: string, input: ResourceImportInput) => {
  const { mode, rows, reason: note } = resourceImportSchema.parse(input);
  const reason = note ? `CSV import: ${note}` : "CSV import";
  return prisma.$transaction(
    async (tx) => {
      const existing = await tx.resource.findMany({ where: { depotId, code: { in: rows.map((row) => row.code) } } });
      const byCode = new Map(existing.map((resource) => [resource.code, resource]));
      const counts = { created: 0, updated: 0, unchanged: 0 };

      for (const row of rows) {
        const current = byCode.get(row.code);
        if (!current) {
          if (!row.name || !row.unit) {
            throw new AppError("VALIDATION", `New resource ${row.code} needs a name and a unit.`);
          }
          const quantity = row.quantity ?? 0;
          const resource = await tx.resource.create({
            data: {
              depotId,
              code: row.code,
              name: row.name,
              unit: row.unit,
              description: row.description ?? null,
              availableQuantity: quantity,
            },
          });
          if (quantity > 0) {
            await tx.inventoryAdjustment.create({
              data: { resourceId: resource.id, delta: quantity, quantityBefore: 0, quantityAfter: quantity, reason },
            });
          }
          counts.created++;
          continue;
        }

        const before = current.availableQuantity;
        const after = row.quantity === undefined ? before : mode === "ADD" ? before + row.quantity : row.quantity;
        const details = {
          name: row.name ?? current.name,
          unit: row.unit ?? current.unit,
          description: row.description ?? current.description,
        };
        const detailsChanged =
          details.name !== current.name || details.unit !== current.unit || details.description !== current.description;
        if (!detailsChanged && after === before) {
          counts.unchanged++;
          continue;
        }

        const updated = await tx.resource.updateMany({
          where: { id: current.id, availableQuantity: before },
          data: { ...details, availableQuantity: after },
        });
        if (updated.count !== 1) {
          throw new AppError("CONFLICT", `Stock of ${row.code} changed during the import. Please try again.`);
        }
        if (after !== before) {
          await tx.inventoryAdjustment.create({
            data: { resourceId: current.id, delta: after - before, quantityBefore: before, quantityAfter: after, reason },
          });
        }
        counts.updated++;
      }
      return counts;
    },
    { maxWait: 10_000, timeout: 60_000 },
  );
};

/** Deletes a resource and its shelter requests. History is unaffected. */
export const deleteResource = async (depotId: string, id: string) => {
  const resource = await prisma.resource.findFirst({ where: { id, depotId } });
  if (!resource) throw notFound("Resource");
  await prisma.resource.delete({ where: { id } });
  return resource;
};

/**
 * Stock changes across the depot, newest first: manual adjustments, CSV
 * imports and committed allocations. Optionally limited to one resource.
 */
export const listInventoryAdjustments = async (
  depotId: string,
  options: { resourceId?: string; take?: number } = {},
) => {
  return prisma.inventoryAdjustment.findMany({
    where: { resource: { depotId }, ...(options.resourceId ? { resourceId: options.resourceId } : {}) },
    orderBy: { createdAt: "desc" },
    take: options.take ?? 200,
    include: {
      resource: { select: { id: true, code: true, name: true, unit: true } },
      allocation: { select: { id: true, allocationNumber: true, note: true } },
    },
  });
};

/** Allocation lines for this resource across simulation runs. */
export const getResourceAllocationHistory = async (depotId: string, resourceId: string, take = 50) => {
  return prisma.allocationResult.findMany({
    where: { resourceId, run: { depotId } },
    orderBy: [{ run: { executedAt: "desc" } }, { strategy: "asc" }, { processingPosition: "asc" }],
    take,
    include: { run: { select: { id: true, runNumber: true, executedAt: true, mode: true } } },
  });
};
