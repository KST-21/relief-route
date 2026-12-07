"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { cn } from "@/lib/utils";

export interface BarSeries {
  key: string;
  label: string;
  color: string;
  stackId?: string;
}

/**
 * Grouped (or stacked) bar chart. Data rows are plain objects keyed by
 * `categoryKey` plus one numeric field per series.
 */
export const SimpleBarChart = ({
  data,
  categoryKey,
  series,
  percent = false,
  className,
  layout = "horizontal",
  ariaLabel,
}: {
  data: Record<string, string | number>[];
  categoryKey: string;
  series: BarSeries[];
  percent?: boolean;
  className?: string;
  layout?: "horizontal" | "vertical";
  ariaLabel: string;
}) => {
  const config = Object.fromEntries(
    series.map((entry) => [entry.key, { label: entry.label, color: entry.color }]),
  ) satisfies ChartConfig;
  const formatValue = (value: number) => (percent ? `${Math.round(value)}%` : value.toLocaleString("en-US"));
  const vertical = layout === "vertical";

  return (
    <ChartContainer config={config} className={cn("aspect-auto h-64 w-full", className)} role="img" aria-label={ariaLabel}>
      <BarChart data={data} layout={vertical ? "vertical" : "horizontal"} margin={{ left: 4, right: 12, top: 8 }} accessibilityLayer>
        <CartesianGrid vertical={vertical} horizontal={!vertical} strokeDasharray="3 3" />
        {vertical ? (
          <>
            <XAxis type="number" tickLine={false} axisLine={false} tickFormatter={formatValue} domain={percent ? [0, 100] : undefined} />
            <YAxis dataKey={categoryKey} type="category" tickLine={false} axisLine={false} width={84} />
          </>
        ) : (
          <>
            <XAxis dataKey={categoryKey} tickLine={false} axisLine={false} tickMargin={8} />
            <YAxis tickLine={false} axisLine={false} width={44} tickFormatter={formatValue} domain={percent ? [0, 100] : undefined} />
          </>
        )}
        <ChartTooltip
          content={
            <ChartTooltipContent
              formatter={(value, name) => (
                <div className="flex w-full items-center justify-between gap-3">
                  <span className="text-muted-foreground">{config[name as string]?.label ?? name}</span>
                  <span className="font-mono font-medium tabular-nums">{formatValue(Number(value))}</span>
                </div>
              )}
            />
          }
        />
        <ChartLegend content={<ChartLegendContent />} />
        {series.map((entry) => (
          <Bar
            key={entry.key}
            dataKey={entry.key}
            fill={`var(--color-${entry.key})`}
            stackId={entry.stackId}
            radius={entry.stackId ? 0 : 4}
            maxBarSize={48}
          />
        ))}
      </BarChart>
    </ChartContainer>
  );
};
