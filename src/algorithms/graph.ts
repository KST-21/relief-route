/**
 * Road Network Graph (adjacency list)
 * ===================================
 *
 * Nodes are the supply depot and shelters. Edges are roads weighted by
 * travel time in minutes.
 *
 *     Graph = Map<nodeId, Edge[]>
 *
 * Roads are two-way, so each road is stored twice: once in the source
 * node's list and once in the destination node's list.
 *
 * Why an adjacency list? Road networks are sparse (E is much smaller
 * than V²). An adjacency list uses O(V + E) memory and lets Dijkstra
 * iterate only a node's real neighbours, while an adjacency matrix
 * would use O(V²) memory and need an O(V) scan per node.
 *
 * Blocked roads stay in the list with `blocked: true`, so the UI can show
 * them. Dijkstra skips them during relaxation.
 *
 * Complexity
 * ----------
 * - build            : O(V + E)
 * - neighbours(node) : O(1) to get the list, O(deg) to iterate it
 */
import type { GraphNodeSnapshot, RoadSnapshot } from "@/types/domain";

export interface Edge {
  roadId: string;
  destination: string;
  travelTime: number;
  blocked: boolean;
}

export type Graph = Map<string, Edge[]>;

export class InvalidGraphError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidGraphError";
  }
}

/** Builds an undirected adjacency list. Throws `InvalidGraphError` on bad input. */
export const buildGraph = (
  nodes: readonly Pick<GraphNodeSnapshot, "id">[],
  roads: readonly RoadSnapshot[],
): Graph => {
  const graph: Graph = new Map();
  for (const node of nodes) {
    if (graph.has(node.id)) throw new InvalidGraphError(`Duplicate node "${node.id}"`);
    graph.set(node.id, []);
  }

  for (const road of roads) {
    const fromEdges = graph.get(road.fromNodeId);
    const toEdges = graph.get(road.toNodeId);
    if (!fromEdges) {
      throw new InvalidGraphError(`Road "${road.id}" references unknown node "${road.fromNodeId}"`);
    }
    if (!toEdges) {
      throw new InvalidGraphError(`Road "${road.id}" references unknown node "${road.toNodeId}"`);
    }
    if (!Number.isFinite(road.travelTime) || road.travelTime < 0) {
      throw new InvalidGraphError(
        `Road "${road.id}" has invalid travel time ${road.travelTime}; travel time must be non-negative`,
      );
    }
    if (road.fromNodeId === road.toNodeId) {
      throw new InvalidGraphError(`Road "${road.id}" connects a node to itself`);
    }

    fromEdges.push({
      roadId: road.id,
      destination: road.toNodeId,
      travelTime: road.travelTime,
      blocked: road.blocked,
    });
    toEdges.push({
      roadId: road.id,
      destination: road.fromNodeId,
      travelTime: road.travelTime,
      blocked: road.blocked,
    });
  }

  return graph;
};

export const edgeCount = (graph: Graph): number => {
  let directed = 0;
  for (const edges of graph.values()) directed += edges.length;
  return directed / 2;
};
