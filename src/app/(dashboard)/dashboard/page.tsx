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
  Truck,
} from "lucide-react";
import {
  InventoryChart,
  UrgencyChart,
  UtilizationChart,
} from "@/components/dashboard/dashboard-charts";
import { AllocationsTable } from "@/components/reports/allocations-table";
import { DateTime } from "@/components/shared/date-time";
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
import { formatNumber, formatPercent } from "@/lib/utils/format";
import { RUN_MODE_LABEL, STRATEGY_LABEL } from "@/types/domain";
import { getDashboardData } from "@/services/dashboard.service";
import { requirePageDepot, requirePageUser } from "@/lib/auth/access";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import Loading from "../loading";

export const metadata: Metadata = { title: "Dashboard" };

const DashboardPage = () => {
  return (
    <Suspense fallback={<Loading />}>
      <DashboardContent />
    </Suspense>
  );
};

export default DashboardPage;

const DashboardContent = async () => {
  await connection(); // read live data at request time
  const user = await requirePageUser();
  if (user.role === "SHELTER_CHIEF") redirect("/my-shelter");
  const { depot, canEdit } = await requirePageDepot();
  const data = await getDashboardData(depot.id);
  const { totals, latestRun } = data;

  return (
    <>
      <PageHeader
        title="Operations Dashboard"
        description={depot.name}
        actions={
          canEdit ? (
          <>
            <Button variant="outline" asChild>
              <Link href="/simulation">
                <FlaskConical /> Run simulation
              </Link>
            </Button>
            <Button asChild>
              <Link href="/allocate">
                <Truck /> Allocate supplies
              </Link>
            </Button>
          </>
          ) : null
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
          value={formatNumber(totals.allocated)}
          hint={
            totals.allocations === 0
              ? "Nothing allocated yet"
              : `Across ${totals.allocations} allocation${totals.allocations === 1 ? "" : "s"}`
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
            <CardTitle>Latest simulation</CardTitle>
            <CardDescription>
              {latestRun ? (
                <>
                  Run #{latestRun.runNumber} ·{" "}
                  <DateTime value={latestRun.executedAt} />
                </>
              ) : (
                "No runs yet."
              )}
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
                {canEdit ? (
                  <Button variant="outline" size="sm" className="w-full" asChild>
                    <Link href={`/history/${latestRun.id}`}>Open run</Link>
                  </Button>
                ) : null}
              </div>
            ) : canEdit ? (
              <Button asChild size="sm">
                <Link href="/simulation">Run first simulation</Link>
              </Button>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div className="space-y-1.5">
            <CardTitle>Recent allocations</CardTitle>
            <CardDescription>
              Last five supplies sent to shelters.
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link href="/reports">View all</Link>
          </Button>
        </CardHeader>
        <CardContent>
          {data.recentAllocations.length === 0 ? (
            <EmptyState
              icon={Truck}
              title="Nothing allocated yet"
              description="Confirmed allocations will appear here."
              action={
                canEdit ? (
                  <Button asChild size="sm">
                    <Link href="/allocate">Allocate supplies</Link>
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <AllocationsTable allocations={data.recentAllocations} />
          )}
        </CardContent>
      </Card>
    </>
  );
};
