/**
 * Shortest-route analysis for a scenario: builds the adjacency-list graph
 * and runs Dijkstra once from the depot.
 *
 * Pure function, used both by the live Route Planner and when a
 * simulation run is recorded.
 */
import { buildGraph, edgeCount } from "@/algorithms/graph";
import { shortestRoutes, type DijkstraMetrics } from "@/algorithms/dijkstra";
import type { GraphNodeSnapshot, RoadSnapshot, ShelterSnapshot } from "@/types/domain";

export interface ShelterRoute {
  shelterId: string;
  shelterCode: string;
  shelterName: string;
  nodeId: string;
  reachable: boolean;
  totalTravelTime: number | null;
  hops: number;
  pathNodeIds: string[];
  pathLabels: string[];
  roadIds: string[];
}

export interface RouteAnalysis {
  depotNodeId: string | null;
  routes: ShelterRoute[];
  reachableCount: number;
  unreachableCount: number;
  /** Sum of each reachable shelter's depot → shelter travel time. */
  totalTravelTime: number;
  graph: { nodes: number; roads: number; blockedRoads: number };
  metrics: DijkstraMetrics | null;
  settledOrder: string[];
}

export const analyseRoutes = (input: {
  depotNodeId: string | null;
  nodes: readonly GraphNodeSnapshot[];
  roads: readonly RoadSnapshot[];
  shelters: readonly Pick<ShelterSnapshot, "id" | "code" | "name" | "nodeId">[];
}): RouteAnalysis => {
  const graph = buildGraph(input.nodes, input.roads);
  const labelById = new Map(input.nodes.map((node) => [node.id, node.label]));
  const graphStats = {
    nodes: graph.size,
    roads: edgeCount(graph),
    blockedRoads: input.roads.filter((road) => road.blocked).length,
  };

  if (!input.depotNodeId || !graph.has(input.depotNodeId)) {
    return {
      depotNodeId: null,
      routes: input.shelters.map((shelter) => ({
        shelterId: shelter.id,
        shelterCode: shelter.code,
        shelterName: shelter.name,
        nodeId: shelter.nodeId,
        reachable: false,
        totalTravelTime: null,
        hops: 0,
        pathNodeIds: [],
        pathLabels: [],
        roadIds: [],
      })),
      reachableCount: 0,
      unreachableCount: input.shelters.length,
      totalTravelTime: 0,
      graph: graphStats,
      metrics: null,
      settledOrder: [],
    };
  }

  const { routes, result } = shortestRoutes(
    graph,
    input.depotNodeId,
    input.shelters.map((shelter) => shelter.nodeId),
  );

  const shelterRoutes: ShelterRoute[] = input.shelters.map((shelter, index) => {
    const route = routes[index];
    return {
      shelterId: shelter.id,
      shelterCode: shelter.code,
      shelterName: shelter.name,
      nodeId: shelter.nodeId,
      reachable: route.reachable,
      totalTravelTime: route.totalTravelTime,
      hops: route.hops,
      pathNodeIds: route.nodes,
      pathLabels: route.nodes.map((id) => labelById.get(id) ?? id),
      roadIds: route.roadIds,
    };
  });

  const reachable = shelterRoutes.filter((route) => route.reachable);
  return {
    depotNodeId: input.depotNodeId,
    routes: shelterRoutes,
    reachableCount: reachable.length,
    unreachableCount: shelterRoutes.length - reachable.length,
    totalTravelTime: reachable.reduce((total, route) => total + (route.totalTravelTime ?? 0), 0),
    graph: graphStats,
    metrics: result.metrics,
    settledOrder: result.settledOrder.map((id) => labelById.get(id) ?? id),
  };
};
