import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Boxes, PackageCheck, Tent } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge, UrgencyBadge } from "@/components/shared/badges";
import type { SatisfactionStatus } from "@/algorithms/allocation";
import { DateTime } from "@/components/shared/date-time";
import { StatCard } from "@/components/shared/stat-card";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AppError } from "@/lib/errors";
import { formatNumber, formatPercent } from "@/lib/utils/format";
import { getAllocation } from "@/services/allocation.service";
import { STRATEGY_LABEL } from "@/types/domain";
import { requirePageDepot } from "@/lib/auth/access";
import { Suspense } from "react";
import Loading from "../../loading";

export const metadata: Metadata = { title: "Allocation report" };

const loadAllocation = async (depotId: string, id: string) => {
  try {
    return await getAllocation(depotId, id);
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    throw error;
  }
};

const AllocationReportPage = ({ params }: { params: Promise<{ id: string }> }) => {
  return (
    <Suspense fallback={<Loading />}>
      <AllocationReportContent params={params} />
    </Suspense>
  );
};

export default AllocationReportPage;

const AllocationReportContent = async ({ params }: { params: Promise<{ id: string }> }) => {
  await connection(); // read live data at request time
  const { id } = await params;
  const { depot, canEdit } = await requirePageDepot();
  const allocation = await loadAllocation(depot.id, id);
  const requestedBefore = allocation.items.reduce((total, item) => total + item.requestedBefore, 0);

  return (
    <>
      <PageHeader
        title={`Allocation #${allocation.allocationNumber}`}
        description={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Badge variant="secondary">{allocation.strategy ? STRATEGY_LABEL[allocation.strategy] : "Manual"}</Badge>
            <DateTime value={allocation.allocatedAt} />
            {allocation.note ? (
              <>
                <span aria-hidden>·</span>
                <span>{allocation.note}</span>
              </>
            ) : null}
          </span>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Units allocated"
          value={formatNumber(allocation.totalQuantity)}
          hint={`${formatPercent(requestedBefore === 0 ? 0 : allocation.totalQuantity / requestedBefore)} of what these shelters needed`}
          icon={PackageCheck}
        />
        <StatCard label="Shelters supplied" value={formatNumber(allocation.shelterCount)} icon={Tent} />
        <StatCard label="Resources used" value={formatNumber(allocation.resources.length)} icon={Boxes} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>By resource</CardTitle>
          <CardDescription>Depot stock used by this allocation.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Resource</TableHead>
                  <TableHead className="text-right">Shelters</TableHead>
                  <TableHead className="text-right">Allocated</TableHead>
                  <TableHead className="text-right">Stock before</TableHead>
                  <TableHead className="text-right">Stock after</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {allocation.resources.map((resource) => (
                  <TableRow key={resource.resourceId}>
                    <TableCell>
                      <Link href={`/inventory/${resource.resourceId}`} className="font-medium text-primary hover:underline">
                        {resource.resourceName}
                      </Link>
                      <span className="block text-xs text-muted-foreground">
                        {resource.resourceCode} · {resource.unit}
                      </span>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{resource.shelters}</TableCell>
                    <TableCell className="text-right font-medium tabular-nums">{formatNumber(resource.quantity)}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {resource.stockBefore === null ? "—" : formatNumber(resource.stockBefore)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {resource.stockAfter === null ? "—" : formatNumber(resource.stockAfter)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Shelter results</CardTitle>
          <CardDescription>What each shelter received, against its outstanding request at the time.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Shelter</TableHead>
                  <TableHead>Urgency</TableHead>
                  {allocation.resources.map((resource) => (
                    <TableHead key={resource.resourceCode} className="text-right">
                      {resource.resourceName}
                      <span className="block text-xs font-normal text-muted-foreground">allocated / requested</span>
                    </TableHead>
                  ))}
                  <TableHead className="text-right">Unmet</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {allocation.shelters.map((shelter) => {
                  const requested = shelter.items.reduce((total, item) => total + item.requestedBefore, 0);
                  const unmet = shelter.items.reduce(
                    (total, item) => total + Math.max(item.requestedBefore - item.quantity, 0),
                    0,
                  );
                  const status: SatisfactionStatus =
                    requested === 0 ? "NO_REQUEST" : unmet === 0 ? "FULL" : shelter.totalQuantity > 0 ? "PARTIAL" : "UNSERVED";
                  return (
                    <TableRow key={shelter.shelterId}>
                      <TableCell>
                        {canEdit ? (
                          <Link href={`/shelters/${shelter.shelterId}`} className="font-medium text-primary hover:underline">
                            {shelter.shelterCode}
                          </Link>
                        ) : (
                          <span className="font-medium">{shelter.shelterCode}</span>
                        )}
                        <span className="block text-xs text-muted-foreground">{shelter.shelterName}</span>
                      </TableCell>
                      <TableCell>
                        <UrgencyBadge urgency={shelter.urgency} />
                      </TableCell>
                      {allocation.resources.map((resource) => {
                        const item = shelter.items.find((entry) => entry.resourceCode === resource.resourceCode);
                        if (!item) {
                          return (
                            <TableCell key={resource.resourceCode} className="text-right text-muted-foreground">
                              —
                            </TableCell>
                          );
                        }
                        return (
                          <TableCell key={resource.resourceCode} className="text-right tabular-nums">
                            <span className={item.quantity < item.requestedBefore ? "text-destructive" : undefined}>
                              {formatNumber(item.quantity)}
                            </span>
                            <span className="text-muted-foreground"> / {formatNumber(item.requestedBefore)}</span>
                          </TableCell>
                        );
                      })}
                      <TableCell className="text-right tabular-nums">{formatNumber(unmet)}</TableCell>
                      <TableCell>
                        <StatusBadge status={status} />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </>
  );
};
