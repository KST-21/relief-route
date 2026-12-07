import "server-only";
import { indexBy } from "@/algorithms/hashing";
import { prisma } from "@/lib/db/client";
import { AppError, notFound } from "@/lib/errors";
import {
  shelterFormSchema,
  shelterRequestsSchema,
  shelterUpdateSchema,
  type ShelterFormInput,
  type ShelterRequestsValues,
  type ShelterUpdateValues,
} from "@/lib/validations/schemas";

const shelterInclude = {
  requests: { include: { resource: true }, orderBy: { resource: { createdAt: "asc" } } },
} as const;

export const listShelters = async () => {
  return prisma.shelter.findMany({
    orderBy: { registrationOrder: "asc" },
    include: shelterInclude,
  });
};
export type ShelterWithRequests = Awaited<ReturnType<typeof listShelters>>[number];

export const getShelter = async (id: string) => {
  const shelter = await prisma.shelter.findUnique({ where: { id }, include: shelterInclude });
  if (!shelter) throw notFound("Shelter");
  return shelter;
};

export const isShelterCodeTaken = async (code: string) => {
  return (await prisma.shelter.count({ where: { code: code.toUpperCase() } })) > 0;
};

/**
 * Registers a shelter. Its graph node is created in the same transaction,
 * so every shelter is always a node of the road network.
 */
export const createShelter = async (input: ShelterFormInput) => {
  const values = shelterFormSchema.parse(input);
  if (await isShelterCodeTaken(values.code)) {
    throw new AppError("CONFLICT", `Shelter ID "${values.code}" is already registered.`, {
      code: "This shelter ID is already in use",
    });
  }
  const depot = await prisma.depot.findFirst({ include: { node: true } });
  return prisma.$transaction(async (tx) => {
    const node = await tx.graphNode.create({
      data: {
        label: values.code,
        kind: "SHELTER",
        // Place new nodes to the right of the depot so they are visible.
        positionX: (depot?.node.positionX ?? 0) + 250 + Math.round(Math.random() * 200),
        positionY: (depot?.node.positionY ?? 0) + Math.round(Math.random() * 300 - 150),
      },
    });
    return tx.shelter.create({
      data: {
        code: values.code,
        name: values.name,
        population: values.population,
        urgency: values.urgency,
        nodeId: node.id,
      },
    });
  });
};

/** Updates editable fields. The shelter ID (code) is immutable. */
export const updateShelter = async (id: string, input: ShelterUpdateValues) => {
  const values = shelterUpdateSchema.parse(input);
  const existing = await prisma.shelter.findUnique({ where: { id } });
  if (!existing) throw notFound("Shelter");
  return prisma.shelter.update({ where: { id }, data: values });
};

/**
 * Deletes a shelter together with its graph node, roads and requests.
 * Historical simulation results are not affected.
 */
export const deleteShelter = async (id: string) => {
  const shelter = await prisma.shelter.findUnique({ where: { id } });
  if (!shelter) throw notFound("Shelter");
  // Shelter, requests and roads cascade from the node.
  await prisma.graphNode.delete({ where: { id: shelter.nodeId } });
  return shelter;
};

/**
 * Replaces a shelter's supply requests. Zero-quantity rows are removed.
 * Runs in a transaction so the request set is updated atomically.
 */
export const setShelterRequests = async (shelterId: string, input: ShelterRequestsValues) => {
  const { requests } = shelterRequestsSchema.parse(input);
  const shelter = await prisma.shelter.findUnique({ where: { id: shelterId } });
  if (!shelter) throw notFound("Shelter");

  const resources = await prisma.resource.findMany();
  const resourceTable = indexBy(resources, (resource) => resource.id);
  for (const request of requests) {
    if (!resourceTable.has(request.resourceId)) {
      throw new AppError("VALIDATION", "One of the selected resources no longer exists.");
    }
  }

  await prisma.$transaction([
    prisma.shelterRequest.deleteMany({
      where: {
        shelterId,
        resourceId: { in: requests.filter((r) => r.quantity === 0).map((r) => r.resourceId) },
      },
    }),
    ...requests
      .filter((request) => request.quantity > 0)
      .map((request) =>
        prisma.shelterRequest.upsert({
          where: { shelterId_resourceId: { shelterId, resourceId: request.resourceId } },
          create: { shelterId, resourceId: request.resourceId, quantity: request.quantity },
          update: { quantity: request.quantity },
        }),
      ),
  ]);
  return getShelter(shelterId);
};

/** Allocation lines recorded for this shelter across all simulation runs. */
export const getShelterAllocationHistory = async (shelterId: string, take = 50) => {
  return prisma.allocationResult.findMany({
    where: { shelterId },
    orderBy: [{ run: { executedAt: "desc" } }, { strategy: "asc" }, { resourceCode: "asc" }],
    take,
    include: { run: { select: { id: true, runNumber: true, executedAt: true, mode: true } } },
  });
};

/**
 * Unmet demand for this shelter from the most recent run that included it,
 * per strategy.
 */
export const getShelterLatestUnmetDemand = async (shelterId: string) => {
  const latest = await prisma.allocationResult.findFirst({
    where: { shelterId },
    orderBy: { run: { executedAt: "desc" } },
    select: { runId: true, run: { select: { runNumber: true, executedAt: true, mode: true } } },
  });
  if (!latest) return null;
  const lines = await prisma.allocationResult.findMany({
    where: { shelterId, runId: latest.runId },
    orderBy: [{ strategy: "asc" }, { resourceCode: "asc" }],
  });
  return { run: { id: latest.runId, ...latest.run }, lines };
};
