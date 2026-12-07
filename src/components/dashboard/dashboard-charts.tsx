"use client";

import { Cell, Pie, PieChart } from "recharts";
import { SimpleBarChart } from "@/components/charts/bar-chart";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { STRATEGY_LABEL, URGENCY_LABEL, type AllocationStrategy, type UrgencyLevel } from "@/types/domain";

export const InventoryChart = ({
  resources,
}: {
  resources: { name: string; availableQuantity: number; totalRequested: number }[];
}) => {
  return (
    <SimpleBarChart
      ariaLabel="Available stock and requested demand by resource"
      data={resources.map((resource) => ({
        resource: resource.name,
        available: resource.availableQuantity,
        requested: resource.totalRequested,
      }))}
      categoryKey="resource"
      series={[
        { key: "available", label: "Available", color: "var(--chart-1)" },
        { key: "requested", label: "Requested", color: "var(--chart-3)" },
      ]}
    />
  );
};

const URGENCY_COLOR: Record<UrgencyLevel, string> = {
  CRITICAL: "var(--urgency-critical)",
  HIGH: "var(--urgency-high)",
  MEDIUM: "var(--urgency-medium)",
  LOW: "var(--urgency-low)",
};

export const UrgencyChart = ({ distribution }: { distribution: { urgency: UrgencyLevel; count: number }[] }) => {
  const config = Object.fromEntries(
    distribution.map((entry) => [entry.urgency, { label: URGENCY_LABEL[entry.urgency], color: URGENCY_COLOR[entry.urgency] }]),
  ) satisfies ChartConfig;
  const data = distribution.filter((entry) => entry.count > 0);
  return (
    <ChartContainer config={config} className="mx-auto aspect-auto h-64 w-full max-w-xs" role="img" aria-label="Shelters by urgency level">
      <PieChart>
        <ChartTooltip content={<ChartTooltipContent nameKey="urgency" hideLabel />} />
        <Pie data={data} dataKey="count" nameKey="urgency" cx="50%" cy="45%" innerRadius={50} outerRadius={85} strokeWidth={2} stroke="var(--card)">
          {data.map((entry) => (
            <Cell key={entry.urgency} fill={`var(--color-${entry.urgency})`} />
          ))}
        </Pie>
        <ChartLegend content={<ChartLegendContent nameKey="urgency" />} />
      </PieChart>
    </ChartContainer>
  );
};

export const UtilizationChart = ({
  strategies,
}: {
  strategies: { strategy: AllocationStrategy; resources: { resourceName: string; utilization: number; demandCoverage: number }[] }[];
}) => {
  const resourceNames = strategies[0]?.resources.map((resource) => resource.resourceName) ?? [];
  const data = resourceNames.map((name) => {
    const row: Record<string, string | number> = { resource: name };
    for (const strategy of strategies) {
      const resource = strategy.resources.find((entry) => entry.resourceName === name);
      row[strategy.strategy] = (resource?.utilization ?? 0) * 100;
    }
    return row;
  });
  return (
    <SimpleBarChart
      ariaLabel="Stock utilization by resource in the latest run"
      data={data}
      categoryKey="resource"
      percent
      series={strategies.map((strategy) => ({
        key: strategy.strategy,
        label: STRATEGY_LABEL[strategy.strategy],
        color: strategy.strategy === "URGENCY_FIRST" ? "var(--strategy-urgency)" : "var(--strategy-registration)",
      }))}
    />
  );
};
