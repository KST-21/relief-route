import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { History } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { PaginationLinks } from "@/components/history/pagination-links";
import { RunsTable } from "@/components/history/runs-table";
import { Button } from "@/components/ui/button";
import { listRuns } from "@/services/simulation.service";
import { requirePageDepot } from "@/lib/auth/access";
import { Suspense } from "react";
import Loading from "../loading";

export const metadata: Metadata = { title: "Simulation History" };

const HistoryPage = async ({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) => {
  return (
    <Suspense fallback={<Loading />}>
      <HistoryContent searchParams={searchParams} />
    </Suspense>
  );
};

export default HistoryPage;

const HistoryContent = async ({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) => {
  await connection(); // read live data at request time
  const { depot } = await requirePageDepot({ officerOnly: true });
  const { page } = await searchParams;
  const result = await listRuns(depot.id, { page: Number(page) || 1, pageSize: 20 });

  return (
    <>
      <PageHeader title="Simulation History" />
      {result.runs.length === 0 ? (
        <EmptyState
          icon={History}
          title="No simulation runs yet"
          description="Completed runs will appear here."
          action={
            <Button asChild>
              <Link href="/simulation">Run a simulation</Link>
            </Button>
          }
        />
      ) : (
        <>
          <RunsTable runs={result.runs} selectable />
          <PaginationLinks
            basePath="/history"
            page={result.page}
            pageCount={result.pageCount}
            total={result.total}
          />
        </>
      )}
    </>
  );
};
