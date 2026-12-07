"use client";

import { SimpleBarChart, type BarSeries } from "@/components/charts/bar-chart";
import type { StoredStrategyResult } from "@/lib/simulation/types";
import { STRATEGY_LABEL, URGENCY_LABEL, URGENCY_LEVELS, type AllocationStrategy } from "@/types/domain";

const STRATEGY_COLOR: Record<AllocationStrategy, string> = {
  REGISTRATION_ORDER: "var(--strategy-registration)",
  URGENCY_FIRST: "var(--strategy-urgency)",
};

const strategySeries = (results: StoredStrategyResult[]): BarSeries[] =>
  results.map((result) => ({
    key: result.strategy,
    label: STRATEGY_LABEL[result.strategy],
    color: STRATEGY_COLOR[result.strategy],
  }));

/** Allocated quantity per resource, one bar per strategy. */
export const ResourceAllocationChart = ({ results }: { results: StoredStrategyResult[] }) => {
  const data = results[0].resources.map((resource) => {
    const row: Record<string, string | number> = { resource: resource.resourceName };
    for (const result of results) {
      row[result.strategy] = result.resources.find((r) => r.resourceCode === resource.resourceCode)?.totalAllocated ?? 0;
    }
    row.stock = resource.initialStock;
    return row;
  });
  return (
    <SimpleBarChart
      ariaLabel="Allocated quantity per resource by strategy"
      data={data}
      categoryKey="resource"
      series={[...strategySeries(results), { key: "stock", label: "Initial stock", color: "var(--muted-foreground)" }]}
    />
  );
};

/** Share of each urgency level's demand that was met. */
export const UrgencyCoverageChart = ({ results }: { results: StoredStrategyResult[] }) => {
  const data = URGENCY_LEVELS.filter((level) => results[0].summary.coverageByUrgency[level].requested > 0).map(
    (level) => {
      const row: Record<string, string | number> = { urgency: URGENCY_LABEL[level] };
      for (const result of results) {
        const bucket = result.summary.coverageByUrgency[level];
        row[result.strategy] = bucket.requested === 0 ? 0 : (bucket.allocated / bucket.requested) * 100;
      }
      return row;
    },
  );
  return (
    <SimpleBarChart
      ariaLabel="Percentage of demand met by urgency level"
      data={data}
      categoryKey="urgency"
      series={strategySeries(results)}
      percent
    />
  );
};
