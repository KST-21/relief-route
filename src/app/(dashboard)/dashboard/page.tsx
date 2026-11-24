import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import {
  Boxes,
  ClipboardList,
  FlaskConical,
  History,
  PackageCheck,
  PieChart,
  Tent,
  Timer,
} from "lucide-react";
import {
  InventoryChart,
  UrgencyChart,
  UtilizationChart,
} from "@/components/dashboard/dashboard-charts";
import { RunsTable } from "@/components/history/runs-table";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { StatCard } from "@/components/shared/stat-card";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  formatDateTime,
  formatNumber,
  formatPercent,
} from "@/lib/utils/format";
import { RUN_MODE_LABEL, STRATEGY_LABEL } from "@/types/domain";
import { getDashboardData } from "@/services/dashboard.service";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <Suspense fallback={<div className="p-6">Loading dashboard...</div>}>
      <DashboardContent />
    </Suspense>
  );
}

async function DashboardContent() {
  await connection(); // read live data at request time
  const data = await getDashboardData();
  const { totals, latestRun } = data;

  return (
    <>
      <PageHeader
        title="Operations Dashboard"
        description="Live overview of the fictional scenario. Every figure is calculated from the stored data."
        actions={
          <Button asChild>
            <Link href="/simulation">
              <FlaskConical /> Run simulation
            </Link>
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          label="Total available inventory"
          value={formatNumber(totals.available)}
          hint={`${data.resources.length} resource type${data.resources.length === 1 ? "" : "s"} at the depot`}
          icon={Boxes}
        />
        <StatCard
          label="Total requested supplies"
          value={formatNumber(totals.requested)}
          hint={
            totals.requested > totals.available
              ? `Demand exceeds stock by ${formatNumber(totals.requested - totals.available)}`
              : "Stock covers current demand"
          }
          icon={ClipboardList}
        />
        <StatCard
          label="Total allocated supplies"
          value={
            latestRun
              ? latestRun.strategies
                  .map((s) => formatNumber(s.summary.totalAllocated))
                  .join(" / ")
              : "—"
          }
          hint={
            latestRun
              ? `Latest run #${latestRun.runNumber}: ${latestRun.strategies.map((s) => STRATEGY_LABEL[s.strategy]).join(" / ")}`
              : "No simulation run yet"
          }
          icon={PackageCheck}
        />
        <StatCard
          label="Registered shelters"
          value={formatNumber(totals.shelters)}
          icon={Tent}
        />
        <StatCard
          label="Pending requests"
          value={formatNumber(totals.pendingRequests)}
          hint="Shelter × resource request lines with quantity > 0"
          icon={Timer}
        />
        <StatCard
          label="Completed simulation runs"
          value={formatNumber(totals.completedRuns)}
          icon={History}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Inventory overview by resource</CardTitle>
            <CardDescription>
              Depot stock compared with total shelter demand.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {data.resources.length === 0 ? (
              <EmptyState
                icon={Boxes}
                title="No resources"
                description="Add resources in Inventory."
              />
            ) : (
              <InventoryChart resources={data.resources} />
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Shelter urgency distribution</CardTitle>
            <CardDescription>
              Number of shelters per urgency level.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {totals.shelters === 0 ? (
              <EmptyState
                icon={PieChart}
                title="No shelters"
                description="Register shelters to see the distribution."
              />
            ) : (
              <UrgencyChart distribution={data.urgencyDistribution} />
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Resource utilization</CardTitle>
            <CardDescription>
              {latestRun
                ? `Share of each resource's stock allocated in run #${latestRun.runNumber} (${RUN_MODE_LABEL[latestRun.mode]}).`
                : "Run a simulation to see utilization."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {latestRun ? (
              <UtilizationChart strategies={latestRun.strategies} />
            ) : (
              <EmptyState
                icon={FlaskConical}
                title="No simulation data"
                description="Utilization appears after the first run."
              />
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Allocation summary</CardTitle>
            <CardDescription>
              {latestRun
                ? `Run #${latestRun.runNumber} · ${formatDateTime(latestRun.executedAt)}`
                : "No runs yet."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {latestRun ? (
              <div className="space-y-4">
                {latestRun.strategies.map((strategy) => (
                  <div key={strategy.strategy} className="space-y-1.5">
                    <p className="text-sm font-medium">
                      {STRATEGY_LABEL[strategy.strategy]}
                    </p>
                    <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
                      <dt className="text-muted-foreground">Allocated</dt>
                      <dd className="text-right tabular-nums">
                        {formatNumber(strategy.summary.totalAllocated)} /{" "}
                        {formatNumber(strategy.summary.totalRequested)}
                      </dd>
                      <dt className="text-muted-foreground">Unmet demand</dt>
                      <dd className="text-right tabular-nums">
                        {formatNumber(strategy.summary.totalUnmet)}
                      </dd>
                      <dt className="text-muted-foreground">
                        Full / partial / unserved
                      </dt>
                      <dd className="text-right tabular-nums">
                        {strategy.summary.fullySatisfied} /{" "}
                        {strategy.summary.partiallySatisfied} /{" "}
                        {strategy.summary.unserved}
                      </dd>
                      <dt className="text-muted-foreground">Utilization</dt>
                      <dd className="text-right tabular-nums">
                        {formatPercent(strategy.summary.utilization, 1)}
                      </dd>
                    </dl>
                  </div>
                ))}
                <Button variant="outline" size="sm" className="w-full" asChild>
                  <Link href={`/reports/${latestRun.id}`}>Open report</Link>
                </Button>
              </div>
            ) : (
              <Button asChild size="sm">
                <Link href="/simulation">Run first simulation</Link>
              </Button>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div className="space-y-1.5">
            <CardTitle>Recent simulation history</CardTitle>
            <CardDescription>Last five runs.</CardDescription>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link href="/history">View all</Link>
          </Button>
        </CardHeader>
        <CardContent>
          {data.recentRuns.length === 0 ? (
            <EmptyState
              icon={History}
              title="No runs yet"
              description="Completed simulations will appear here."
            />
          ) : (
            <RunsTable runs={data.recentRuns} />
          )}
        </CardContent>
      </Card>
    </>
  );
}
