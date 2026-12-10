import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { BarChart3, Truck } from "lucide-react";
import { AllocationsTable } from "@/components/reports/allocations-table";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { StatCard } from "@/components/shared/stat-card";
import { PaginationLinks } from "@/components/history/pagination-links";
import { Button } from "@/components/ui/button";
import { formatNumber } from "@/lib/utils/format";
import {
  getAllocationTotals,
  listAllocations,
} from "@/services/allocation.service";
import { requirePageDepot } from "@/lib/auth/access";
import { Suspense } from "react";
import Loading from "../loading";

export const metadata: Metadata = { title: "Reports" };

const ReportsPage = ({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) => {
  return (
    <Suspense fallback={<Loading />}>
      <ReportsPageContent searchParams={searchParams} />
    </Suspense>
  );
};

export default ReportsPage;

const ReportsPageContent = async ({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) => {
  await connection(); // read live data at request time
  const { depot, canEdit } = await requirePageDepot();
  const { page } = await searchParams;
  const [result, totals] = await Promise.all([
    listAllocations(depot.id, { page: Number(page) || 1, pageSize: 20 }),
    getAllocationTotals(depot.id),
  ]);

  const allocateButton = canEdit ? (
    <Button asChild>
      <Link href="/allocate">
        <Truck /> Allocate supplies
      </Link>
    </Button>
  ) : undefined;

  return (
    <>
      <PageHeader title="Reports" description={depot.name} actions={allocateButton} />
      {result.total === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="Nothing allocated yet"
          description="Confirmed allocations appear here. Simulations are what-if runs and are listed in Simulation History."
          action={allocateButton}
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <StatCard
              label="Allocations"
              value={formatNumber(totals.count)}
              icon={BarChart3}
            />
            <StatCard
              label="Units allocated"
              value={formatNumber(totals.totalQuantity)}
              hint="All resources combined"
              icon={Truck}
            />
          </div>
          <AllocationsTable allocations={result.allocations} />
          <PaginationLinks
            basePath="/reports"
            page={result.page}
            pageCount={result.pageCount}
            total={result.total}
          />
        </>
      )}
    </>
  );
};
