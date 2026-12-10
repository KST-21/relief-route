import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Download,
  PackageCheck,
  PackageX,
  Route as RouteIcon,
  Truck,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { DateTime } from "@/components/shared/date-time";
import { StatCard } from "@/components/shared/stat-card";
import { ComparisonTable } from "@/components/simulation/comparison-table";
import { DeleteRunButton } from "@/components/simulation/delete-run-button";
import {
  ResourceAllocationChart,
  UrgencyCoverageChart,
} from "@/components/simulation/report-charts";
import { RouteResultsTable } from "@/components/simulation/route-results-table";
import { StrategyDetail } from "@/components/simulation/strategy-detail";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AppError } from "@/lib/errors";
import { formatMinutes, formatNumber } from "@/lib/utils/format";
import { RUN_MODE_LABEL, STRATEGY_LABEL } from "@/types/domain";
import { getRunReport } from "@/services/simulation.service";
import { requirePageDepot } from "@/lib/auth/access";
import { Suspense } from "react";
import Loading from "../../loading";

export const metadata: Metadata = { title: "Simulation run" };

const loadReport = async (depotId: string, id: string) => {
  try {
    return await getRunReport(depotId, id);
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    throw error;
  }
};

const ReportPage = ({ params }: { params: Promise<{ id: string }> }) => {
  return (
    <Suspense fallback={<Loading />}>
      <ReportPageContent params={params} />
    </Suspense>
  );
};

export default ReportPage;

const ReportPageContent = async ({
  params,
}: {
  params: Promise<{ id: string }>;
}) => {
  await connection(); // read live data at request time
  const { depot } = await requirePageDepot({ officerOnly: true });
  const { id } = await params;
  const report = await loadReport(depot.id, id);
  const { snapshot, strategies, routeMetrics } = report;
  const registration = strategies.find(
    (s) => s.strategy === "REGISTRATION_ORDER",
  );
  const urgency = strategies.find((s) => s.strategy === "URGENCY_FIRST");
  const primary = strategies[0];
  const compared =
    report.mode === "COMPARISON" && registration && urgency
      ? [registration, urgency]
      : [primary];

  return (
    <>
      <PageHeader
        title={`Simulation run #${report.runNumber}`}
        description={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Badge variant="secondary">{RUN_MODE_LABEL[report.mode]}</Badge>
            <DateTime value={report.executedAt} />
          </span>
        }
        actions={
          <>
            <Button asChild>
              <Link href={`/allocate?strategy=${primary.strategy}`}>
                <Truck /> Allocate with {STRATEGY_LABEL[primary.strategy]}
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <a
                href={`/api/simulations/${report.id}`}
                download={`reliefroute-run-${report.runNumber}.json`}
              >
                <Download /> Export JSON
              </a>
            </Button>
            <DeleteRunButton run={report} redirectTo="/history" />
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Total requested"
          value={formatNumber(report.totalRequested)}
          hint={`${snapshot.shelters.length} shelters`}
          icon={PackageX}
        />
        <StatCard
          label="Allocated"
          value={strategies
            .map((s) => formatNumber(s.summary.totalAllocated))
            .join(" / ")}
          hint={strategies.map((s) => STRATEGY_LABEL[s.strategy]).join(" / ")}
          icon={PackageCheck}
        />
        <StatCard
          label="Route travel time"
          value={formatMinutes(routeMetrics.totalTravelTime)}
          hint={
            routeMetrics.unreachableCount > 0
              ? `${routeMetrics.unreachableCount} unreachable`
              : "All shelters reachable"
          }
          icon={RouteIcon}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            {compared.length === 2 ? "Strategy comparison" : "Summary"}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <ComparisonTable results={compared} />
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-2">
              <h3 className="text-sm font-medium">Allocated per resource</h3>
              <ResourceAllocationChart results={compared} />
            </div>
            <div className="space-y-2">
              <h3 className="text-sm font-medium">Demand met by urgency</h3>
              <UrgencyCoverageChart results={compared} />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Shelter results</CardTitle>
        </CardHeader>
        <CardContent>
          {strategies.length === 1 ? (
            <StrategyDetail strategy={primary} />
          ) : (
            <Tabs defaultValue={primary.strategy}>
              <TabsList>
                {strategies.map((strategy) => (
                  <TabsTrigger
                    key={strategy.strategy}
                    value={strategy.strategy}
                  >
                    {STRATEGY_LABEL[strategy.strategy]}
                  </TabsTrigger>
                ))}
              </TabsList>
              {strategies.map((strategy) => (
                <TabsContent
                  key={strategy.strategy}
                  value={strategy.strategy}
                  className="pt-4"
                >
                  <StrategyDetail strategy={strategy} />
                </TabsContent>
              ))}
            </Tabs>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Routes</CardTitle>
        </CardHeader>
        <CardContent>
          <RouteResultsTable routes={report.routes} />
        </CardContent>
      </Card>
    </>
  );
};
