import { describe, expect, it } from "vitest";
import { InvalidGraphError, buildGraph, edgeCount } from "@/algorithms/graph";
import { UnknownNodeError, dijkstra, reconstructPath, shortestRoutes } from "@/algorithms/dijkstra";
import { MinHeap } from "@/algorithms/min-heap";
import type { RoadSnapshot } from "@/types/domain";
import { demoGraphInput } from "../fixtures/demo-input";

const nodes = (...ids: string[]) => ids.map((id) => ({ id }));
let roadSeq = 0;
const road = (from: string, to: string, travelTime: number, blocked = false): RoadSnapshot => ({
  id: `r${++roadSeq}`,
  fromNodeId: from,
  toNodeId: to,
  travelTime,
  blocked,
});

describe("MinHeap", () => {
  it("pops items in ascending priority order", () => {
    const heap = new MinHeap<string>();
    [5, 1, 4, 2, 3].forEach((p) => heap.push(`n${p}`, p));
    const order: number[] = [];
    while (!heap.isEmpty()) order.push(heap.pop()!.priority);
    expect(order).toEqual([1, 2, 3, 4, 5]);
  });

  it("breaks priority ties by insertion order", () => {
    const heap = new MinHeap<string>();
    heap.push("first", 1);
    heap.push("second", 1);
    expect(heap.pop()?.value).toBe("first");
    expect(heap.peek()?.value).toBe("second");
  });
});

describe("buildGraph (adjacency list)", () => {
  it("stores each two-way road in both nodes' lists", () => {
    const graph = buildGraph(nodes("A", "B"), [road("A", "B", 5)]);
    expect(graph.get("A")).toEqual([expect.objectContaining({ destination: "B", travelTime: 5 })]);
    expect(graph.get("B")).toEqual([expect.objectContaining({ destination: "A", travelTime: 5 })]);
    expect(edgeCount(graph)).toBe(1);
  });

  it("rejects roads referencing nodes that do not exist", () => {
    expect(() => buildGraph(nodes("A"), [road("A", "GHOST", 1)])).toThrow(InvalidGraphError);
  });

  it("rejects negative travel times and self-loops", () => {
    expect(() => buildGraph(nodes("A", "B"), [road("A", "B", -1)])).toThrow(InvalidGraphError);
    expect(() => buildGraph(nodes("A"), [road("A", "A", 1)])).toThrow(InvalidGraphError);
  });
});

describe("Dijkstra", () => {
  it("finds a direct shortest path", () => {
    const graph = buildGraph(nodes("S", "T"), [road("S", "T", 4)]);
    const path = reconstructPath(dijkstra(graph, "S"), "T");
    expect(path).toMatchObject({ reachable: true, totalTravelTime: 4, nodes: ["S", "T"], hops: 1 });
  });

  it("prefers an alternative path that is shorter than the direct road", () => {
    const graph = buildGraph(nodes("S", "M", "T"), [road("S", "T", 10), road("S", "M", 3), road("M", "T", 4)]);
    const path = reconstructPath(dijkstra(graph, "S"), "T");
    expect(path.nodes).toEqual(["S", "M", "T"]);
    expect(path.totalTravelTime).toBe(7);
    expect(path.hops).toBe(2);
  });

  it("chooses the minimum among multiple possible routes", () => {
    const graph = buildGraph(nodes("S", "A", "B", "C", "T"), [
      road("S", "A", 2),
      road("A", "T", 9), // S-A-T = 11
      road("S", "B", 4),
      road("B", "T", 5), // S-B-T = 9
      road("S", "C", 1),
      road("C", "B", 1), // S-C-B-T = 7
    ]);
    const path = reconstructPath(dijkstra(graph, "S"), "T");
    expect(path.nodes).toEqual(["S", "C", "B", "T"]);
    expect(path.totalTravelTime).toBe(7);
  });

  it("ignores blocked roads", () => {
    const graph = buildGraph(nodes("S", "M", "T"), [road("S", "T", 1, true), road("S", "M", 5), road("M", "T", 5)]);
    const result = dijkstra(graph, "S");
    const path = reconstructPath(result, "T");
    expect(path.nodes).toEqual(["S", "M", "T"]);
    expect(path.totalTravelTime).toBe(10);
    expect(result.metrics.blockedEdgesSkipped).toBeGreaterThan(0);
  });

  it("identifies unreachable shelters", () => {
    const graph = buildGraph(nodes("S", "T", "ISOLATED"), [road("S", "T", 1), road("T", "ISOLATED", 2, true)]);
    const path = reconstructPath(dijkstra(graph, "S"), "ISOLATED");
    expect(path).toEqual({
      target: "ISOLATED",
      reachable: false,
      totalTravelTime: null,
      nodes: [],
      roadIds: [],
      hops: 0,
    });
  });

  it("supports zero-weight edges", () => {
    const graph = buildGraph(nodes("S", "A", "T"), [road("S", "A", 0), road("A", "T", 0), road("S", "T", 1)]);
    const path = reconstructPath(dijkstra(graph, "S"), "T");
    expect(path.totalTravelTime).toBe(0);
    expect(path.nodes).toEqual(["S", "A", "T"]);
  });

  it("returns a zero-length route for the source itself", () => {
    const graph = buildGraph(nodes("S"), []);
    expect(reconstructPath(dijkstra(graph, "S"), "S")).toMatchObject({
      reachable: true,
      totalTravelTime: 0,
      nodes: ["S"],
      hops: 0,
    });
  });

  it("throws for an unknown source or target", () => {
    const graph = buildGraph(nodes("S"), []);
    expect(() => dijkstra(graph, "GHOST")).toThrow(UnknownNodeError);
    expect(() => reconstructPath(dijkstra(graph, "S"), "GHOST")).toThrow(UnknownNodeError);
  });

  it("computes the expected routes for the demo road network", () => {
    const { nodes: demoNodes, roads } = demoGraphInput();
    const graph = buildGraph(demoNodes, roads);
    const { routes } = shortestRoutes(graph, "DEPOT", ["A-01", "B-02", "C-03", "D-04"]);
    const byTarget = Object.fromEntries(routes.map((route) => [route.target, route]));

    expect(byTarget["B-02"]).toMatchObject({ totalTravelTime: 7, nodes: ["DEPOT", "B-02"] });
    expect(byTarget["A-01"]).toMatchObject({ totalTravelTime: 10, nodes: ["DEPOT", "B-02", "A-01"] });
    expect(byTarget["C-03"]).toMatchObject({ totalTravelTime: 16, nodes: ["DEPOT", "B-02", "C-03"] });
    expect(byTarget["D-04"]).toMatchObject({ totalTravelTime: 22, nodes: ["DEPOT", "B-02", "C-03", "D-04"], hops: 3 });
  });

  it("uses a blocked road again once it is restored", () => {
    const { nodes: demoNodes, roads } = demoGraphInput();
    const restored = roads.map((entry) => ({ ...entry, blocked: false }));
    const path = reconstructPath(dijkstra(buildGraph(demoNodes, restored), "DEPOT"), "D-04");
    expect(path).toMatchObject({ totalTravelTime: 18, nodes: ["DEPOT", "D-04"] });
  });
});
