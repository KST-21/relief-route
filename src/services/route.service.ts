import "server-only";
import { prisma } from "@/lib/db/client";
import { AppError, notFound } from "@/lib/errors";
import { analyseRoutes } from "@/lib/simulation/route-analysis";
import { orderedNodePair } from "@/lib/utils/graph";
import {
  nodePositionSchema,
  roadCreateSchema,
  roadUpdateSchema,
  type RoadCreateInput,
  type RoadUpdateValues,
} from "@/lib/validations/schemas";
import type { UrgencyLevel } from "@/types/domain";

export interface NetworkNode {
  id: string;
  label: string;
  kind: "DEPOT" | "SHELTER";
  position: { x: number; y: number };
  shelter: { id: string; code: string; name: string; urgency: UrgencyLevel; population: number } | null;
  depotName: string | null;
}

export interface NetworkRoad {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  fromLabel: string;
  toLabel: string;
  travelTime: number;
  blocked: boolean;
}

/** Loads a depot's road network and computes current shortest routes. */
export const getRoadNetwork = async (depotId: string) => {
  const [nodes, roads, depot, shelters] = await prisma.$transaction([
    prisma.graphNode.findMany({
      where: { depotId },
      include: { shelter: true, depot: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.road.findMany({ where: { fromNode: { depotId } }, orderBy: { createdAt: "asc" } }),
    prisma.depot.findUnique({ where: { id: depotId } }),
    prisma.shelter.findMany({ where: { depotId }, orderBy: { registrationOrder: "asc" } }),
  ]);
  const labelById = new Map(nodes.map((node) => [node.id, node.label]));

  const networkNodes: NetworkNode[] = nodes.map((node) => ({
    id: node.id,
    label: node.label,
    kind: node.kind,
    position: { x: node.positionX, y: node.positionY },
    shelter: node.shelter
      ? {
          id: node.shelter.id,
          code: node.shelter.code,
          name: node.shelter.name,
          urgency: node.shelter.urgency,
          population: node.shelter.population,
        }
      : null,
    depotName: node.depot?.name ?? null,
  }));
  const networkRoads: NetworkRoad[] = roads.map((road) => ({
    id: road.id,
    fromNodeId: road.fromNodeId,
    toNodeId: road.toNodeId,
    fromLabel: labelById.get(road.fromNodeId) ?? "?",
    toLabel: labelById.get(road.toNodeId) ?? "?",
    travelTime: road.travelTime,
    blocked: road.blocked,
  }));

  const analysis = analyseRoutes({
    depotNodeId: depot?.nodeId ?? null,
    nodes: nodes.map((node) => ({ id: node.id, label: node.label, kind: node.kind })),
    roads: networkRoads,
    shelters,
  });

  return { nodes: networkNodes, roads: networkRoads, depot, analysis };
};
export type RoadNetwork = Awaited<ReturnType<typeof getRoadNetwork>>;

export const createRoad = async (depotId: string, input: RoadCreateInput) => {
  const values = roadCreateSchema.parse(input);
  const [fromNodeId, toNodeId] = orderedNodePair(values.fromNodeId, values.toNodeId);
  const nodes = await prisma.graphNode.findMany({ where: { depotId, id: { in: [fromNodeId, toNodeId] } } });
  if (nodes.length !== 2) {
    throw new AppError("VALIDATION", "Both ends of the road must be existing nodes.");
  }
  const existing = await prisma.road.findUnique({ where: { fromNodeId_toNodeId: { fromNodeId, toNodeId } } });
  if (existing) {
    throw new AppError("CONFLICT", "These two nodes are already connected by a road.", {
      toNodeId: "A road between these nodes already exists",
    });
  }
  return prisma.road.create({
    data: { fromNodeId, toNodeId, travelTime: values.travelTime, blocked: values.blocked },
  });
};

export const updateRoad = async (depotId: string, id: string, input: RoadUpdateValues) => {
  const values = roadUpdateSchema.parse(input);
  if (!(await prisma.road.findFirst({ where: { id, fromNode: { depotId } } }))) throw notFound("Road");
  return prisma.road.update({ where: { id }, data: values });
};

export const deleteRoad = async (depotId: string, id: string) => {
  if (!(await prisma.road.findFirst({ where: { id, fromNode: { depotId } } }))) throw notFound("Road");
  return prisma.road.delete({ where: { id } });
};

export const updateNodePosition = async (depotId: string, id: string, position: { x: number; y: number }) => {
  const values = nodePositionSchema.parse(position);
  if (!(await prisma.graphNode.findFirst({ where: { id, depotId } }))) throw notFound("Node");
  return prisma.graphNode.update({
    where: { id },
    data: { positionX: Math.round(values.x), positionY: Math.round(values.y) },
  });
};
