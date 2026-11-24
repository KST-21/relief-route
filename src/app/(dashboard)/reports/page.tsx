import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { ArrowRight, BarChart3 } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PaginationLinks } from "@/components/history/pagination-links";
import { formatDateTime, formatNumber, formatPercent } from "@/lib/utils/format";
import { RUN_MODE_LABEL, STRATEGY_LABEL } from "@/types/domain";
import { listRuns } from "@/services/simulation.service";

export const metadata: Metadata = { title: "Reports" };

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await connection(); // read live data at request time
  const { page } = await searchParams;
  const result = await listRuns({ page: Number(page) || 1, pageSize: 12 });

  return (
    <>
      <PageHeader
        title="Reports"
        description="Detailed report for every simulation run: inputs, allocations, unmet demand, routes and measured algorithm metrics."
      />
      {result.runs.length === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No reports yet"
          description="Run the allocation simulator to generate your first report."
          action={
            <Button asChild>
              <Link href="/simulation">Open simulator</Link>
            </Button>
          }
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {result.runs.map((run) => (
              <Card key={run.id} className="gap-4">
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle>Run #{run.runNumber}</CardTitle>
                    <Badge variant="secondary">{RUN_MODE_LABEL[run.mode]}</Badge>
                  </div>
                  <CardDescription>
                    {run.scenarioName} · {formatDateTime(run.executedAt)}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <dl className="space-y-1 text-sm">
                    {run.strategies.map((strategy) => (
                      <div key={strategy.strategy} className="flex justify-between gap-2">
                        <dt className="text-muted-foreground">{STRATEGY_LABEL[strategy.strategy]}</dt>
                        <dd className="tabular-nums">
                          {formatNumber(strategy.totalAllocated)} / {formatNumber(run.totalRequested)} ·{" "}
                          {formatPercent(strategy.utilization)} used
                        </dd>
                      </div>
                    ))}
                  </dl>
                  <Button variant="outline" size="sm" className="w-full" asChild>
                    <Link href={`/reports/${run.id}`}>
                      Open report <ArrowRight />
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
          <PaginationLinks basePath="/reports" page={result.page} pageCount={result.pageCount} total={result.total} />
        </>
      )}
    </>
  );
}
