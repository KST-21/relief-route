import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Clock, Download, FileJson, Gauge, PackageCheck, PackageX, Route as RouteIcon } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { UrgencyBadge } from "@/components/shared/badges";
import { ComparisonTable } from "@/components/reports/comparison-table";
import { DeleteRunButton } from "@/components/reports/delete-run-button";
import { PerformanceMetrics } from "@/components/reports/performance-metrics";
import { ResourceAllocationChart, UrgencyCoverageChart } from "@/components/reports/report-charts";
import { RouteResultsTable } from "@/components/reports/route-results-table";
import { StrategyDetail } from "@/components/reports/strategy-detail";
import { TradeOffs } from "@/components/reports/trade-offs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AppError } from "@/lib/errors";
import { formatDateTime, formatMinutes, formatMs, formatNumber, formatPercent } from "@/lib/utils/format";
import { RUN_MODE_LABEL, STRATEGY_LABEL } from "@/types/domain";
import { getRunReport } from "@/services/simulation.service";

export const metadata: Metadata = { title: "Simulation report" };

async function loadReport(id: string) {
  try {
    return await getRunReport(id);
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    throw error;
  }
}

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  await connection(); // read live data at request time
  const { id } = await params;
  const report = await loadReport(id);
  const { snapshot, strategies, routeMetrics } = report;
  const registration = strategies.find((s) => s.strategy === "REGISTRATION_ORDER");
  const urgency = strategies.find((s) => s.strategy === "URGENCY_FIRST");
  const isComparison = report.mode === "COMPARISON" && registration && urgency;
  const primary = strategies[0];

  return (
    <>
      <PageHeader
        title={`Simulation report · Run #${report.runNumber}`}
        description={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Badge variant="secondary">{RUN_MODE_LABEL[report.mode]}</Badge>
            <span>{report.scenarioName}</span>
            <span aria-hidden>·</span>
            <span>{formatDateTime(report.executedAt)}</span>
            <span aria-hidden>·</span>
            <span className="font-mono text-xs">ID {report.id}</span>
          </span>
        }
        actions={
          <>
            <Button variant="outline" asChild>
              <a href={`/api/simulations/${report.id}`} download={`reliefroute-run-${report.runNumber}.json`}>
                <Download /> Export JSON
              </a>
            </Button>
            <DeleteRunButton run={report} redirectTo="/history" />
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total requested"
          value={formatNumber(report.totalRequested)}
          hint={`${snapshot.shelters.length} shelters · ${snapshot.resources.length} resources`}
          icon={PackageX}
        />
        <StatCard
          label="Total allocated"
          value={strategies.map((s) => formatNumber(s.summary.totalAllocated)).join(" / ")}
          hint={strategies.map((s) => STRATEGY_LABEL[s.strategy]).join(" / ")}
          icon={PackageCheck}
        />
        <StatCard
          label="Total route travel time"
          value={formatMinutes(routeMetrics.totalTravelTime)}
          hint={`${routeMetrics.reachableCount} reachable · ${routeMetrics.unreachableCount} unreachable`}
          icon={RouteIcon}
        />
        <StatCard label="Measured algorithm time" value={formatMs(report.durationMs)} hint="allocation + Dijkstra" icon={Clock} />
      </div>

      {isComparison ? (
        <Card>
          <CardHeader>
            <CardTitle>Strategy comparison</CardTitle>
            <CardDescription>
              Both strategies ran on independent copies of the same snapshot. A = Registration Order, B = Urgency First.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <ComparisonTable results={[registration, urgency]} />
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="space-y-2">
                <h3 className="text-sm font-medium">Allocated per resource</h3>
                <ResourceAllocationChart results={[registration, urgency]} />
              </div>
              <div className="space-y-2">
                <h3 className="text-sm font-medium">Demand met by urgency level</h3>
                <UrgencyCoverageChart results={[registration, urgency]} />
              </div>
            </div>
            <TradeOffs registration={registration} urgency={urgency} />
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Summary · {STRATEGY_LABEL[primary.strategy]}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <ComparisonTable results={[primary]} />
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="space-y-2">
                <h3 className="text-sm font-medium">Allocated per resource</h3>
                <ResourceAllocationChart results={[primary]} />
              </div>
              <div className="space-y-2">
                <h3 className="text-sm font-medium">Demand met by urgency level</h3>
                <UrgencyCoverageChart results={[primary]} />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Allocation results</CardTitle>
          <CardDescription>Per-shelter and per-resource outcomes, in each strategy&apos;s processing order.</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue={primary.strategy}>
            <TabsList>
              {strategies.map((strategy) => (
                <TabsTrigger key={strategy.strategy} value={strategy.strategy}>
                  {STRATEGY_LABEL[strategy.strategy]}
                </TabsTrigger>
              ))}
            </TabsList>
            {strategies.map((strategy) => (
              <TabsContent key={strategy.strategy} value={strategy.strategy} className="pt-4">
                <StrategyDetail strategy={strategy} />
              </TabsContent>
            ))}
          </Tabs>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Route results</CardTitle>
          <CardDescription>
            Shortest route from {routeMetrics.depotName ?? "the depot"} to each shelter, computed by Dijkstra&apos;s
            algorithm on the road network as it was at execution time.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RouteResultsTable routes={report.routes} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Gauge className="size-4" aria-hidden /> Performance metrics
          </CardTitle>
          <CardDescription>Operation counts recorded by the algorithm implementations during this run.</CardDescription>
        </CardHeader>
        <CardContent>
          <PerformanceMetrics strategies={strategies} routeMetrics={routeMetrics} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileJson className="size-4" aria-hidden /> Input snapshot
          </CardTitle>
          <CardDescription>
            Immutable copy captured at {formatDateTime(snapshot.capturedAt)}. Later scenario edits do not affect this
            report.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-6 lg:grid-cols-[1fr_2fr]">
          <div className="space-y-2">
            <h3 className="text-sm font-medium">Initial inventory</h3>
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Resource</TableHead>
                    <TableHead className="text-right">Stock</TableHead>
                    {strategies.map((s) => (
                      <TableHead key={s.strategy} className="text-right">
                        Remaining ({s.strategy === "REGISTRATION_ORDER" ? "A" : "B"})
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {snapshot.resources.map((resource) => (
                    <TableRow key={resource.code}>
                      <TableCell>
                        {resource.name}
                        <span className="block text-xs text-muted-foreground">{resource.unit}</span>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{formatNumber(resource.available)}</TableCell>
                      {strategies.map((s) => (
                        <TableCell key={s.strategy} className="text-right tabular-nums">
                          {formatNumber(s.resources.find((r) => r.resourceCode === resource.code)?.remainingStock ?? 0)}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-medium">Shelter requests</h3>
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Reg. #</TableHead>
                    <TableHead>Shelter</TableHead>
                    <TableHead>Urgency</TableHead>
                    <TableHead className="text-right">Population</TableHead>
                    {snapshot.resources.map((resource) => (
                      <TableHead key={resource.code} className="text-right">
                        {resource.code}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {snapshot.shelters.map((shelter) => (
                    <TableRow key={shelter.id}>
                      <TableCell className="tabular-nums">{shelter.registrationOrder}</TableCell>
                      <TableCell className="font-medium">{shelter.code}</TableCell>
                      <TableCell>
                        <UrgencyBadge urgency={shelter.urgency} />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{formatNumber(shelter.population)}</TableCell>
                      {snapshot.resources.map((resource) => (
                        <TableCell key={resource.code} className="text-right tabular-nums">
                          {formatNumber(shelter.requests[resource.code] ?? 0)}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
          <p className="text-xs text-muted-foreground lg:col-span-2">
            Overall utilization:{" "}
            {strategies.map((s) => `${STRATEGY_LABEL[s.strategy]} ${formatPercent(s.summary.utilization, 1)}`).join(" · ")}.{" "}
            <Link href="/history" className="text-primary hover:underline">
              Compare with other runs
            </Link>
          </p>
        </CardContent>
      </Card>
    </>
  );
}
