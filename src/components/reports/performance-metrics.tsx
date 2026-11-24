import type { StoredRouteMetrics, StoredStrategyResult } from "@/lib/simulation/types";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatMs, formatNumber } from "@/lib/utils/format";
import { STRATEGY_LABEL } from "@/types/domain";

/** Measured operation counts and timings (no estimates). */
export function PerformanceMetrics({
  strategies,
  routeMetrics,
}: {
  strategies: StoredStrategyResult[];
  routeMetrics: StoredRouteMetrics;
}) {
  const dijkstra = routeMetrics.metrics;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Allocation</TableHead>
              {strategies.map((strategy) => (
                <TableHead key={strategy.strategy} className="text-right">
                  {STRATEGY_LABEL[strategy.strategy]}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {(
              [
                ["Queue operations (enqueue + dequeue)", (s: StoredStrategyResult) => formatNumber(s.operations.queueOperations)],
                ["Sort comparisons", (s: StoredStrategyResult) => formatNumber(s.operations.sortComparisons)],
                ["Hash-table lookups", (s: StoredStrategyResult) => formatNumber(s.operations.hashLookups)],
                ["Allocation steps (shelter × resource)", (s: StoredStrategyResult) => formatNumber(s.operations.allocationSteps)],
                ["Measured time", (s: StoredStrategyResult) => formatMs(s.durationMs)],
              ] as const
            ).map(([label, value]) => (
              <TableRow key={label}>
                <TableCell>{label}</TableCell>
                {strategies.map((strategy) => (
                  <TableCell key={strategy.strategy} className="text-right tabular-nums">
                    {value(strategy)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Dijkstra (binary min-heap)</TableHead>
              <TableHead className="text-right">Value</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {dijkstra ? (
              [
                ["Graph size", `${routeMetrics.graph.nodes} nodes · ${routeMetrics.graph.roads} roads (${routeMetrics.graph.blockedRoads} blocked)`],
                ["Nodes settled", formatNumber(dijkstra.nodesSettled)],
                ["Edges relaxed", formatNumber(dijkstra.edgesRelaxed)],
                ["Distance updates", formatNumber(dijkstra.distanceUpdates)],
                ["Blocked edges skipped", formatNumber(dijkstra.blockedEdgesSkipped)],
                ["Heap operations (push + pop)", formatNumber(dijkstra.heapOperations)],
                ["Settle order", routeMetrics.settledOrder.join(" → ")],
                ["Measured time", formatMs(dijkstra.durationMs)],
              ].map(([label, value]) => (
                <TableRow key={label}>
                  <TableCell>{label}</TableCell>
                  <TableCell className="text-right tabular-nums">{value}</TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={2} className="text-muted-foreground">
                  No depot was configured, so routes were not computed.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
