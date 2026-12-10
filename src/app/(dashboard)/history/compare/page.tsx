import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { ComparisonTable } from "@/components/simulation/comparison-table";
import { RouteResultsTable } from "@/components/simulation/route-results-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AppError } from "@/lib/errors";
import { formatNumber } from "@/lib/utils/format";
import { DateTime } from "@/components/shared/date-time";
import { RUN_MODE_LABEL, STRATEGY_LABEL } from "@/types/domain";
import { getRunReports, type RunReport } from "@/services/simulation.service";
import { requirePageDepot } from "@/lib/auth/access";
import { Suspense } from "react";
import Loading from "../../loading";

export const metadata: Metadata = { title: "Compare runs" };

const CompareRunsPage = ({ searchParams }: { searchParams: Promise<{ a?: string; b?: string }> }) => {
  return (
    <Suspense fallback={<Loading />}>
      <CompareRunsPageContent searchParams={searchParams} />
    </Suspense>
  );
};

export default CompareRunsPage;

const CompareRunsPageContent = async ({ searchParams }: { searchParams: Promise<{ a?: string; b?: string }> }) => {
  await connection(); // read live data at request time
  const { depot } = await requirePageDepot({ officerOnly: true });
  const { a, b } = await searchParams;
  if (!a || !b) notFound();

  let reports: RunReport[];
  try {
    reports = await getRunReports(depot.id, [a, b]);
  } catch (error) {
    if (error instanceof AppError) notFound();
    throw error;
  }
  // Oldest first so "B − A" reads as "later − earlier".
  reports.sort((x, y) => new Date(x.executedAt).getTime() - new Date(y.executedAt).getTime());
  const [runA, runB] = reports;

  const columns = reports.flatMap((report, index) =>
    report.strategies.map((strategy) => ({
      result: strategy,
      label: `Run #${report.runNumber} (${index === 0 ? "A" : "B"}) · ${STRATEGY_LABEL[strategy.strategy]}`,
    })),
  );

  const resourceCodes = [...new Set(reports.flatMap((report) => report.snapshot.resources.map((r) => r.code)))];

  return (
    <>
      <PageHeader
        title={`Compare run #${runA.runNumber} and run #${runB.runNumber}`}
        description="Each run is read from its own stored snapshot. The difference column appears when exactly two result sets are compared."
        actions={
          <Button variant="outline" asChild>
            <Link href="/history">
              <ArrowLeft /> Back to history
            </Link>
          </Button>
        }
      />

      <div className="grid gap-4 md:grid-cols-2">
        {reports.map((report, index) => (
          <Card key={report.id}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {index === 0 ? "A" : "B"} · Run #{report.runNumber}
                <Badge variant="secondary">{RUN_MODE_LABEL[report.mode]}</Badge>
              </CardTitle>
              <CardDescription>
                {report.scenarioName} · <DateTime value={report.executedAt} />
              </CardDescription>
            </CardHeader>
            <CardContent className="text-sm">
              <p className="text-muted-foreground">
                {report.snapshot.shelters.length} shelters · {report.snapshot.resources.length} resources ·{" "}
                {report.snapshot.roads.length} roads ({report.snapshot.roads.filter((r) => r.blocked).length} blocked)
              </p>
              <Button variant="link" className="h-auto p-0" asChild>
                <Link href={`/history/${report.id}`}>Open full run</Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Results</CardTitle>
        </CardHeader>
        <CardContent>
          <ComparisonTable
            results={columns.map((column) => column.result)}
            labels={columns.map((column) => column.label)}
            differenceLabel="Difference (B − A)"
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Input differences</CardTitle>
          <CardDescription>Initial depot stock in each run.</CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Resource</TableHead>
                <TableHead className="text-right">Run #{runA.runNumber}</TableHead>
                <TableHead className="text-right">Run #{runB.runNumber}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {resourceCodes.map((code) => {
                const stockA = runA.snapshot.resources.find((r) => r.code === code)?.available;
                const stockB = runB.snapshot.resources.find((r) => r.code === code)?.available;
                return (
                  <TableRow key={code}>
                    <TableCell>{code}</TableCell>
                    <TableCell className="text-right tabular-nums">{stockA === undefined ? "—" : formatNumber(stockA)}</TableCell>
                    <TableCell className={`text-right tabular-nums ${stockA !== stockB ? "font-semibold" : ""}`}>
                      {stockB === undefined ? "—" : formatNumber(stockB)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        {reports.map((report) => (
          <Card key={report.id}>
            <CardHeader>
              <CardTitle>Routes · run #{report.runNumber}</CardTitle>
            </CardHeader>
            <CardContent>
              <RouteResultsTable routes={report.routes} />
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  );
};
