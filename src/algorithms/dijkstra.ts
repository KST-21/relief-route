/**
 * Dijkstra's Shortest-Path Algorithm
 * ==================================
 *
 * Finds the minimum travel time from the depot (source) to every node of
 * the road network. Edge weights must be non-negative, which is true for
 * travel times.
 *
 * Steps
 * -----
 * 1. dist[source] = 0, dist[v] = ∞ for every other node v.
 * 2. Push (source, 0) onto a min-heap.
 * 3. Repeatedly pop the node u with the smallest tentative distance.
 *    Skip it if it was already settled (a "stale" heap entry).
 * 4. Relax each non-blocked edge (u → v, w):
 *       if dist[u] + w < dist[v]:
 *           dist[v] = dist[u] + w, previous[v] = u, push (v, dist[v])
 * 5. Nodes still at ∞ when the heap is empty are unreachable.
 * 6. Rebuild each path by following `previous` back from the target.
 *
 * This uses the "lazy deletion" variant: a node can be in the heap more
 * than once, and stale entries are skipped when popped. That avoids
 * needing a decrease-key operation.
 *
 * Complexity
 * ----------
 * - time  : O((V + E) log V) with the binary min-heap
 * - space : O(V + E)
 */
import { MinHeap } from "@/algorithms/min-heap";
import type { Graph } from "@/algorithms/graph";

export interface DijkstraResult {
  source: string;
  distances: Map<string, number>;
  previous: Map<string, { node: string; roadId: string } | null>;
  /** Order in which nodes were settled (for demonstration). */
  settledOrder: string[];
  metrics: DijkstraMetrics;
}

export interface DijkstraMetrics {
  nodesSettled: number;
  edgesRelaxed: number;
  distanceUpdates: number;
  blockedEdgesSkipped: number;
  heapOperations: number;
  durationMs: number;
}

export interface RoutePath {
  target: string;
  reachable: boolean;
  /** Total travel time in minutes, or null if unreachable. */
  totalTravelTime: number | null;
  /** Node ids from source to target (empty if unreachable). */
  nodes: string[];
  /** Road ids along the path (length = nodes.length - 1). */
  roadIds: string[];
  /** Number of road connections used. */
  hops: number;
}

export class UnknownNodeError extends Error {
  constructor(nodeId: string) {
    super(`Node "${nodeId}" does not exist in the graph`);
    this.name = "UnknownNodeError";
  }
}

export const dijkstra = (graph: Graph, source: string): DijkstraResult => {
  if (!graph.has(source)) throw new UnknownNodeError(source);

  const startedAt = globalThis.performance?.now() ?? Date.now();
  const distances = new Map<string, number>();
  const previous = new Map<string, { node: string; roadId: string } | null>();
  const settled = new Set<string>();
  const settledOrder: string[] = [];
  const metrics: DijkstraMetrics = {
    nodesSettled: 0,
    edgesRelaxed: 0,
    distanceUpdates: 0,
    blockedEdgesSkipped: 0,
    heapOperations: 0,
    durationMs: 0,
  };

  for (const node of graph.keys()) {
    distances.set(node, Infinity);
    previous.set(node, null);
  }
  distances.set(source, 0);

  const heap = new MinHeap<string>();
  heap.push(source, 0);

  while (!heap.isEmpty()) {
    const { value: current, priority: currentDistance } = heap.pop()!;
    if (settled.has(current)) continue; // stale entry
    settled.add(current);
    settledOrder.push(current);
    metrics.nodesSettled++;

    for (const edge of graph.get(current) ?? []) {
      if (edge.blocked) {
        metrics.blockedEdgesSkipped++;
        continue;
      }
      if (settled.has(edge.destination)) continue;

      metrics.edgesRelaxed++;
      const candidate = currentDistance + edge.travelTime;
      if (candidate < (distances.get(edge.destination) ?? Infinity)) {
        distances.set(edge.destination, candidate);
        previous.set(edge.destination, { node: current, roadId: edge.roadId });
        heap.push(edge.destination, candidate);
        metrics.distanceUpdates++;
      }
    }
  }

  metrics.heapOperations = heap.operations;
  metrics.durationMs =
    Math.round(((globalThis.performance?.now() ?? Date.now()) - startedAt) * 1000) / 1000;
  return { source, distances, previous, settledOrder, metrics };
};

/** Rebuilds the path to `target` from a Dijkstra result. */
export const reconstructPath = (result: DijkstraResult, target: string): RoutePath => {
  if (!result.distances.has(target)) throw new UnknownNodeError(target);

  const distance = result.distances.get(target) ?? Infinity;
  if (distance === Infinity) {
    return { target, reachable: false, totalTravelTime: null, nodes: [], roadIds: [], hops: 0 };
  }

  const nodes: string[] = [];
  const roadIds: string[] = [];
  let cursor: string | undefined = target;
  while (cursor !== undefined) {
    nodes.push(cursor);
    const step = result.previous.get(cursor);
    if (!step) break;
    roadIds.push(step.roadId);
    cursor = step.node;
  }
  nodes.reverse();
  roadIds.reverse();

  return {
    target,
    reachable: true,
    totalTravelTime: distance,
    nodes,
    roadIds,
    hops: roadIds.length,
  };
};

/** Runs Dijkstra once from `source` and returns a route for each target. */
export const shortestRoutes = (
  graph: Graph,
  source: string,
  targets: readonly string[],
): { routes: RoutePath[]; result: DijkstraResult } => {
  const result = dijkstra(graph, source);
  return { routes: targets.map((target) => reconstructPath(result, target)), result };
};
