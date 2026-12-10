import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { History } from "lucide-react";
import { AdjustmentReason } from "@/components/inventory/adjustment-reason";
import { ResourceFilter } from "@/components/inventory/resource-filter";
import { PageHeader } from "@/components/layout/page-header";
import { DateTime } from "@/components/shared/date-time";
import { EmptyState } from "@/components/shared/empty-state";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requirePageDepot } from "@/lib/auth/access";
import { formatNumber } from "@/lib/utils/format";
import {
  listInventoryAdjustments,
  listResourceOptions,
} from "@/services/inventory.service";
import Loading from "../../loading";

export const metadata: Metadata = { title: "Stock history" };

const LIMIT = 200;

type SearchParams = Promise<{ resource?: string | string[] }>;

const StockHistoryPage = ({ searchParams }: { searchParams: SearchParams }) => {
  return (
    <Suspense fallback={<Loading />}>
      <StockHistoryPageContent searchParams={searchParams} />
    </Suspense>
  );
};

export default StockHistoryPage;

const StockHistoryPageContent = async ({
  searchParams,
}: {
  searchParams: SearchParams;
}) => {
  await connection(); // read live data at request time
  const { depot } = await requirePageDepot();
  const { resource: param } = await searchParams;
  const resources = await listResourceOptions(depot.id);
  // Ignore ids that are not this depot's resources.
  const resourceId =
    typeof param === "string" && resources.some((r) => r.id === param)
      ? param
      : undefined;
  const adjustments = await listInventoryAdjustments(depot.id, {
    resourceId,
    take: LIMIT,
  });

  return (
    <>
      <PageHeader
        title="Stock history"
        actions={<ResourceFilter resources={resources} value={resourceId} />}
      />
      <Card>
        <CardHeader>
          <CardTitle>Stock changes</CardTitle>
        </CardHeader>
        <CardContent>
          {adjustments.length === 0 ? (
            <EmptyState
              icon={History}
              title="No stock changes"
              description="Changes appear here when stock is adjusted, imported or allocated."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>When</TableHead>
                  <TableHead>Resource</TableHead>
                  <TableHead className="text-right">Change</TableHead>
                  <TableHead className="text-right">Stock</TableHead>
                  <TableHead>Reason</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {adjustments.map((adjustment) => (
                  <TableRow key={adjustment.id}>
                    <TableCell className="text-xs text-muted-foreground">
                      <DateTime value={adjustment.createdAt} />
                    </TableCell>
                    <TableCell>
                      <Link
                        href={`/inventory/${adjustment.resource.id}`}
                        className="font-medium hover:underline"
                      >
                        {adjustment.resource.code}
                      </Link>
                      <span className="block text-xs text-muted-foreground">
                        {adjustment.resource.name} · {adjustment.resource.unit}
                      </span>
                    </TableCell>
                    <TableCell
                      className={`text-right tabular-nums ${adjustment.delta < 0 ? "text-destructive" : "text-success"}`}
                    >
                      {adjustment.delta > 0 ? "+" : ""}
                      {formatNumber(adjustment.delta)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatNumber(adjustment.quantityBefore)} →{" "}
                      {formatNumber(adjustment.quantityAfter)}
                    </TableCell>
                    <TableCell>
                      <AdjustmentReason
                        reason={adjustment.reason}
                        allocation={adjustment.allocation}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </>
  );
};
