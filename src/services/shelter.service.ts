import "server-only";
import { indexBy } from "@/algorithms/hashing";
import { prisma, type Tx } from "@/lib/db/client";
import { AppError, notFound } from "@/lib/errors";
import {
  shelterFormSchema,
  shelterRequestsSchema,
  shelterUpdateSchema,
  type ShelterFormInput,
  type ShelterFormValues,
  type ShelterRequestsValues,
  type ShelterUpdateValues,
} from "@/lib/validations/schemas";

const shelterInclude = {
  requests: { include: { resource: true }, orderBy: { resource: { createdAt: "asc" } } },
} as const;

export const listShelters = async (depotId: string) => {
  return prisma.shelter.findMany({
    where: { depotId },
    orderBy: { registrationOrder: "asc" },
    include: shelterInclude,
  });
};
export type ShelterWithRequests = Awaited<ReturnType<typeof listShelters>>[number];

export const getShelter = async (depotId: string, id: string) => {
  const shelter = await prisma.shelter.findFirst({ where: { id, depotId }, include: shelterInclude });
  if (!shelter) throw notFound("Shelter");
  return shelter;
};

export const isShelterCodeTaken = async (depotId: string, code: string, db: Tx | typeof prisma = prisma) => {
  return (await db.shelter.count({ where: { depotId, code: code.toUpperCase() } })) > 0;
};

const duplicateCode = (code: string) =>
  new AppError("CONFLICT", `Shelter ID "${code}" is already registered at this depot.`, {
    code: "This shelter ID is already in use",
  });

/**
 * Creates a shelter and its graph node inside an existing transaction, so
 * every shelter is always a node of its depot's road network.
 */
export const insertShelter = async (tx: Tx, depotId: string, values: ShelterFormValues) => {
  if (await isShelterCodeTaken(depotId, values.code, tx)) throw duplicateCode(values.code);
  const depot = await tx.depot.findUnique({ where: { id: depotId }, include: { node: true } });
  if (!depot) throw notFound("Depot");
  const node = await tx.graphNode.create({
    data: {
      depotId,
      label: values.code,
      kind: "SHELTER",
      // Place new nodes to the right of the depot so they are visible.
      positionX: depot.node.positionX + 250 + Math.round(Math.random() * 200),
      positionY: depot.node.positionY + Math.round(Math.random() * 300 - 150),
    },
  });
  return tx.shelter.create({
    data: {
      depotId,
      code: values.code,
      name: values.name,
      population: values.population,
      urgency: values.urgency,
      nodeId: node.id,
    },
  });
};

/**
 * Registers a shelter on its behalf (for shelters without an internet
 * connection). Officer-created shelters need no verification.
 */
export const createShelter = async (depotId: string, input: ShelterFormInput) => {
  const values = shelterFormSchema.parse(input);
  if (await isShelterCodeTaken(depotId, values.code)) throw duplicateCode(values.code);
  return prisma.$transaction((tx) => insertShelter(tx, depotId, values));
};

/** Updates editable fields. The shelter ID (code) is immutable. */
export const updateShelter = async (depotId: string, id: string, input: ShelterUpdateValues) => {
  const values = shelterUpdateSchema.parse(input);
  const existing = await prisma.shelter.findFirst({ where: { id, depotId } });
  if (!existing) throw notFound("Shelter");
  return prisma.shelter.update({ where: { id }, data: values });
};

/**
 * Deletes a shelter together with its graph node, roads and requests.
 * Historical simulation results are not affected. A shelter chief linked
 * to it keeps their account but loses access to the shelter.
 */
export const deleteShelter = async (depotId: string, id: string) => {
  const shelter = await prisma.shelter.findFirst({ where: { id, depotId } });
  if (!shelter) throw notFound("Shelter");
  // Shelter, requests and roads cascade from the node.
  await prisma.graphNode.delete({ where: { id: shelter.nodeId } });
  return shelter;
};

/**
 * Replaces a shelter's supply requests. Zero-quantity rows are removed.
 * Runs in a transaction so the request set is updated atomically.
 */
export const setShelterRequests = async (depotId: string, shelterId: string, input: ShelterRequestsValues) => {
  const { requests } = shelterRequestsSchema.parse(input);
  const shelter = await prisma.shelter.findFirst({ where: { id: shelterId, depotId } });
  if (!shelter) throw notFound("Shelter");

  // Only this depot's resources can be requested.
  const resources = await prisma.resource.findMany({ where: { depotId }, select: { id: true } });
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
  return getShelter(depotId, shelterId);
};

/** Allocation lines recorded for this shelter across the depot's simulation runs. */
export const getShelterAllocationHistory = async (depotId: string, shelterId: string, take = 50) => {
  return prisma.allocationResult.findMany({
    where: { shelterId, run: { depotId } },
    orderBy: [{ run: { executedAt: "desc" } }, { strategy: "asc" }, { resourceCode: "asc" }],
    take,
    include: { run: { select: { id: true, runNumber: true, executedAt: true, mode: true } } },
  });
};

/**
 * Unmet demand for this shelter from the most recent run that included it,
 * per strategy.
 */
export const getShelterLatestUnmetDemand = async (depotId: string, shelterId: string) => {
  const latest = await prisma.allocationResult.findFirst({
    where: { shelterId, run: { depotId } },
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

/**
 * A shelter chief's own shelter, with its depot. The caller passes the
 * shelter id from the chief's session, never from the request.
 */
export const getChiefShelter = async (shelterId: string) => {
  return prisma.shelter.findUnique({
    where: { id: shelterId },
    include: { ...shelterInclude, depot: { select: { id: true, name: true } } },
  });
};
