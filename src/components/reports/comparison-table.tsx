import type { StoredStrategyResult } from "@/lib/simulation/types";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatMs, formatNumber, formatPercent } from "@/lib/utils/format";
import { STRATEGY_LABEL, URGENCY_LABEL, URGENCY_LEVELS } from "@/types/domain";

interface MetricRow {
  label: string;
  hint?: string;
  value: (result: StoredStrategyResult) => number;
  format: (value: number) => string;
  /** Percentage-point differences for ratios. */
  kind: "count" | "ratio" | "time";
}

const coverage = (result: StoredStrategyResult, level: (typeof URGENCY_LEVELS)[number]) => {
  const bucket = result.summary.coverageByUrgency[level];
  return bucket.requested === 0 ? Number.NaN : bucket.allocated / bucket.requested;
};

const METRICS: MetricRow[] = [
  { label: "Total requested", value: (r) => r.summary.totalRequested, format: formatNumber, kind: "count" },
  { label: "Total allocated", value: (r) => r.summary.totalAllocated, format: formatNumber, kind: "count" },
  { label: "Total unmet demand", value: (r) => r.summary.totalUnmet, format: formatNumber, kind: "count" },
  { label: "Fully satisfied shelters", value: (r) => r.summary.fullySatisfied, format: formatNumber, kind: "count" },
  { label: "Partially satisfied shelters", value: (r) => r.summary.partiallySatisfied, format: formatNumber, kind: "count" },
  { label: "Unserved shelters", value: (r) => r.summary.unserved, format: formatNumber, kind: "count" },
  {
    label: "Resource utilization",
    hint: "allocated ÷ initial stock",
    value: (r) => r.summary.utilization,
    format: (v) => formatPercent(v, 1),
    kind: "ratio",
  },
  {
    label: "Demand coverage",
    hint: "allocated ÷ requested",
    value: (r) => r.summary.demandCoverage,
    format: (v) => formatPercent(v, 1),
    kind: "ratio",
  },
  ...URGENCY_LEVELS.map(
    (level): MetricRow => ({
      label: `${URGENCY_LABEL[level]} demand covered`,
      value: (r) => coverage(r, level),
      format: (v) => (Number.isNaN(v) ? "—" : formatPercent(v, 1)),
      kind: "ratio",
    }),
  ),
  { label: "Measured algorithm time", value: (r) => r.durationMs, format: formatMs, kind: "time" },
];

function formatDifference(metric: MetricRow, a: number, b: number) {
  if (Number.isNaN(a) || Number.isNaN(b)) return "—";
  const diff = b - a;
  if (metric.kind === "time") return "n/a";
  if (diff === 0) return "0";
  const sign = diff > 0 ? "+" : "−";
  const magnitude = Math.abs(diff);
  return metric.kind === "ratio" ? `${sign}${(magnitude * 100).toFixed(1)} pp` : `${sign}${formatNumber(magnitude)}`;
}

/** Side-by-side metrics for two strategies run on identical inputs. */
export function ComparisonTable({
  results,
  labels,
  differenceLabel = "Difference (B − A)",
}: {
  results: StoredStrategyResult[];
  /** Column headers; defaults to the strategy names. */
  labels?: string[];
  differenceLabel?: string;
}) {
  const [first, second] = results;
  const showDifference = results.length === 2;
  return (
    <div className="overflow-x-auto rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>Metric</TableHead>
            {results.map((result, index) => (
              <TableHead key={index} className="text-right">
                {labels?.[index] ?? STRATEGY_LABEL[result.strategy]}
              </TableHead>
            ))}
            {showDifference ? <TableHead className="text-right">{differenceLabel}</TableHead> : null}
          </TableRow>
        </TableHeader>
        <TableBody>
          {METRICS.map((metric) => (
            <TableRow key={metric.label}>
              <TableCell>
                {metric.label}
                {metric.hint ? <span className="block text-xs text-muted-foreground">{metric.hint}</span> : null}
              </TableCell>
              {results.map((result, index) => (
                <TableCell key={index} className="text-right tabular-nums">
                  {metric.format(metric.value(result))}
                </TableCell>
              ))}
              {showDifference ? (
                <TableCell className="text-right tabular-nums text-muted-foreground">
                  {formatDifference(metric, metric.value(first), metric.value(second))}
                </TableCell>
              ) : null}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
