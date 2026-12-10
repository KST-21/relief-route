import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowDownUp, History, Pencil } from "lucide-react";
import { AdjustStockDialog } from "@/components/inventory/adjust-stock-dialog";
import { DeleteResourceButton } from "@/components/inventory/delete-resource-button";
import { ResourceFormDialog } from "@/components/inventory/resource-form-dialog";
import { AdjustmentReason } from "@/components/inventory/adjustment-reason";
import { PageHeader } from "@/components/layout/page-header";
import { StockBadge, UrgencyBadge } from "@/components/shared/badges";
import { EmptyState } from "@/components/shared/empty-state";
import { StatCard } from "@/components/shared/stat-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AppError } from "@/lib/errors";
import { formatNumber } from "@/lib/utils/format";
import { DateTime } from "@/components/shared/date-time";
import { STRATEGY_LABEL } from "@/types/domain";
import { Boxes, ClipboardList, PackageX } from "lucide-react";
import { getResource, getResourceAllocationHistory } from "@/services/inventory.service";
import { requirePageDepot } from "@/lib/auth/access";
import { Suspense } from "react";
import Loading from "../../loading";

export const metadata: Metadata = { title: "Resource details" };

const loadResource = async (depotId: string, id: string) => {
  try {
    return await getResource(depotId, id);
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    throw error;
  }
};

const ResourceDetailPage = ({ params }: { params: Promise<{ id: string }> }) => {
  return (
    <Suspense fallback={<Loading />}>
      <ResourceDetailPageContent params={params} />
    </Suspense>
  );
};

export default ResourceDetailPage;

const ResourceDetailPageContent = async ({ params }: { params: Promise<{ id: string }> }) => {
  await connection(); // read live data at request time
  const { id } = await params;
  const { depot, canEdit } = await requirePageDepot();
  const resource = await loadResource(depot.id, id);
  const history = await getResourceAllocationHistory(depot.id, id);
  const totalRequested = resource.requests.reduce((total, request) => total + request.quantity, 0);
  const shortfall = Math.max(0, totalRequested - resource.availableQuantity);

  return (
    <>
      <PageHeader
        title={resource.name}
        description={`${resource.code} · measured in ${resource.unit}${resource.description ? ` · ${resource.description}` : ""}`}
        actions={
          canEdit ? (
          <>
            <AdjustStockDialog
              resource={resource}
              trigger={
                <Button>
                  <ArrowDownUp /> Adjust stock
                </Button>
              }
            />
            <ResourceFormDialog
              resource={resource}
              trigger={
                <Button variant="outline">
                  <Pencil /> Edit
                </Button>
              }
            />
            <DeleteResourceButton resource={resource} requestCount={resource.requests.length} redirectTo="/inventory" />
          </>
          ) : null
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Available at depot" value={formatNumber(resource.availableQuantity)} hint={resource.unit} icon={Boxes} />
        <StatCard
          label="Requested by shelters"
          value={formatNumber(totalRequested)}
          hint={`${resource.requests.length} shelter request${resource.requests.length === 1 ? "" : "s"}`}
          icon={ClipboardList}
        />
        <StatCard
          label="Shortfall"
          value={formatNumber(shortfall)}
          hint={<StockBadge insufficient={shortfall > 0} />}
          icon={PackageX}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Requests by shelter</CardTitle>
            <CardDescription>In registration order.</CardDescription>
          </CardHeader>
          <CardContent>
            {resource.requests.length === 0 ? (
              <p className="text-sm text-muted-foreground">No shelter has requested this resource.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Shelter</TableHead>
                    <TableHead>Urgency</TableHead>
                    <TableHead className="text-right">Requested</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {resource.requests.map((request) => (
                    <TableRow key={request.id}>
                      <TableCell>
                        {canEdit ? (
                          <Link href={`/shelters/${request.shelter.id}`} className="text-primary hover:underline">
                            {request.shelter.code}
                          </Link>
                        ) : (
                          <span className="font-medium">{request.shelter.code}</span>
                        )}{" "}
                        <span className="text-muted-foreground">{request.shelter.name}</span>
                      </TableCell>
                      <TableCell>
                        <UrgencyBadge urgency={request.shelter.urgency} />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{formatNumber(request.quantity)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Stock adjustments</CardTitle>
            <CardDescription>
              Most recent 50 changes.{" "}
              <Link href={`/inventory/changes?resource=${resource.id}`} className="text-primary underline-offset-4 hover:underline">
                Full stock history
              </Link>
            </CardDescription>
          </CardHeader>
          <CardContent>
            {resource.adjustments.length === 0 ? (
              <p className="text-sm text-muted-foreground">No adjustments recorded.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>When</TableHead>
                    <TableHead className="text-right">Change</TableHead>
                    <TableHead className="text-right">Level</TableHead>
                    <TableHead>Reason</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {resource.adjustments.map((adjustment) => (
                    <TableRow key={adjustment.id}>
                      <TableCell className="text-xs text-muted-foreground"><DateTime value={adjustment.createdAt} /></TableCell>
                      <TableCell
                        className={`text-right tabular-nums ${adjustment.delta < 0 ? "text-destructive" : "text-success"}`}
                      >
                        {adjustment.delta > 0 ? "+" : ""}
                        {formatNumber(adjustment.delta)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{formatNumber(adjustment.quantityAfter)}</TableCell>
                      <TableCell>
                        <AdjustmentReason reason={adjustment.reason} allocation={adjustment.allocation} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Allocation history</CardTitle>
          <CardDescription>How this resource was distributed in past simulation runs.</CardDescription>
        </CardHeader>
        <CardContent>
          {history.length === 0 ? (
            <EmptyState icon={History} title="No allocation history" description="Run a simulation to record allocations." />
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Run</TableHead>
                    <TableHead>Strategy</TableHead>
                    <TableHead className="text-right">Order</TableHead>
                    <TableHead>Shelter</TableHead>
                    <TableHead className="text-right">Stock before</TableHead>
                    <TableHead className="text-right">Allocated</TableHead>
                    <TableHead className="text-right">Stock after</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {history.map((line) => (
                    <TableRow key={line.id}>
                      <TableCell>
                        {canEdit ? (
                          <Link href={`/history/${line.run.id}`} className="text-primary hover:underline">
                            #{line.run.runNumber}
                          </Link>
                        ) : (
                          <>#{line.run.runNumber}</>
                        )}
                      </TableCell>
                      <TableCell>{STRATEGY_LABEL[line.strategy]}</TableCell>
                      <TableCell className="text-right tabular-nums">{line.processingPosition}</TableCell>
                      <TableCell>{line.shelterCode}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatNumber(line.stockBefore)}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatNumber(line.allocated)} / {formatNumber(line.requested)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{formatNumber(line.stockAfter)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
};
